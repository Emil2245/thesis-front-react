import { expect, test, type Page } from "@playwright/test";
import { APU_1, apuDetalleFixture } from "../src/test/fixtures/apu";
import { tokenFixture } from "../src/test/fixtures/auth";
import {
  PRESUPUESTO_V2,
  presupuestoFixture,
  versionesFixture,
} from "../src/test/fixtures/presupuesto";
import {
  PROYECTO_1,
  parametrosCiFixture,
  parametrosFixture,
  perfilesRedondeoFixture,
  proyectoDetalleFixture,
  proyectosFixture,
} from "../src/test/fixtures/proyectos";

/**
 * Los avisos no estorban: repetir la acción con el ratón donde estaba llega al botón, y con la página
 * abajo del todo, o en un diálogo, no tapan ningún control. Las capturas se piden con `CAPTURAS=<carpeta>`.
 */
const API = "**/api/v1";
const TAMANOS = [
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
  { width: 390, height: 844 },
];

/** Sirve los datos y rechaza todos los cambios, que cuenta. */
async function servir(page: Page, ruta: string) {
  let intentos = 0;
  const proyectos = Array.from({ length: 25 }, (_, i) => ({
    ...proyectosFixture[0],
    id: `${PROYECTO_1.slice(0, -2)}${i + 10}`,
    nombreProyecto: `Proyecto ${i + 1}`,
  }));
  const respuestas: Record<string, unknown> = {
    "/auth/refresh": tokenFixture,
    ...Object.fromEntries(proyectos.map((p) => [`/proyectos/${p.id}`, p])),
    "/proyectos": { items: proyectos, total: 60, page: 0, size: 25, totalPaginas: 3 },
    [`/proyectos/${PROYECTO_1}`]: proyectoDetalleFixture,
    [`/proyectos/${PROYECTO_1}/parametros`]: parametrosFixture,
    [`/proyectos/${PROYECTO_1}/ci`]: parametrosCiFixture,
    [`/proyectos/${PROYECTO_1}/presupuestos`]: versionesFixture,
    [`/presupuestos/${PRESUPUESTO_V2}`]: presupuestoFixture,
    [`/apus/${APU_1}`]: apuDetalleFixture,
    "/config/perfiles-redondeo": perfilesRedondeoFixture,
    "/proyectos-ejemplo": [],
  };
  await page.route(`${API}/**`, (route) => {
    const camino = new URL(route.request().url()).pathname.replace("/api/v1", "");
    if (route.request().method() === "GET" || camino === "/auth/refresh") {
      return route.fulfill({ json: respuestas[camino] ?? {} });
    }
    intentos += 1;
    return route.abort();
  });
  await page.addInitScript(() => localStorage.setItem("apu.refresh", "rt-test"));
  await page.goto(ruta);
  return () => intentos;
}

/** Los controles visibles que quedan debajo de un aviso, por su nombre. */
const tapados = (page: Page) =>
  page.evaluate(() => {
    const avisos = [...document.querySelectorAll("[data-sonner-toast]")].map((a) =>
      a.getBoundingClientRect(),
    );
    const raiz = document.querySelector("[role=dialog]") ?? document;
    return [...raiz.querySelectorAll("a, button, input, textarea, [role=combobox]")]
      .filter((control) => !control.closest("[data-sonner-toaster]") && control.checkVisibility())
      .filter((control) => {
        const c = control.getBoundingClientRect();
        // Lo que el desplazamiento deja fuera de su contenedor no se ve.
        const main = control.closest("main")?.getBoundingClientRect();
        if (main && (c.top >= main.bottom || c.bottom <= main.top)) return false;
        return avisos.some(
          (a) => c.left < a.right && c.right > a.left && c.top < a.bottom && c.bottom > a.top,
        );
      })
      .map((control) => control.getAttribute("aria-label") ?? control.textContent);
  });

const alFinal = (page: Page) =>
  page.locator("main main").evaluate((m) => m.scrollTo(0, m.scrollHeight));

const aviso = (page: Page) => page.locator("[data-sonner-toast]");

async function comprobar(page: Page, nombre: string) {
  await expect(aviso(page).first()).toContainText("No hay conexión con el servidor");
  await page.waitForTimeout(500); // termina de entrar
  if (process.env.CAPTURAS) {
    const ancho = page.viewportSize()?.width;
    await page.screenshot({ path: `${process.env.CAPTURAS}/avisos-${nombre}-${ancho}.png` });
  }
  expect(await tapados(page)).toEqual([]);
}

/** Dos clics seguidos en el mismo punto, sin mover el ratón. */
async function pulsarDosVeces(page: Page, nombre: string, intentos: () => number) {
  await page.getByRole("button", { name: nombre, exact: true }).click();
  await expect(aviso(page)).toHaveCount(1);
  await page.waitForTimeout(500);
  await page.mouse.down();
  await page.mouse.up();
  await expect.poll(intentos).toBe(2);
}

for (const viewport of TAMANOS) {
  test.describe(`avisos a ${viewport.width} px`, () => {
    test.use({ viewport });

    test("no tapan «Guardar parámetros»", async ({ page }) => {
      const intentos = await servir(page, `/proyectos/${PROYECTO_1}/parametros`);
      await expect(page.getByLabel(/CI del proyecto/)).toBeVisible();
      await pulsarDosVeces(page, "Guardar parámetros", intentos);
      await alFinal(page);
      await comprobar(page, "parametros");
      // Se va solo aunque el ratón siga donde estaba.
      await expect(aviso(page)).toHaveCount(0, { timeout: 8000 });
    });

    test("no tapan la paginación", async ({ page }) => {
      await servir(page, "/proyectos");
      await page
        .getByRole("row", { name: /Proyecto 25/ })
        .getByRole("button")
        .click();
      await page.getByRole("menuitemradio", { name: "Finalizado" }).click();
      await alFinal(page);
      await comprobar(page, "lista");
      await page.getByRole("button", { name: "Página siguiente" }).click();
    });

    test("no tapan el pie de «Crear proyecto» y cerrarlos no lo cierra", async ({ page }) => {
      const intentos = await servir(page, "/proyectos");
      const nuevo = page.getByRole("button", { name: "Nuevo proyecto" });
      // La primera carga espera a que el servidor de desarrollo compile la página.
      await expect(nuevo).toBeVisible({ timeout: 20_000 });
      await nuevo.click();
      await page.getByLabel("Nombre del proyecto").fill("Puente");
      await page.getByLabel("Entidad contratante").fill("GAD");
      await page.getByLabel("Duración").fill("6");
      await pulsarDosVeces(page, "Crear proyecto", intentos);
      await comprobar(page, "crear-proyecto");
      await page.getByRole("button", { name: "Cerrar aviso" }).first().click();
      await expect(aviso(page)).toHaveCount(1);
      await expect(page.getByLabel("Nombre del proyecto")).toHaveValue("Puente");
    });

    test("no tapan la versión", async ({ page }) => {
      await servir(page, `/proyectos/${PROYECTO_1}/apus/${APU_1}?v=${PRESUPUESTO_V2}`);
      await page.getByRole("button", { name: "Editar encabezado" }).click();
      await page.getByRole("button", { name: "Guardar", exact: true }).click();
      await page.getByRole("combobox", { name: "Seleccionar versión" }).click();
      await expect(page.getByRole("option").first()).toBeVisible();
    });
  });
}
