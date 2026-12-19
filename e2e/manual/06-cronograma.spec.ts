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
  versionesFixture,
} from "../../src/test/fixtures/presupuesto";
import {
  CRONOGRAMA_ID,
  cronogramaBorradorFixture,
  cronogramaDesactualizadoFixture,
  cronogramaFixture,
  cronogramaVistasFixture,
  perdidasFixture,
  preflightBloqueadoFixture,
  preflightExportableFixture,
} from "../../src/test/fixtures/cronograma";
import { tokenFixture } from "../../src/test/fixtures/auth";
import { mkdirSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

/**
 * Capturas del capítulo 06 del manual de usuario — Cronograma (P-33…P-36).
 * Mismo patrón que `e2e/manual/05-presupuesto.spec.ts`: `page.route()` sobre
 * la API y los fixtures compartidos de `src/test/fixtures/`, mundo Puente
 * Ambato / Ana Torres. Cada test **afirma antes de disparar** la captura.
 */

const __dirname = dirname(fileURLToPath(import.meta.url));
const API = "**/api/v1";
const OUT = join(__dirname, "..", "..", "docs", "manual", "img", "06-cronograma");
const CRONOGRAMA = `/proyectos/${PROYECTO_1}/cronograma`;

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

type Cronograma = typeof cronogramaFixture;

async function base(
  page: Page,
  {
    cronograma = cronogramaFixture as Cronograma | null,
    preflight = preflightExportableFixture,
  }: { cronograma?: Cronograma | null; preflight?: typeof preflightExportableFixture } = {},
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
  await page.route(`${API}/proyectos/${PROYECTO_1}/presupuestos*`, (route) =>
    route.fulfill(json(versionesFixture)),
  );
  await page.route(`${API}/presupuestos/${PRESUPUESTO_V2}`, (route) =>
    route.fulfill(json(presupuestoFixture)),
  );
  await page.route(`${API}/presupuestos/${PRESUPUESTO_V2}/cronograma`, (route) =>
    cronograma
      ? route.fulfill(json(cronograma))
      : route.fulfill(
          json({ codigo: "no-encontrado", mensaje: "El presupuesto no tiene cronograma" }, 404),
        ),
  );
  if (cronograma) {
    // Las actividades viajan también dentro de los capítulos del Gantt: hay que
    // sustituirlas ahí, no solo en `cronograma`, o el borrador no se ve.
    type Capitulo = (typeof cronogramaVistasFixture.gantt.capitulos)[number];
    const porId = new Map(cronograma.actividades.map((a) => [a.id, a]));
    const remapear = (capitulo: Capitulo): Capitulo => ({
      ...capitulo,
      subcapitulos: capitulo.subcapitulos.map(remapear),
      rubros: capitulo.rubros.map((r) => ({
        ...r,
        actividad: r.actividad ? (porId.get(r.actividad.id) ?? r.actividad) : null,
      })),
    });
    const vistas = {
      ...cronogramaVistasFixture,
      gantt: {
        cronograma,
        capitulos: cronogramaVistasFixture.gantt.capitulos.map(remapear),
      },
    };
    await page.route(`${API}/cronogramas/${CRONOGRAMA_ID}/vistas`, (route) =>
      route.fulfill(json(vistas)),
    );
  }
  await page.route(`${API}/documentos/cronograma/${PRESUPUESTO_V2}/preflight*`, (route) =>
    route.fulfill(
      json({ ...preflight, formato: new URL(route.request().url()).searchParams.get("formato") }),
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

test("01-sin-cronograma", async ({ page }, testInfo) => {
  await base(page, { cronograma: null });
  await page.goto(CRONOGRAMA, { waitUntil: "networkidle", timeout: 30000 });
  await expect(page.getByRole("heading", { name: "Cronograma" })).toBeVisible();
  await expect(
    page.getByText("No hay cronograma para esta versión del presupuesto."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Crear cronograma" })).toBeVisible();
  await capturar(page, "01-sin-cronograma", testInfo, true);
});

test("02-crear", async ({ page }, testInfo) => {
  await base(page, { cronograma: null });
  await page.goto(CRONOGRAMA, { waitUntil: "networkidle", timeout: 30000 });
  await page.getByRole("button", { name: "Crear cronograma" }).click();
  const dialogo = page.getByRole("dialog");
  await expect(dialogo.getByRole("heading", { name: "Crear cronograma" })).toBeVisible();
  await expect(dialogo.getByLabel("Número de períodos")).toHaveValue("4");
  await capturar(dialogo, "02-crear", testInfo);
});

test("03-periodos-fuera-de-rango", async ({ page }, testInfo) => {
  await base(page, { cronograma: null });
  await page.goto(CRONOGRAMA, { waitUntil: "networkidle", timeout: 30000 });
  await page.getByRole("button", { name: "Crear cronograma" }).click();
  const dialogo = page.getByRole("dialog");
  await dialogo.getByLabel("Número de períodos").fill("200");
  await expect(
    dialogo.getByText("El número de períodos debe estar entre 1 y 120 para mes."),
  ).toBeVisible();
  await expect(dialogo.getByRole("button", { name: "Crear", exact: true })).toBeDisabled();
  await capturar(dialogo, "03-periodos-fuera-de-rango", testInfo);
});

test("04-gantt", async ({ page }, testInfo) => {
  await base(page);
  await page.goto(CRONOGRAMA, { waitUntil: "networkidle", timeout: 30000 });
  await expect(page.getByRole("heading", { name: "Gantt jerárquico" })).toBeVisible();
  await expect(page.getByText("Excavación a máquina")).toBeVisible();
  await expect(page.getByText("Avance acumulado")).toBeVisible();
  await expect(page.getByRole("tab", { name: "Gantt" })).toHaveAttribute("aria-selected", "true");
  await capturar(page, "04-gantt", testInfo, true);
});

test("05-peso-del-mes", async ({ page }, testInfo) => {
  await base(page);
  await page.goto(CRONOGRAMA, { waitUntil: "networkidle", timeout: 30000 });
  const barra = page.getByRole("button", { name: /Segmento .* de Excavación a máquina/ });
  await expect(barra).toBeVisible();
  await barra.dblclick();
  const dialogo = page.getByRole("dialog");
  await expect(
    dialogo.getByRole("heading", { name: /Peso de .* en «Excavación a máquina»/ }),
  ).toBeVisible();
  await capturar(dialogo, "05-peso-del-mes", testInfo);
});

test("06-menu-barra", async ({ page }, testInfo) => {
  await base(page);
  await page.goto(CRONOGRAMA, { waitUntil: "networkidle", timeout: 30000 });
  const barra = page.getByRole("button", { name: /Segmento .* de Excavación a máquina/ });
  await barra.click({ button: "right" });
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitem", { name: "Eliminar barra" })).toBeVisible();
  await capturar(menu, "06-menu-barra", testInfo);
});

test("07-borrador", async ({ page }, testInfo) => {
  const preflight = {
    ...preflightBloqueadoFixture,
    bloqueos: preflightBloqueadoFixture.bloqueos.filter(
      (b) => b.codigo === "cronograma-desviacion",
    ),
  };
  await base(page, { cronograma: cronogramaBorradorFixture, preflight });
  await page.goto(CRONOGRAMA, { waitUntil: "networkidle", timeout: 30000 });
  await expect(page.getByText("Distribución incompleta")).toBeVisible();
  await expect(page.getByText("Sin asignar")).toBeVisible();
  await page.getByRole("button", { name: "1 actividad por asignar", exact: true }).click();
  await expect(page.getByText("Completa el cronograma para descargarlo")).toBeVisible();
  await capturar(page, "07-borrador", testInfo, true);
});

test("08-desactualizado", async ({ page }, testInfo) => {
  await base(page, { cronograma: cronogramaDesactualizadoFixture });
  await page.goto(CRONOGRAMA, { waitUntil: "networkidle", timeout: 30000 });
  await expect(page.getByText("Desactualizado", { exact: true })).toBeVisible();
  await expect(
    page.getByText("La vista está desactualizada respecto del presupuesto"),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Revisar" })).toBeVisible();
  await capturar(page, "08-desactualizado", testInfo, true);
});

test("09-valorizado", async ({ page }, testInfo) => {
  await base(page);
  await page.goto(`${CRONOGRAMA}?vista=valorizado`, { waitUntil: "networkidle", timeout: 30000 });
  await expect(page.getByRole("tab", { name: "Cronograma valorizado" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByText("Monto programado")).toBeVisible();
  await capturar(page, "09-valorizado", testInfo, true);
});

test("10-curva-s", async ({ page }, testInfo) => {
  await base(page);
  await page.goto(`${CRONOGRAMA}?vista=curva-s`, { waitUntil: "networkidle", timeout: 30000 });
  await expect(page.getByRole("tab", { name: "Curva S" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("Curva S de programación acumulada")).toBeAttached();
  await capturar(page, "10-curva-s", testInfo, true);
});

test("11-reconfigurar", async ({ page }, testInfo) => {
  await base(page);
  await page.route(`${API}/cronogramas/${CRONOGRAMA_ID}/configuracion`, (route) =>
    route.fulfill(
      json(
        {
          codigo: "configuracion-cronograma-requiere-confirmacion",
          mensaje: "La nueva configuración borra avances",
          perdidas: perdidasFixture,
        },
        409,
      ),
    ),
  );
  await page.goto(CRONOGRAMA, { waitUntil: "networkidle", timeout: 30000 });
  await page.getByRole("button", { name: "Reconfigurar" }).click();
  const config = page.getByRole("dialog");
  await config.getByLabel("Número de períodos").fill("3");
  await config.getByRole("button", { name: "Reconfigurar", exact: true }).click();
  const dialogo = page.getByRole("dialog");
  await expect(
    dialogo.getByRole("heading", { name: "Confirmar cambio de configuración" }),
  ).toBeVisible();
  await expect(dialogo.getByText("Estos avances se borrarán")).toBeVisible();
  await capturar(dialogo, "11-reconfigurar", testInfo);
});
