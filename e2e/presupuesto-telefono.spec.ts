import { expect, test, type Locator, type Page } from "@playwright/test";
import { tokenFixture } from "../src/test/fixtures/auth";
import { presupuestoGrandeFixture } from "../src/test/fixtures/grandes";
import {
  PRESUPUESTO_V2,
  presupuestoFixture,
  resumenComponentesFixture,
  validacionFixture,
  versionesFixture,
} from "../src/test/fixtures/presupuesto";
import {
  PROYECTO_1,
  parametrosFixture,
  proyectoDetalleFixture,
  proyectosFixture,
} from "../src/test/fixtures/proyectos";

/**
 * En el teléfono el árbol del presupuesto es más ancho que la pantalla: se desplaza de lado y no
 * esconde importes ni botones. Las capturas se piden con `CAPTURAS=<carpeta>`.
 */
const API = "**/api/v1";

async function abrir(page: Page, presupuesto: unknown = presupuestoFixture) {
  const respuestas: Record<string, unknown> = {
    "/auth/refresh": tokenFixture,
    "/proyectos": { items: proyectosFixture, total: 3, page: 0, size: 25, totalPaginas: 1 },
    [`/proyectos/${PROYECTO_1}`]: proyectoDetalleFixture,
    [`/proyectos/${PROYECTO_1}/parametros`]: parametrosFixture,
    [`/proyectos/${PROYECTO_1}/presupuestos`]: versionesFixture,
    [`/presupuestos/${PRESUPUESTO_V2}`]: presupuesto,
    [`/presupuestos/${PRESUPUESTO_V2}/resumen`]: resumenComponentesFixture,
    [`/presupuestos/${PRESUPUESTO_V2}/validacion`]: validacionFixture,
  };
  await page.route(`${API}/**`, (route) => {
    const camino = new URL(route.request().url()).pathname.replace("/api/v1", "");
    return route.fulfill({ json: respuestas[camino] ?? {} });
  });
  await page.addInitScript(() => localStorage.setItem("apu.refresh", "rt-test"));
  await page.goto(`/proyectos/${PROYECTO_1}/presupuesto?v=${PRESUPUESTO_V2}`);
  const arbol = page.getByTestId("arbol-presupuesto");
  await expect(arbol).toBeVisible({ timeout: 20_000 });
  return arbol;
}

/** El elemento se ve entero dentro del árbol, que recorta lo que sobra. */
const aLaVista = async (arbol: Locator, elemento: Locator) => {
  const marco = (await arbol.boundingBox())!;
  const caja = (await elemento.boundingBox())!;
  return caja.x >= marco.x && caja.x + caja.width <= marco.x + marco.width;
};

test.describe("a 390 px", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("el importe y los botones se alcanzan desplazando de lado", async ({ page, isMobile }) => {
    test.skip(isMobile, "La rueda es del escritorio");
    const arbol = await abrir(page);
    await arbol.getByRole("button", { name: "Expandir capítulo 2" }).click();
    const importe = arbol.getByText("$14,000.00").first();
    const eliminar = arbol.getByRole("button", { name: "Eliminar rubro" });
    expect(await aLaVista(arbol, eliminar)).toBe(false);
    if (process.env.CAPTURAS) {
      await page.screenshot({ path: `${process.env.CAPTURAS}/presupuesto-390.png` });
    }

    await arbol.hover();
    await page.mouse.wheel(2000, 0);
    await expect.poll(() => aLaVista(arbol, eliminar)).toBe(true);
    expect(await aLaVista(arbol, importe)).toBe(true);
    if (process.env.CAPTURAS) {
      await page.screenshot({ path: `${process.env.CAPTURAS}/presupuesto-390-desplazado.png` });
    }
    // Se desplaza el árbol, no la página.
    expect(await page.evaluate(() => document.scrollingElement!.scrollLeft)).toBe(0);
  });

  test("con el tabulador, el árbol se desplaza hasta el control enfocado", async ({ page }) => {
    const arbol = await abrir(page);
    await arbol.getByRole("button", { name: "Expandir capítulo 1" }).focus();
    for (const nombre of [
      "Agregar subcapítulo",
      "Agregar rubro",
      "Mover capítulo",
      "Editar descripción",
      "Eliminar capítulo",
    ]) {
      await page.keyboard.press("Tab");
      const boton = arbol.getByRole("button", { name: nombre }).first();
      await expect(boton).toBeFocused();
      await expect.poll(() => aLaVista(arbol, boton)).toBe(true);
    }
    expect(await aLaVista(arbol, arbol.getByText("$4,500.00"))).toBe(true);
  });
});

test("en escritorio no hay desplazamiento lateral y un presupuesto largo no encoge la página", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const arbol = await abrir(page, presupuestoGrandeFixture);
  await arbol.getByRole("button", { name: "Expandir capítulo 1" }).click();
  await arbol.getByRole("button", { name: "Expandir capítulo 2" }).click();
  await arbol.getByRole("button", { name: "Expandir capítulo 2.1" }).click();
  expect(await arbol.evaluate((caja) => caja.scrollWidth - caja.clientWidth)).toBe(0);
  expect(await arbol.evaluate((caja) => caja.scrollHeight - caja.clientHeight)).toBe(0);
  const desglose = page.getByText("Desglose por componente").locator("../..");
  expect(await desglose.evaluate((caja) => caja.scrollHeight - caja.clientHeight)).toBe(0);
});
