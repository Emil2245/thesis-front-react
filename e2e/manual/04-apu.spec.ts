import { expect, test, type Page } from "@playwright/test";
import {
  PROYECTO_1,
  parametrosCiFixture,
  parametrosFixture,
  proyectoDetalleFixture,
  proyectosFixture,
} from "../../src/test/fixtures/proyectos";
import {
  PRESUPUESTO_V2,
  presupuestoFixture,
  versionesFixture,
} from "../../src/test/fixtures/presupuesto";
import {
  APU_1,
  PLANTILLA_APU_1,
  PLANTILLA_APU_2,
  apuCalculoFixture,
  apuConHmFixture,
  apuResumenFixture,
  plantillaDetalleFixture,
} from "../../src/test/fixtures/apu";
import { bibliotecaFixture } from "../../src/test/fixtures/biblioteca";
import { insumosBusquedaFixture, insumosFixture } from "../../src/test/fixtures/insumos";
import { tokenFixture } from "../../src/test/fixtures/auth";
import { mkdirSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

/**
 * Capturas del capítulo 04 del manual de usuario — APU (P-19…P-23, P-26,
 * P-27, P-45). Mismo patrón que `e2e/manual/05-presupuesto.spec.ts`:
 * `page.route()` sobre la API y los fixtures compartidos de
 * `src/test/fixtures/`, mundo Puente Ambato / Ana Torres.
 *
 * Cada test **afirma antes de disparar** la captura (lección del plan 064).
 */

const __dirname = dirname(fileURLToPath(import.meta.url));
const API = "**/api/v1";
const OUT = join(__dirname, "..", "..", "docs", "manual", "img", "04-apu");

const json = (body: unknown, status = 200) => ({
  status,
  contentType: "application/json",
  body: JSON.stringify(body),
});

const listado = {
  items: proyectosFixture,
  page: 0,
  size: 25,
  total: proyectosFixture.length,
  totalPaginas: 1,
};

const paginaApus = (contenido: typeof apuResumenFixture, totalElementos = contenido.length) => ({
  contenido,
  page: 0,
  size: contenido.length,
  totalElementos,
  totalPaginas: Math.ceil(totalElementos / Math.max(contenido.length, 1)),
});

const plantillaSistema = {
  id: PLANTILLA_APU_1,
  nombre: "Excavación típica",
  descripcionRubro: "Plantilla base para excavaciones",
  unidad: "m3",
  tipo: "SISTEMA" as const,
  createdAt: "2026-07-01T00:00:00Z",
  updatedAt: "2026-07-01T00:00:00Z",
};
const plantillaPersonal = {
  id: PLANTILLA_APU_2,
  nombre: "Replanteo personal",
  descripcionRubro: "Plantilla personal propia",
  unidad: "m2",
  tipo: "PERSONAL" as const,
  createdAt: "2026-07-20T00:00:00Z",
  updatedAt: "2026-07-20T00:00:00Z",
};

const plantillasSistema = [plantillaSistema, ...bibliotecaFixture];

async function base(
  page: Page,
  { apu = apuConHmFixture, ciIndividual = false, et = null as string | null } = {},
) {
  await page.route(`${API}/**`, (route) => route.fulfill(json({})));
  await page.route(`${API}/auth/refresh`, (route) => route.fulfill(json(tokenFixture)));
  await page.route(`${API}/proyectos*`, (route) => route.fulfill(json(listado)));
  await page.route(`${API}/proyectos/${PROYECTO_1}`, (route) =>
    route.fulfill(json(proyectoDetalleFixture)),
  );
  await page.route(`${API}/proyectos/${PROYECTO_1}/parametros`, (route) =>
    route.fulfill(json(parametrosFixture)),
  );
  await page.route(`${API}/proyectos/${PROYECTO_1}/ci`, (route) =>
    route.fulfill(json({ ...parametrosCiFixture, ciIndividualHabilitado: ciIndividual })),
  );
  await page.route(`${API}/proyectos/${PROYECTO_1}/presupuestos*`, (route) =>
    route.fulfill(json(versionesFixture)),
  );
  await page.route(`${API}/presupuestos/${PRESUPUESTO_V2}`, (route) =>
    route.fulfill(json(presupuestoFixture)),
  );
  await page.route(`${API}/presupuestos/${PRESUPUESTO_V2}/apus*`, (route) =>
    route.fulfill(json(paginaApus(apuResumenFixture))),
  );
  await page.route(`${API}/apus/${APU_1}`, (route) => route.fulfill(json(apu)));
  await page.route(`${API}/apus/${APU_1}/calculo`, (route) =>
    route.fulfill(json(apuCalculoFixture)),
  );
  await page.route(`${API}/apus/${APU_1}/especificacion-tecnica`, (route) =>
    route.fulfill(json({ apuId: APU_1, contenido: et })),
  );
  await page.route(`${API}/proyectos/${PROYECTO_1}/insumos/selector*`, (route) => {
    const url = new URL(route.request().url());
    const locales = url.searchParams.get("soloLocales") === "true";
    const items = insumosBusquedaFixture.filter((i) => !locales || i.fuente === "PROYECTO");
    return route.fulfill(
      json({ contenido: items, page: 0, size: 25, totalElementos: items.length, totalPaginas: 1 }),
    );
  });
  await page.route(`${API}/proyectos/${PROYECTO_1}/insumos*`, (route) =>
    route.fulfill(
      json({
        items: insumosFixture,
        total: insumosFixture.length,
        page: 0,
        size: 200,
        totalPaginas: 1,
      }),
    ),
  );
  await page.route(`${API}/plantillas-apu*`, (route) => {
    const tipo = new URL(route.request().url()).searchParams.get("tipo");
    const todas = [plantillaSistema, plantillaPersonal];
    return route.fulfill(json(todas.filter((p) => !tipo || p.tipo === tipo)));
  });
  await page.route(`${API}/plantillas-apu/busqueda*`, (route) => {
    const params = new URL(route.request().url()).searchParams;
    const q = params.get("q")?.toLowerCase() ?? "";
    const items = [...plantillasSistema, plantillaPersonal].filter(
      (p) => params.getAll("tipo").includes(p.tipo) && p.nombre.toLowerCase().includes(q),
    );
    return route.fulfill(
      json({ items, total: items.length, page: 0, size: 20, totalPaginas: items.length ? 1 : 0 }),
    );
  });
  await page.route(`${API}/plantillas-apu/${PLANTILLA_APU_1}`, (route) =>
    route.fulfill(json(plantillaDetalleFixture)),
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

const LISTA = `/proyectos/${PROYECTO_1}/apus`;
const EDITOR = `/proyectos/${PROYECTO_1}/apus/${APU_1}`;

test("01-lista", async ({ page }, testInfo) => {
  await base(page);
  await page.goto(LISTA, { waitUntil: "networkidle", timeout: 30000 });
  await expect(page.getByRole("heading", { name: "APUs" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Excavación a máquina" })).toBeVisible();
  await expect(page.getByText("Mostrando 4 de 4 APUs")).toBeVisible();
  await capturar(page, "01-lista", testInfo, true);
});

test("02-paginacion", async ({ page }, testInfo) => {
  await base(page);
  const veinte = Array.from({ length: 20 }, (_, i) => ({
    ...apuResumenFixture[i % apuResumenFixture.length],
    id: `018f8a40-0000-7000-8000-0000000002${String(i).padStart(2, "0")}`,
    codigo: `APU-${String(i + 1).padStart(3, "0")}`,
    vinculado: false,
  }));
  await page.route(`${API}/presupuestos/${PRESUPUESTO_V2}/apus*`, (route) =>
    route.fulfill(json(paginaApus(veinte, 45))),
  );
  await page.goto(LISTA, { waitUntil: "networkidle", timeout: 30000 });
  await expect(page.getByText("Mostrando 20 de 45 APUs")).toBeVisible();
  await expect(page.getByRole("button", { name: "Página siguiente" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Página anterior" })).toBeDisabled();
  const pie = page.getByText("Mostrando 20 de 45 APUs").locator("..");
  await capturar(pie, "02-paginacion", testInfo);
});

test("03-nuevo-apu", async ({ page }, testInfo) => {
  await base(page);
  await page.goto(LISTA, { waitUntil: "networkidle", timeout: 30000 });
  await page.getByRole("button", { name: "Nuevo APU" }).click();
  const dialogo = page.getByRole("dialog");
  await expect(dialogo.getByRole("heading", { name: "Nuevo APU" })).toBeVisible();
  await dialogo.getByLabel("Descripción").fill("Replanteo y nivelación");
  await dialogo.getByLabel("Unidad").fill("m2");
  await capturar(dialogo, "03-nuevo-apu", testInfo);
});

test("04-nuevo-apu-plantilla", async ({ page }, testInfo) => {
  await base(page);
  await page.goto(LISTA, { waitUntil: "networkidle", timeout: 30000 });
  await page.getByRole("button", { name: "Nuevo APU" }).click();
  const dialogo = page.getByRole("dialog");
  await dialogo.getByRole("tab", { name: "Desde plantilla" }).click();
  await dialogo.getByRole("searchbox", { name: "Buscar plantillas" }).fill("desalojo");
  await expect(dialogo.getByRole("button", { name: /^Usar/ })).toHaveCount(2);
  await dialogo
    .getByRole("button", { name: "Usar Desalojo de escombros (Centro Médico Tulcán)" })
    .click();
  await expect(dialogo.getByLabel("Descripción")).toHaveValue("Desalojo de escombros");
  await expect(dialogo.getByText("Los valores son referenciales y deben revisarse")).toBeVisible();
  await capturar(dialogo, "04-nuevo-apu-plantilla", testInfo);
});

test("05-editor", async ({ page }, testInfo) => {
  await base(page);
  await page.goto(EDITOR, { waitUntil: "networkidle", timeout: 30000 });
  await expect(page.getByText("Excavación a máquina").first()).toBeVisible();
  await expect(page.getByText("Herramienta Menor (%HM × Subtotal N)")).toBeVisible();
  await expect(page.getByText("Retroexcavadora")).toBeVisible();
  await expect(page.getByText("Costo Total")).toBeVisible();
  await capturar(page, "05-editor", testInfo, true);
});

test("06-selector-local", async ({ page }, testInfo) => {
  await base(page);
  await page.goto(EDITOR, { waitUntil: "networkidle", timeout: 30000 });
  await page.getByRole("button", { name: "Agregar insumo a Materiales" }).click();
  const dialogo = page.getByRole("dialog");
  await expect(dialogo.getByRole("heading", { name: "Seleccionar insumo" })).toBeVisible();
  await expect(dialogo.getByText("M-001 — Cemento Portland Tipo I")).toBeVisible();
  await expect(dialogo.getByText("C-001")).toHaveCount(0);
  await capturar(dialogo, "06-selector-local", testInfo);
});

test("07-selector-combinada", async ({ page }, testInfo) => {
  await base(page);
  await page.goto(EDITOR, { waitUntil: "networkidle", timeout: 30000 });
  await page.getByRole("button", { name: "Agregar insumo a Materiales" }).click();
  const dialogo = page.getByRole("dialog");
  await dialogo.getByRole("combobox").click();
  await page.getByRole("option", { name: "Combinada" }).click();
  await expect(dialogo.getByText("C-001 — Cemento IESS")).toBeVisible();
  await expect(dialogo.getByText("Base IESS 2026")).toBeVisible();
  await capturar(dialogo, "07-selector-combinada", testInfo);
});

test("08-ci-propio-cero", async ({ page }, testInfo) => {
  const apuCero = {
    ...apuConHmFixture,
    porcentajeIndirecto: 0,
    porcentajeIndirectoEfectivo: 0,
    costoIndirecto: 0,
    costoTotal: 800,
    precioUnitario: 800,
  };
  await base(page, { apu: apuCero, ciIndividual: true });
  await page.goto(EDITOR, { waitUntil: "networkidle", timeout: 30000 });
  const tarjeta = page.locator(".rounded-xl").filter({ hasText: "Costo unitario" }).first();
  await expect(tarjeta.getByText("Valor propio")).toBeVisible();
  await expect(tarjeta.getByRole("button", { name: /Usar valor del proyecto/ })).toBeVisible();
  await capturar(tarjeta, "08-ci-propio-cero", testInfo);
});

test("09-ci-editar", async ({ page }, testInfo) => {
  await base(page, { ciIndividual: true });
  await page.goto(EDITOR, { waitUntil: "networkidle", timeout: 30000 });
  await page.getByRole("button", { name: "Editar porcentaje de indirectos" }).click();
  const tarjeta = page.locator(".rounded-xl").filter({ hasText: "Costo unitario" }).first();
  const campo = tarjeta.getByRole("textbox");
  await expect(campo).toBeVisible();
  await campo.fill("12.5");
  await capturar(tarjeta, "09-ci-editar", testInfo);
});

test("10-desglose", async ({ page }, testInfo) => {
  await base(page);
  await page.goto(EDITOR, { waitUntil: "networkidle", timeout: 30000 });
  await page.getByRole("button", { name: "Desglose" }).click();
  const dialogo = page.getByRole("dialog");
  await expect(dialogo.getByRole("heading", { name: "Desglose de cálculo" })).toBeVisible();
  await expect(dialogo.getByText("1.000000 × 45.000000 × 0.050000")).toBeVisible();
  await capturar(dialogo, "10-desglose", testInfo);
});

test("11-especificacion-tecnica", async ({ page }, testInfo) => {
  await base(page, {
    et: "Excavación mecánica con retroexcavadora hasta la cota de proyecto. Medición por m3 de material excavado.",
  });
  await page.goto(EDITOR, { waitUntil: "networkidle", timeout: 30000 });
  const area = page.getByRole("textbox", { name: "Especificación técnica" });
  await expect(area).toHaveValue(/Excavación mecánica/);
  const tarjeta = page.locator('[data-slot="card"]').filter({ hasText: "Especificación técnica" });
  await capturar(tarjeta.last(), "11-especificacion-tecnica", testInfo);
});

test("12-guardar-plantilla", async ({ page }, testInfo) => {
  await base(page);
  await page.goto(EDITOR, { waitUntil: "networkidle", timeout: 30000 });
  await page.getByRole("button", { name: "Guardar como plantilla" }).click();
  const dialogo = page.getByRole("dialog");
  await expect(dialogo.getByRole("heading", { name: "Guardar como plantilla" })).toBeVisible();
  await dialogo.getByLabel("Nombre *").fill("Excavación a máquina estándar");
  await capturar(dialogo, "12-guardar-plantilla", testInfo);
});

test("13-plantillas-apu", async ({ page }, testInfo) => {
  await base(page);
  await page.goto("/plantillas", { waitUntil: "networkidle", timeout: 30000 });
  await expect(page.getByRole("heading", { name: "Plantillas APU" })).toBeVisible();
  await expect(page.getByText("Replanteo personal")).toBeVisible();
  await capturar(page, "13-plantillas-apu", testInfo, true);
});

test("14-plantillas-sistema", async ({ page }, testInfo) => {
  await base(page);
  await page.goto("/plantillas", { waitUntil: "networkidle", timeout: 30000 });
  await page.getByRole("tab", { name: "Sistema" }).click();
  await expect(page.getByText("Cubiertas UPEC")).toBeVisible();
  // Un nombre de más de 200 caracteres ocupa varias líneas, pero no ensancha la tabla.
  const tabla = page.locator("[data-slot='table-container']");
  expect(await tabla.evaluate((t) => t.scrollWidth <= t.clientWidth)).toBe(true);
  await capturar(page, "14-plantillas-sistema", testInfo, true);
});
