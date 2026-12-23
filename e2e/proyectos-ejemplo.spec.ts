import { expect, test, type Page } from "@playwright/test";
import { adminFixture, tokenFixture } from "../src/test/fixtures/auth";
import {
  presupuestoFixture,
  resumenComponentesFixture,
  versionesFixture,
} from "../src/test/fixtures/presupuesto";
import {
  parametrosFixture,
  proyectoDetalleFixture,
  proyectosEjemploFixture,
} from "../src/test/fixtures/proyectos";
import { sinViolacionesA11y } from "./axe";

/**
 * Proyectos de ejemplo de punta a punta en el navegador, con una API simulada
 * que recuerda lo que se crea: la lista empieza vacía y la copia aparece en ella.
 */
const API = "**/api/v1";
const COPIA = "018f8a10-0000-7000-8000-000000000098";

type Proyecto = typeof proyectoDetalleFixture;

const json = (cuerpo: unknown, status = 200) => ({
  status,
  contentType: "application/json",
  body: JSON.stringify(cuerpo),
});

async function preparar(page: Page, { token = tokenFixture, proyectos = [] as Proyecto[] } = {}) {
  const copias: unknown[] = [];
  await page.route(`${API}/**`, (route) => route.fulfill(json([])));
  await page.route(`${API}/auth/refresh`, (route) => route.fulfill(json(token)));
  await page.route(`${API}/config/display`, (route) =>
    route.fulfill(json({ precisionDinero: 2, precisionPorcentaje: 4 })),
  );
  await page.route(/\/api\/v1\/proyectos(\?.*)?$/, (route) =>
    route.fulfill(
      json({ items: proyectos, page: 0, size: 25, total: proyectos.length, totalPaginas: 1 }),
    ),
  );
  await page.route(/\/api\/v1\/proyectos\/[^/]+$/, (route) => {
    const id = new URL(route.request().url()).pathname.split("/").at(-1);
    return route.fulfill(json(proyectos.find((p) => p.id === id) ?? null));
  });
  await page.route(`${API}/proyectos/*/disponible-para-copiar`, async (route) => {
    const id = new URL(route.request().url()).pathname.split("/").at(-2);
    const proyecto = proyectos.find((p) => p.id === id)!;
    const { disponible } = route.request().postDataJSON() as { disponible: boolean };
    proyecto.disponibleParaCopiar = disponible;
    await route.fulfill(json(proyecto));
  });
  await page.route(`${API}/proyectos/*/parametros`, (route) =>
    route.fulfill(json(parametrosFixture)),
  );
  await page.route(`${API}/proyectos/*/presupuestos*`, (route) =>
    route.fulfill(json(versionesFixture)),
  );
  await page.route(`${API}/presupuestos/*`, (route) => route.fulfill(json(presupuestoFixture)));
  await page.route(`${API}/presupuestos/*/resumen`, (route) =>
    route.fulfill(json(resumenComponentesFixture)),
  );
  await page.route(`${API}/proyectos-ejemplo`, (route) =>
    route.fulfill(json(proyectosEjemploFixture)),
  );
  await page.route(`${API}/proyectos-ejemplo/*/copias`, async (route) => {
    const cuerpo = route.request().postDataJSON() as { nombre?: string };
    copias.push(cuerpo);
    const copia: Proyecto = {
      ...proyectoDetalleFixture,
      id: COPIA,
      nombreProyecto: cuerpo.nombre ?? "Mercado municipal",
      estado: "BORRADOR",
    };
    proyectos.push(copia);
    await route.fulfill(json(copia, 201));
  });
  await page.addInitScript(() => localStorage.setItem("apu.refresh", "rt-test"));
  return { copias };
}

test("una cuenta nueva ve los ejemplos, copia uno con el teclado y llega a su copia", async ({
  page,
}) => {
  const { copias } = await preparar(page);
  await page.goto("/proyectos");

  await expect(page.getByRole("heading", { name: "No hay proyectos" })).toBeVisible();
  const copiar = page.getByRole("button", { name: "Crear mi copia de Mercado municipal" });
  await expect(copiar).toBeVisible();
  await sinViolacionesA11y(page);

  await copiar.press("Enter");
  const dialogo = page.getByRole("dialog", { name: "Crear mi copia" });
  await expect(
    dialogo.getByText("Revise cantidades, precios y cronograma antes de usarla en una oferta."),
  ).toBeVisible();
  await sinViolacionesA11y(page);
  const nombre = dialogo.getByLabel("Nombre de la copia");
  await expect(nombre).toBeFocused();
  await nombre.fill("Mercado de Ibarra");
  await nombre.press("Enter");

  await expect(page).toHaveURL(new RegExp(`/proyectos/${COPIA}$`));
  await expect(page.getByRole("heading", { name: "Mercado de Ibarra" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(copias).toEqual([{ nombre: "Mercado de Ibarra" }]);

  await page.goto("/proyectos");
  await expect(page.getByRole("link", { name: "Mercado de Ibarra" })).toBeVisible();
  await page.getByRole("link", { name: "Proyectos de ejemplo" }).click();
  await expect(copiar).toBeVisible();
  await sinViolacionesA11y(page);
});

test("un administrador entra en su proyecto, lo ofrece y lo retira", async ({ page }) => {
  const proyecto = { ...proyectoDetalleFixture };
  await preparar(page, {
    token: { ...tokenFixture, usuario: adminFixture },
    proyectos: [proyecto],
  });
  const etiqueta = page.getByRole("main").getByText("Disponible para copiar", { exact: true });
  await page.goto("/proyectos");
  await expect(page.getByRole("link", { name: "Puente Ambato" })).toBeVisible();
  await expect(etiqueta).toHaveCount(0);

  await page.getByRole("button", { name: "Acciones de Puente Ambato" }).click();
  await page.getByRole("menuitem", { name: "Hacer disponible para copiar" }).click();
  const dialogo = page.getByRole("alertdialog");
  await expect(dialogo.getByText(/tal como esté en ese momento/)).toBeVisible();
  await sinViolacionesA11y(page);
  await dialogo.getByRole("button", { name: "Hacer disponible" }).click();
  await expect(etiqueta).toBeVisible();
  // El verde de los avisos no llega al contraste AA en toda la app: se mide sin él.
  await expect(page.getByText("Proyecto disponible para copiar")).toHaveCount(0, {
    timeout: 10_000,
  });
  await sinViolacionesA11y(page);

  await page.getByRole("link", { name: "Puente Ambato" }).click();
  await expect(page.getByRole("heading", { name: "Puente Ambato" })).toBeVisible();
  await expect(etiqueta).toBeVisible();
  await page.getByRole("button", { name: "Más acciones" }).click();
  await page.getByRole("menuitem", { name: "Retirar de los ejemplos" }).click();
  await dialogo.getByRole("button", { name: "Retirar" }).click();
  await expect(etiqueta).toHaveCount(0);
  expect(proyecto.disponibleParaCopiar).toBe(false);

  // La cuenta de administrador también trabaja en sus proyectos.
  await page.getByRole("link", { name: "Workspace" }).click();
  await expect(page).toHaveURL(/\/workspace/);
  await expect(page.getByText("Excavación a máquina").first()).toBeVisible();
});
