import { expect, test, type Locator, type Page } from "@playwright/test";
import type { ApuDetalleResponse, ApuResponse } from "../src/api/contract";
import { APU_1, apuDetalleFixture } from "../src/test/fixtures/apu";
import { tokenFixture } from "../src/test/fixtures/auth";
import {
  PRESUPUESTO_V2,
  RUBRO_1_1_1,
  presupuestoFixture,
  versionesFixture,
} from "../src/test/fixtures/presupuesto";
import {
  PROYECTO_1,
  parametrosCiFixture,
  parametrosFixture,
  proyectoDetalleFixture,
  proyectosFixture,
} from "../src/test/fixtures/proyectos";

/**
 * Editar un APU solo con el teclado, en su página y en el diálogo del workspace. El foco se
 * comprueba en un navegador real: JSDOM no lo mueve como él al quitar un campo.
 */
const API = "**/api/v1";
const DEMORA = 400;

/** Guarda los cambios como el servidor, tras una espera, y anota cada uno. */
async function servir(page: Page) {
  const apu: ApuResponse = structuredClone(apuDetalleFixture);
  const guardados: unknown[] = [];
  const respuestas: Record<string, unknown> = {
    "/auth/refresh": tokenFixture,
    "/proyectos": { items: proyectosFixture, total: 3, page: 0, size: 25, totalPaginas: 1 },
    [`/proyectos/${PROYECTO_1}`]: proyectoDetalleFixture,
    [`/proyectos/${PROYECTO_1}/parametros`]: parametrosFixture,
    [`/proyectos/${PROYECTO_1}/ci`]: parametrosCiFixture,
    [`/proyectos/${PROYECTO_1}/presupuestos`]: versionesFixture,
    [`/presupuestos/${PRESUPUESTO_V2}`]: presupuestoFixture,
    [`/apus/${APU_1}/especificacion-tecnica`]: { apuId: APU_1, contenido: "" },
  };
  await page.route(`${API}/**`, async (route) => {
    const camino = new URL(route.request().url()).pathname.replace("/api/v1", "");
    if (route.request().method() !== "PATCH") {
      return route.fulfill({
        json: camino === `/apus/${APU_1}` ? apu : (respuestas[camino] ?? {}),
      });
    }
    const cambio = route.request().postDataJSON() as Record<string, string>;
    guardados.push(cambio);
    await new Promise((listo) => setTimeout(listo, DEMORA));
    const fila = apu.secciones
      .flatMap((s) => s.detalles)
      .find((d) => camino.endsWith(d.id)) as ApuDetalleResponse;
    if (cambio.cantidad) fila.cantidad = Number(cambio.cantidad);
    if (cambio.rendimiento) fila.rendimiento = Number(cambio.rendimiento);
    if (cambio.precioOverride) {
      Object.assign(fila, { precioEfectivo: Number(cambio.precioOverride), precioHeredado: false });
    }
    apu.precioUnitario += 1;
    return route.fulfill({ json: apu });
  });
  await page.addInitScript(() => localStorage.setItem("apu.refresh", "rt-test"));
  return guardados;
}

const PANTALLAS: [string, (page: Page) => Promise<Locator>][] = [
  [
    "la página del APU",
    async (page) => {
      await page.goto(`/proyectos/${PROYECTO_1}/apus/${APU_1}?v=${PRESUPUESTO_V2}`);
      return page.locator("main main");
    },
  ],
  [
    "el diálogo del workspace",
    async (page) => {
      await page.goto(
        `/proyectos/${PROYECTO_1}/workspace?v=${PRESUPUESTO_V2}&rubro=${RUBRO_1_1_1}`,
      );
      await page.getByRole("button", { name: "Editar APU completo" }).click({ timeout: 20_000 });
      return page.getByRole("dialog", { name: "Editar APU" });
    },
  ],
];

for (const [nombre, abrir] of PANTALLAS) {
  test(`Tab guarda la celda y abre la siguiente en ${nombre}`, async ({ page, isMobile }) => {
    test.skip(isMobile, "Teclado de escritorio");
    const guardados = await servir(page);
    const editor = await abrir(page);
    const equipo = editor.getByRole("row", { name: /Retroexcavadora/ });
    const albanil = editor.getByRole("row", { name: /Albañil/ });
    const peon = editor.getByRole("row", { name: /Peón/ });
    const campo = editor.locator("input:focus");
    const celda = (fila: Locator, columna: number) => fila.getByRole("cell").nth(columna);

    // Se escribe sin esperar a las respuestas: lo tecleado sustituye al valor de cada celda.
    await equipo.getByRole("button", { name: "Editar valor 1", exact: true }).click();
    await campo.fill("3");
    await page.keyboard.press("Tab");
    await page.keyboard.type("50.25");
    await page.keyboard.press("Tab");
    await page.keyboard.type("0.5");
    await page.keyboard.press("Tab");
    // La cantidad del Albañil, en otra sección; se deja a medio escribir mientras se guarda.
    await page.keyboard.type("7");
    await expect(celda(albanil, 2).locator("input")).toBeFocused();
    await expect
      .poll(() => guardados)
      .toEqual([{ cantidad: "3" }, { precioOverride: "50.25" }, { rendimiento: "0.5" }]);
    await page.waitForTimeout(DEMORA + 300); // el último guardado y la relectura posterior
    await expect(celda(albanil, 2).locator("input")).toBeFocused();
    await expect(campo).toHaveValue("7");
    for (const valor of ["3", "50.25", "0.5"]) {
      await expect(
        equipo.getByRole("button", { name: `Editar valor ${valor}`, exact: true }),
      ).toBeVisible();
    }

    // Atrás, y otra vez adelante a la celda que aún se guarda.
    await page.keyboard.press("Shift+Tab");
    await expect(celda(equipo, 5).locator("input")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(celda(albanil, 2).locator("input")).toBeFocused();
    await expect(campo).toHaveValue("7");
    expect(guardados).toHaveLength(4);

    // Escape deja la celda como estaba y no cierra nada.
    await page.keyboard.type("9");
    await page.keyboard.press("Escape");
    const cantidadAlbanil = celda(albanil, 2).getByRole("button");
    await expect(cantidadAlbanil).toHaveAccessibleName("Editar valor 7");
    await expect(cantidadAlbanil).toBeFocused();
    await expect(editor).toBeVisible();
    expect(guardados).toHaveLength(4);

    // Enter guarda y el foco se queda en la celda: con Enter se vuelve a abrir.
    await page.keyboard.press("Enter");
    await page.keyboard.type("8");
    await page.keyboard.press("Enter");
    await expect(cantidadAlbanil).toHaveAccessibleName("Editar valor 8");
    await expect(cantidadAlbanil).toBeFocused();
    await expect.poll(() => guardados).toHaveLength(5);

    // Pero no vuelve si, mientras se guarda, se pasa a otra celda.
    await page.keyboard.press("Enter");
    await page.keyboard.type("9");
    await page.keyboard.press("Enter");
    await celda(peon, 2).getByRole("button").click();
    await expect(cantidadAlbanil).toHaveAccessibleName("Editar valor 9");
    await expect.poll(() => guardados).toHaveLength(6);
    await page.waitForTimeout(DEMORA + 300);
    await expect(celda(peon, 2).locator("input")).toBeFocused();

    // De la última celda se sale al control siguiente, no al diálogo.
    await celda(peon, 5).getByRole("button").click();
    await page.keyboard.press("Tab");
    await expect(editor.getByRole("button", { name: "Acciones de Peón" })).toBeFocused();
    expect(guardados).toHaveLength(6);
  });

  test(`lo que se escribe mientras se guarda no se pierde en ${nombre}`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "Teclado de escritorio");
    const guardados = await servir(page);
    const editor = await abrir(page);
    const equipo = editor.getByRole("row", { name: /Retroexcavadora/ });
    const cantidad = equipo.getByRole("cell").nth(2);

    // Se corrige la misma celda a la vez que se guarda, y se sigue tecleando cuando ya terminó.
    await cantidad.getByRole("button").click();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.type("3");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.type("12345", { delay: DEMORA / 3 });
    await expect(cantidad.locator("input")).toBeFocused();
    await expect(cantidad.locator("input")).toHaveValue("12345");
    await page.keyboard.press("Tab");
    await expect.poll(() => guardados).toEqual([{ cantidad: "3" }, { cantidad: "12345" }]);

    // Volver al valor que había mientras se guarda otro también es un cambio.
    await page.waitForTimeout(DEMORA * 2);
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.type("8");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.type("12345");
    await page.keyboard.press("Enter");
    await expect.poll(() => guardados.slice(2)).toEqual([{ cantidad: "8" }, { cantidad: "12345" }]);
    await page.waitForTimeout(DEMORA * 2);
    await expect(cantidad.getByRole("button")).toHaveAccessibleName("Editar valor 12345");
    await expect(cantidad.getByRole("button")).toBeFocused();
  });

  test(`Enter no vuelve a abrir la celda en ${nombre}`, async ({ page, isMobile }) => {
    test.skip(isMobile, "Teclado de escritorio");
    const guardados = await servir(page);
    const editor = await abrir(page);
    const equipo = editor.getByRole("row", { name: /Retroexcavadora/ });
    const cantidad = equipo.getByRole("cell").nth(2);

    await cantidad.getByRole("button").click();
    // Sin cambios, y con un valor que no se admite.
    for (const [escribir, valor] of [
      ["", "1"],
      ["0", "0"],
    ]) {
      await expect(cantidad.locator("input")).toBeFocused();
      if (escribir) await page.keyboard.type(escribir);
      await page.keyboard.press("Enter");
      await page.waitForTimeout(100);
      await expect(cantidad.getByRole("button")).toBeFocused();
      await expect(cantidad.getByRole("button")).toHaveAccessibleName(`Editar valor ${valor}`);
      await page.keyboard.press("Enter");
    }
    expect(guardados).toEqual([]);
  });
}
