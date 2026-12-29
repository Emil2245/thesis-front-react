import { expect, test, type Locator, type Page } from "@playwright/test";
import { tokenFixture } from "../src/test/fixtures/auth";
import {
  CRONOGRAMA_ID,
  cronogramaFixture,
  preflightExportableFixture,
} from "../src/test/fixtures/cronograma";
import {
  cronogramaVistasGrandeFixture,
  descripcionGrande,
  idActividadGrande,
  idRubroGrande,
  presupuestoGrandeFixture,
  TOTAL_RUBROS,
} from "../src/test/fixtures/grandes";
import { PRESUPUESTO_V2, versionesFixture } from "../src/test/fixtures/presupuesto";
import {
  PROYECTO_1,
  parametrosFixture,
  proyectoDetalleFixture,
  proyectosFixture,
} from "../src/test/fixtures/proyectos";

/**
 * Pantallas con cientos de rubros (`fixtures/grandes.ts`). Vigila lo que las
 * hacía lentas —el número de elementos de la página— y que pintar solo las
 * filas cercanas no cambia lo que se guarda.
 */
const API = "**/api/v1";
const MAXIMO_ELEMENTOS = 3000;

type Guardado = { id: string; cuerpo: unknown };

const json = (cuerpo: unknown) => ({
  status: 200,
  contentType: "application/json",
  body: JSON.stringify(cuerpo),
});

/** Sirve los datos y anota lo que la página pide y guarda. */
async function preparar(page: Page) {
  const guardados: Guardado[] = [];
  const lecturas = { vistas: 0 };
  const rutas: [string, unknown][] = [
    [`auth/refresh`, tokenFixture],
    [
      `proyectos*`,
      { content: proyectosFixture, totalElements: 3, totalPages: 1, number: 0, size: 25 },
    ],
    [`proyectos/${PROYECTO_1}`, proyectoDetalleFixture],
    [`proyectos/${PROYECTO_1}/parametros`, parametrosFixture],
    [`proyectos/${PROYECTO_1}/presupuestos*`, versionesFixture],
    [`presupuestos/${PRESUPUESTO_V2}`, presupuestoGrandeFixture],
    [`presupuestos/${PRESUPUESTO_V2}/cronograma`, cronogramaVistasGrandeFixture.gantt.cronograma],
    [`documentos/cronograma/${PRESUPUESTO_V2}/preflight*`, preflightExportableFixture],
    [`config/display`, { precisionDinero: 2, precisionPorcentaje: 4 }],
  ];
  await page.route(`${API}/**`, (route) => route.fulfill(json({})));
  for (const [ruta, cuerpo] of rutas) {
    await page.route(`${API}/${ruta}`, (route) => route.fulfill(json(cuerpo)));
  }
  await page.route(`${API}/cronogramas/${CRONOGRAMA_ID}/vistas`, (route) => {
    lecturas.vistas += 1;
    return route.fulfill(json(cronogramaVistasGrandeFixture));
  });
  const anotar = (respuesta: unknown) => async (route: import("@playwright/test").Route) => {
    const peticion = route.request();
    guardados.push({
      id: new URL(peticion.url()).pathname.split("/").at(-1)!,
      cuerpo: peticion.postDataJSON(),
    });
    await route.fulfill(json(respuesta));
  };
  await page.route(`${API}/cronogramas/${CRONOGRAMA_ID}/actividades/*`, anotar(cronogramaFixture));
  await page.route(
    `${API}/presupuestos/${PRESUPUESTO_V2}/capitulos/*/rubros/*`,
    anotar(presupuestoGrandeFixture),
  );
  await page.addInitScript(() => localStorage.setItem("apu.refresh", "rt-test"));
  return { guardados, lecturas };
}

const elementos = (page: Page) => page.evaluate(() => document.querySelectorAll("*").length);
const contenedorDe = (tabla: Locator) => tabla.locator("..");
const irAlFinal = (contenedor: Locator) =>
  contenedor.evaluate(async (caja) => {
    // Las alturas se corrigen al medir las filas: se baja hasta que deja de crecer.
    let anterior = -1;
    while (caja.scrollTop !== anterior) {
      anterior = caja.scrollTop;
      caja.scrollTop = caja.scrollHeight;
      await new Promise((listo) => setTimeout(listo, 100));
    }
  });
const irAlInicio = (contenedor: Locator) =>
  contenedor.evaluate((caja) => {
    caja.scrollTop = 0;
  });

async function abrirCronograma(page: Page) {
  await page.goto(`/proyectos/${PROYECTO_1}/cronograma?v=${PRESUPUESTO_V2}`);
  await expect(page.getByRole("heading", { name: "Gantt jerárquico" })).toBeVisible();
  const tabla = page.getByRole("table", { name: /Gantt jerárquico/ });
  await expect(tabla.getByText("Rubro número 1", { exact: true })).toBeVisible();
  return tabla;
}

test("el cronograma pinta pocos elementos y deja llegar al último rubro", async ({ page }) => {
  await preparar(page);
  const tabla = await abrirCronograma(page);
  expect(await elementos(page)).toBeLessThan(MAXIMO_ELEMENTOS);

  await irAlFinal(contenedorDe(tabla));
  await expect(tabla.getByText(descripcionGrande(TOTAL_RUBROS), { exact: true })).toBeVisible();
  expect(await elementos(page)).toBeLessThan(MAXIMO_ELEMENTOS);

  await page.getByRole("tab", { name: "Cronograma valorizado" }).click();
  const matriz = page.getByRole("table", { name: /Matriz del cronograma/ });
  await expect(matriz.getByText("Rubro número 1", { exact: false }).first()).toBeVisible();
  expect(await elementos(page)).toBeLessThan(MAXIMO_ELEMENTOS);
  await irAlFinal(contenedorDe(matriz));
  await expect(matriz.getByRole("row", { name: /Monto acumulado.*\$20,000\.00/ })).toBeVisible();
});

test("el buscador lleva a un rubro lejano y lo deja listo para editar", async ({ page }) => {
  const { guardados } = await preparar(page);
  await abrirCronograma(page);
  const campo = page.getByRole("searchbox", { name: "Buscar en el Gantt" });
  await campo.fill("hormigon armado 7");
  await campo.press("Enter");

  const fila = page.locator(`#gantt-actividad-${idActividadGrande(700)}`);
  await expect(fila).toBeFocused();
  await expect(fila.getByText(descripcionGrande(700), { exact: true })).toBeInViewport({
    ratio: 1,
  });
  await expect(page.getByText("1 de 1")).toBeVisible();

  // Rubro 700: barra en M2–M3. El tabulador sigue por la fila encontrada.
  await page.keyboard.press("Tab");
  await expect(fila.getByRole("button", { name: /^Agregar M1/ })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect
    .poll(() => guardados)
    .toEqual([
      {
        id: idActividadGrande(700),
        cuerpo: { operacion: "DISTRIBUIR_UNIFORME", periodos: [1, 2, 3] },
      },
    ]);
});

test("los gestos del Gantt guardan lo mismo, con una lectura de las vistas cada uno", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "Gestos de ratón y de teclado");
  const { guardados, lecturas } = await preparar(page);
  const tabla = await abrirCronograma(page);
  const contenedor = contenedorDe(tabla);
  const esperado: Guardado[] = [];
  let leidas = lecturas.vistas;

  /** Cada gesto usa un rubro distinto, porque el servidor simulado no guarda los cambios. */
  const gesto = async (
    n: number,
    periodos: number[] | null,
    hacer: (barra: Locator) => Promise<void>,
  ) => {
    await hacer(tabla.locator(`[data-testid^="segmento-${idActividadGrande(n)}-"]`));
    esperado.push({
      id: idActividadGrande(n),
      cuerpo: periodos
        ? { operacion: "DISTRIBUIR_UNIFORME", periodos }
        : { operacion: "REEMPLAZAR_AVANCES", avancePorPeriodo: {} },
    });
    leidas += 1;
    await expect.poll(() => guardados).toEqual(esperado);
    await expect.poll(() => lecturas.vistas).toBe(leidas);
  };
  const arrastrar = async (barra: Locator, desde: "centro" | "borde", periodos: number) => {
    const caja = (await barra.boundingBox())!;
    const ancho = (caja.width + 6) / 2; // la barra ocupa dos períodos menos el margen
    const x = desde === "centro" ? caja.x + caja.width / 2 : caja.x + caja.width - 1;
    const y = caja.y + caja.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + ancho * periodos, y, { steps: 10 });
  };

  // Barras de M1–M2 en los rubros múltiplos de tres.
  await gesto(3, [2, 3], async (barra) => {
    await arrastrar(barra, "centro", 1);
    await page.mouse.up();
  });
  await gesto(6, [1, 2, 3], async (barra) => {
    await arrastrar(barra, "borde", 1);
    await page.mouse.up();
  });
  await gesto(9, [2, 3], async (barra) => {
    await barra.focus();
    await page.keyboard.press("ArrowRight");
  });
  await gesto(12, [1, 2, 4], async () => {
    await tabla.getByRole("button", { name: "Agregar M4 a Rubro número 12", exact: true }).click();
  });
  await gesto(15, null, async (barra) => {
    await barra.click({ button: "right" });
    await page.getByRole("menuitem", { name: "Eliminar barra" }).click();
  });
  // Mientras se arrastra, la lista se aleja con la rueda; al soltar se guarda igual.
  await irAlInicio(contenedor);
  await gesto(3, [3, 4], async (barra) => {
    await arrastrar(barra, "centro", 2);
    await page.mouse.wheel(0, 12_000);
    await expect(tabla.getByText("Rubro número 8", { exact: true })).toHaveCount(0);
    await page.mouse.up();
  });
  await expect.poll(() => lecturas.vistas).toBe(leidas);
});

test("el espacio de trabajo pinta pocos elementos y no pierde lo que se está escribiendo", async ({
  page,
}) => {
  const { guardados } = await preparar(page);
  await page.goto(`/proyectos/${PROYECTO_1}/workspace?v=${PRESUPUESTO_V2}`);
  const tabla = page.getByRole("table", { name: "Árbol compacto del presupuesto" });
  const cantidad = tabla.getByRole("textbox", { name: "Cantidad de Rubro número 3", exact: true });
  // La primera visita compila la página: con la máquina cargada pasa de 5 s.
  await expect(cantidad).toBeVisible({ timeout: 20_000 });
  expect(await elementos(page)).toBeLessThan(MAXIMO_ELEMENTOS);

  await cantidad.fill("12.5");
  await irAlFinal(contenedorDe(tabla));
  await expect(tabla.getByText(descripcionGrande(TOTAL_RUBROS), { exact: true })).toBeVisible();
  await expect(tabla.getByText("Rubro número 8", { exact: true })).toHaveCount(0);
  expect(guardados).toEqual([]);

  await irAlInicio(contenedorDe(tabla));
  await expect(cantidad).toHaveValue("12.5");
  await cantidad.blur();
  await expect
    .poll(() => guardados)
    .toEqual([{ id: idRubroGrande(3), cuerpo: { cantidad: "12.5" } }]);
});

for (const [pantalla, viewport] of [
  ["escritorio", { width: 1280, height: 720 }],
  ["móvil", { width: 390, height: 800 }],
] as const) {
  test(`con un nombre largo y códigos hondos nada se monta encima (${pantalla})`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await preparar(page);
    const nombreProyecto =
      "CONSTRUCCIÓN DEL CENTRO DE SALUD TIPO B CON OBRAS EXTERIORES Y CERRAMIENTO PERIMETRAL";
    await page.route(`${API}/proyectos/${PROYECTO_1}`, (route) =>
      route.fulfill(json({ ...proyectoDetalleFixture, nombreProyecto })),
    );
    await abrirCronograma(page);
    const cajaDe = async (elemento: Locator) => (await elemento.boundingBox())!;

    const proyecto = await cajaDe(page.getByRole("button", { name: "Seleccionar proyecto" }));
    const pagina = await cajaDe(
      page.getByRole("navigation", { name: "breadcrumb" }).getByText("Cronograma"),
    );
    const version = await cajaDe(page.getByRole("combobox", { name: "Seleccionar versión" }));
    expect(proyecto.x + proyecto.width).toBeLessThanOrEqual(pagina.x);
    if (version.y < pagina.y + pagina.height) {
      expect(pagina.x + pagina.width).toBeLessThanOrEqual(version.x);
    }

    await page.getByRole("tab", { name: "Cronograma valorizado" }).click();
    const matriz = page.getByRole("table", { name: /Matriz del cronograma/ });
    await contenedorDe(matriz).evaluate((caja) => {
      caja.scrollLeft = 160;
    });
    const item = await cajaDe(matriz.getByRole("columnheader", { name: "Ítem" }));
    const siguiente = matriz.getByRole("columnheader", {
      name: pantalla === "móvil" ? "Unidad" : "Descripción",
    });
    expect((await cajaDe(siguiente)).x).toBeGreaterThanOrEqual(item.x + item.width - 1);

    if (pantalla === "móvil")
      await page.getByRole("button", { name: "Mostrar u ocultar el menú" }).first().click();
    const menu = page.getByTitle(nombreProyecto).and(page.locator("[data-sidebar=group-label]"));
    const nombre = await cajaDe(menu.locator("span"));
    const resumen = await cajaDe(page.getByRole("link", { name: "Resumen", exact: true }));
    expect(nombre.y + nombre.height).toBeLessThanOrEqual(resumen.y);
  });
}
