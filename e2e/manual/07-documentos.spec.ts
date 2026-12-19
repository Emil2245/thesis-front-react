import { expect, test, type Page } from "@playwright/test";
import {
  PROYECTO_1,
  parametrosFixture,
  proyectoDetalleFixture,
  proyectosFixture,
} from "../../src/test/fixtures/proyectos";
import {
  PRESUPUESTO_V2,
  presupuestoFixture,
  validacionFixture,
  versionesFixture,
} from "../../src/test/fixtures/presupuesto";
import {
  cronogramaBorradorFixture,
  cronogramaFixture,
  preflightBloqueadoFixture,
  preflightExportableFixture,
} from "../../src/test/fixtures/cronograma";
import { tokenFixture } from "../../src/test/fixtures/auth";
import { mkdirSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

/**
 * Capturas del capítulo 07 del manual de usuario — Documentos (P-37). Mismo
 * patrón que `e2e/manual/05-presupuesto.spec.ts`: `page.route()` sobre la API
 * y los fixtures compartidos de `src/test/fixtures/`, mundo Puente Ambato / Ana
 * Torres. Cada test **afirma antes de disparar** la captura.
 */

const __dirname = dirname(fileURLToPath(import.meta.url));
const API = "**/api/v1";
const OUT = join(__dirname, "..", "..", "docs", "manual", "img", "07-documentos");
const DOCUMENTOS = `/proyectos/${PROYECTO_1}/documentos?v=${PRESUPUESTO_V2}`;

const json = (body: unknown, status = 200) => ({
  status,
  contentType: "application/json",
  body: JSON.stringify(body),
});

const validacionLimpia = {
  ...validacionFixture,
  exportable: true,
  itemsPuCero: [],
  itemsCantidadCero: [],
  itemsSinActividad: [],
};

const preflightDocumento = (documento: "presupuesto" | "apus", url: string) => {
  const q = new URL(url).searchParams;
  const formato = q.get("formato") ?? "xlsx";
  const opciones =
    documento === "presupuesto"
      ? formato === "pdf"
        ? { orientacion: q.get("orientacion") ?? "vertical" }
        : {}
      : formato === "xlsx"
        ? { layout: q.get("layout") ?? "pestanas" }
        : {};
  return { presupuestoId: PRESUPUESTO_V2, version: 2, documento, formato, opciones };
};

async function base(
  page: Page,
  {
    validacion = validacionLimpia as typeof validacionFixture,
    cronograma = cronogramaFixture as typeof cronogramaFixture | null,
    preflightCronograma = preflightExportableFixture as typeof preflightExportableFixture,
    bloqueosPresupuesto = [] as {
      codigo: string;
      mensaje: string;
      rubros: { id: string; item: string; codigo: string; descripcion: string }[];
    }[],
  } = {},
) {
  await page.route(`${API}/**`, (route) => route.fulfill(json({})));
  await page.route(`${API}/auth/refresh`, (route) => route.fulfill(json(tokenFixture)));
  await page.route(`${API}/proyectos*`, (route) =>
    route.fulfill(
      json({
        items: proyectosFixture,
        page: 0,
        size: 25,
        total: proyectosFixture.length,
        totalPaginas: 1,
      }),
    ),
  );
  await page.route(`${API}/proyectos/${PROYECTO_1}`, (route) =>
    route.fulfill(json(proyectoDetalleFixture)),
  );
  await page.route(`${API}/proyectos/${PROYECTO_1}/parametros`, (route) =>
    route.fulfill(json(parametrosFixture)),
  );
  await page.route(`${API}/proyectos/${PROYECTO_1}/presupuestos*`, (route) =>
    route.fulfill(json(versionesFixture)),
  );
  await page.route(`${API}/presupuestos/${PRESUPUESTO_V2}`, (route) =>
    route.fulfill(json(presupuestoFixture)),
  );
  await page.route(`${API}/presupuestos/${PRESUPUESTO_V2}/validacion`, (route) =>
    route.fulfill(json(validacion)),
  );
  await page.route(`${API}/presupuestos/${PRESUPUESTO_V2}/cronograma`, (route) =>
    cronograma
      ? route.fulfill(json(cronograma))
      : route.fulfill(json({ codigo: "no-encontrado", mensaje: "Sin cronograma" }, 404)),
  );
  await page.route(`${API}/documentos/presupuesto/${PRESUPUESTO_V2}/preflight*`, (route) =>
    route.fulfill(
      json({
        ...preflightDocumento("presupuesto", route.request().url()),
        exportable: bloqueosPresupuesto.length === 0,
        bloqueos: bloqueosPresupuesto,
        warnings: [],
      }),
    ),
  );
  await page.route(`${API}/documentos/apus/${PRESUPUESTO_V2}/preflight*`, (route) =>
    route.fulfill(
      json({
        ...preflightDocumento("apus", route.request().url()),
        exportable: true,
        bloqueos: [],
        warnings: [],
      }),
    ),
  );
  await page.route(`${API}/documentos/cronograma/${PRESUPUESTO_V2}/preflight*`, (route) =>
    route.fulfill(
      json({
        ...preflightCronograma,
        formato: new URL(route.request().url()).searchParams.get("formato"),
      }),
    ),
  );
  await page.addInitScript(() => localStorage.setItem("apu.refresh", "rt-test"));
}

async function capturar(
  objetivo: { screenshot: (o?: object) => Promise<Buffer> },
  nombre: string,
  testInfo: import("@playwright/test").TestInfo,
  pagina = false,
) {
  const buf = await objetivo.screenshot(pagina ? { fullPage: true } : {});
  if (testInfo.project.name !== "chromium") return;
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `${nombre}.png`), buf);
}

test("01-documentos", async ({ page }, testInfo) => {
  await base(page);
  await page.setViewportSize({ width: 1440, height: 1500 });
  await page.goto(DOCUMENTOS, { waitUntil: "networkidle", timeout: 30000 });
  await expect(page.getByRole("heading", { name: "Exportar" })).toBeVisible();
  await expect(page.getByText("Especificaciones técnicas (DOCX)")).toBeVisible();
  await expect(page.getByRole("button", { name: "Descargar presupuesto" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Descargar APUs" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Descargar cronograma" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Descargar cronograma" })).toBeInViewport();
  await capturar(page, "01-documentos", testInfo);
});

test("02-opciones-presupuesto", async ({ page }, testInfo) => {
  await base(page);
  await page.goto(DOCUMENTOS, { waitUntil: "networkidle", timeout: 30000 });
  await page.getByRole("combobox", { name: "Formato de presupuesto" }).click();
  await page.getByRole("option", { name: "PDF (.pdf)" }).click();
  await expect(page.getByRole("combobox", { name: "Orientación del PDF A4" })).toBeVisible();
  const tarjeta = page
    .locator('[data-slot="card"]')
    .filter({ has: page.getByRole("combobox", { name: "Formato de presupuesto" }) });
  await expect(tarjeta.getByRole("button", { name: "Descargar presupuesto" })).toBeEnabled();
  await capturar(tarjeta, "02-opciones-presupuesto", testInfo);
});

test("03-presupuesto-bloqueado", async ({ page }, testInfo) => {
  await base(page, {
    validacion: validacionFixture,
    bloqueosPresupuesto: [
      {
        codigo: "presupuesto-pu-cero",
        mensaje: "Hay rubros con precio unitario cero",
        rubros: validacionFixture.itemsPuCero,
      },
    ],
  });
  await page.setViewportSize({ width: 1440, height: 1500 });
  await page.goto(DOCUMENTOS, { waitUntil: "networkidle", timeout: 30000 });
  await expect(page.getByText("El presupuesto no puede exportarse")).toBeVisible();
  await expect(page.getByText("No se puede descargar presupuesto")).toBeVisible();
  await expect(page.getByRole("button", { name: "Descargar presupuesto" })).toBeDisabled();
  await capturar(page, "03-presupuesto-bloqueado", testInfo);
});

test("04-apus-organizacion", async ({ page }, testInfo) => {
  await base(page);
  await page.goto(DOCUMENTOS, { waitUntil: "networkidle", timeout: 30000 });
  await expect(page.getByRole("combobox", { name: "Organización de APUs" })).toBeVisible();
  const tarjeta = page
    .locator('[data-slot="card"]')
    .filter({ has: page.getByRole("combobox", { name: "Organización de APUs" }) });
  await expect(tarjeta.getByRole("button", { name: "Descargar APUs" })).toBeEnabled();
  await capturar(tarjeta, "04-apus-organizacion", testInfo);
});

test("05-cronograma-pdf", async ({ page }, testInfo) => {
  await base(page);
  await page.goto(DOCUMENTOS, { waitUntil: "networkidle", timeout: 30000 });
  await page.getByRole("combobox", { name: "Formato", exact: true }).click();
  await page.getByRole("option", { name: "PDF (.pdf)" }).last().click();
  await expect(page.getByRole("combobox", { name: "Papel del PDF de cronograma" })).toBeVisible();
  const tarjeta = page
    .locator('[data-slot="card"]')
    .filter({ has: page.getByRole("combobox", { name: "Papel del PDF de cronograma" }) });
  await expect(tarjeta.getByRole("button", { name: "Descargar cronograma" })).toBeEnabled();
  await capturar(tarjeta, "05-cronograma-pdf", testInfo);
});

test("06-cronograma-bloqueado", async ({ page }, testInfo) => {
  await base(page, {
    cronograma: cronogramaBorradorFixture,
    preflightCronograma: {
      ...preflightBloqueadoFixture,
      bloqueos: preflightBloqueadoFixture.bloqueos.filter(
        (b) => b.codigo === "cronograma-desviacion",
      ),
    },
  });
  await page.goto(DOCUMENTOS, { waitUntil: "networkidle", timeout: 30000 });
  await expect(page.getByText("El cronograma no puede exportarse en este formato")).toBeVisible();
  await expect(page.getByRole("link", { name: "Abrir el cronograma" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Descargar cronograma" })).toBeDisabled();
  const tarjeta = page
    .locator('[data-slot="card"]')
    .filter({ has: page.getByRole("combobox", { name: "Formato", exact: true }) });
  await capturar(tarjeta, "06-cronograma-bloqueado", testInfo);
});

test("07-et-sin-especificaciones", async ({ page }, testInfo) => {
  await base(page);
  const motivo = "El presupuesto no contiene APUs con Especificaciones Técnicas para exportar";
  await page.route(
    `${API}/documentos/especificaciones-tecnicas/${PRESUPUESTO_V2}/exportaciones`,
    (route) => route.fulfill(json({ codigo: "validacion", mensaje: motivo }, 400)),
  );
  await page.goto(DOCUMENTOS, { waitUntil: "networkidle", timeout: 30000 });
  const boton = page.getByRole("button", { name: "Descargar", exact: true });
  await expect(boton).toBeEnabled();
  await boton.click();
  await expect(page.getByText(motivo)).toBeVisible();
  // El aviso entra con una animación: se espera a que termine para fotografiarlo.
  await page.waitForTimeout(800);
  await capturar(page, "07-et-sin-especificaciones", testInfo);
});
