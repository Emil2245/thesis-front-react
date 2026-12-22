import { expect, test, type Locator } from "@playwright/test";
import { comprobarDescarga } from "./archivos";
import { enlaceDeVerificacion } from "./mailpit";

const INSUMOS = [
  {
    codigo: "MAT-E2E",
    descripcion: "Cemento E2E",
    tipo: "Material",
    unidad: "kg",
    etiquetaPrecio: "Precio unitario",
    precio: "8.50",
    seccion: "Materiales",
    cantidad: "7",
    rendimiento: null,
  },
  {
    codigo: "MO-E2E",
    descripcion: "Peón E2E",
    tipo: "Mano de obra",
    unidad: "h",
    etiquetaPrecio: "Jornal/hr",
    precio: "4.20",
    seccion: "Mano de obra",
    cantidad: "2",
    rendimiento: "0.5",
  },
  {
    codigo: "EQ-E2E",
    descripcion: "Concretera E2E",
    tipo: "Equipo",
    unidad: "h",
    etiquetaPrecio: "Tarifa/hr",
    precio: "6.00",
    seccion: "Equipo",
    cantidad: "1",
    rendimiento: "0.5",
  },
] as const;

const APU = { descripcion: "Hormigón simple E2E", unidad: "m3" };

test("recorrido completo contra k3d", async ({ page }) => {
  const marca = Date.now();
  const email = `e2e-k3d-${marca}@example.test`;
  const clave = "Clave-Segura-123";

  await test.step("registro", async () => {
    await page.goto("/registro");
    await page.getByLabel("Nombre").fill(`Usuario E2E ${marca}`);
    await page.getByLabel("Correo electrónico").fill(email);
    await page.getByLabel("Contraseña", { exact: true }).fill(clave);
    await page.getByLabel("Confirmar contraseña").fill(clave);
    await page.getByRole("checkbox", { name: /acepto la/ }).check();
    await page.getByRole("button", { name: "Crear cuenta" }).click();
    await expect(page.getByText(/Te hemos enviado un enlace de verificación/)).toBeVisible();
  });

  await test.step("verificar correo", async () => {
    const enlace = await enlaceDeVerificacion(email);
    // El enlace del correo debe llevar a esta misma aplicación.
    expect(new URL(enlace).origin).toBe(new URL(page.url()).origin);
    await page.goto(enlace);
    await expect(page.getByText("¡Correo verificado exitosamente!")).toBeVisible();
    await page.getByRole("link", { name: "Ir a iniciar sesión" }).click();
  });

  await test.step("iniciar sesión", async () => {
    await page.getByLabel("Correo electrónico").fill(email);
    await page.getByLabel("Contraseña").fill(clave);
    await page.getByRole("button", { name: /ingresar/i }).click();
    // Cuenta nueva: la lista sale vacía y ofrece «Crear proyecto».
    await expect(page.getByRole("heading", { name: "No hay proyectos" })).toBeVisible();
  });

  await test.step("crear proyecto", async () => {
    await page.getByRole("button", { name: "Crear proyecto" }).click();
    const dialogo = page.getByRole("dialog");
    await dialogo.getByLabel("Nombre", { exact: true }).fill(`Proyecto E2E ${marca}`);
    await dialogo.getByLabel("Código").fill(`E2E-${marca}`);
    await dialogo.getByLabel("Año").fill("2026");
    await dialogo.getByLabel("Plazo de ejecución").fill("3");
    await dialogo.getByLabel("Dirección institucional", { exact: true }).fill("Dirección E2E");
    await dialogo.getByRole("button", { name: "Siguiente" }).click();
    await dialogo.getByRole("button", { name: "Crear proyecto" }).click();
    await expect(page.getByRole("heading", { name: `Proyecto E2E ${marca}` })).toBeVisible();
  });

  await test.step("fijar el CI del proyecto", async () => {
    await page.getByRole("link", { name: "Parámetros", exact: true }).click();
    await page.getByLabel(/% CI del proyecto/).fill("20");
    await page.getByRole("button", { name: "Guardar CI" }).click();
    await expect(page.getByText("CI del proyecto actualizado")).toBeVisible();
  });

  await test.step("crear insumos del proyecto", async () => {
    // La base del proyecto nace vacía: los insumos se crean por la interfaz.
    await page.getByRole("link", { name: "Insumos" }).last().click();
    await expect(page.getByRole("heading", { name: "Insumos del proyecto" })).toBeVisible();
    for (const ins of INSUMOS) {
      await page.getByRole("button", { name: "Nuevo", exact: true }).click();
      const dialogo = page.getByRole("dialog", { name: "Nuevo insumo" });
      await dialogo.getByLabel("Código").fill(ins.codigo);
      await dialogo.getByLabel("Descripción").fill(ins.descripcion);
      if (ins.tipo !== "Material") {
        await dialogo.getByRole("combobox").click();
        await page.getByRole("option", { name: ins.tipo }).click();
      } else {
        await dialogo.getByRole("button", { name: ins.unidad, exact: true }).click();
      }
      await dialogo.getByLabel(ins.etiquetaPrecio).fill(ins.precio);
      await dialogo.getByRole("button", { name: "Crear insumo" }).click();
      await expect(dialogo).toBeHidden();
      await expect(page.getByRole("row", { name: new RegExp(ins.descripcion) })).toBeVisible();
    }
  });

  await test.step("crear APU con insumos y rendimientos", async () => {
    await page.getByRole("link", { name: "APUs", exact: true }).click();
    await expect(page.getByRole("heading", { name: "APUs", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Crear APU" }).click();
    const dialogo = page.getByRole("dialog", { name: "Nuevo APU" });
    // Un proyecto nuevo genera el código del rubro: el campo queda bloqueado.
    await expect(dialogo.getByLabel("Código")).toBeDisabled();
    await dialogo.getByLabel("Descripción").fill(APU.descripcion);
    await dialogo.getByLabel("Unidad").fill(APU.unidad);
    await dialogo.getByRole("button", { name: "Crear APU" }).click();
    await expect(page).toHaveURL(/\/apus\/[0-9a-f-]{36}$/);
    await expect(page.getByRole("button", { name: /^Agregar insumo a / }).first()).toBeVisible();
    for (const ins of INSUMOS) {
      await page.getByRole("button", { name: `Agregar insumo a ${ins.seccion}` }).click();
      const selector = page.getByRole("dialog", { name: "Seleccionar insumo" });
      if (ins === INSUMOS[0]) {
        // «Local» es el filtro por defecto: solo la base del proyecto, nada de la central.
        await expect(selector.getByRole("combobox")).toHaveText("Local");
        await expect(
          selector.getByRole("button", { name: new RegExp(`^${ins.codigo} — `) }),
        ).toBeVisible();
        await expect(selector.getByText("Central", { exact: true })).toHaveCount(0);
      }
      // Se busca por código para elegir la fila exacta.
      await selector.getByPlaceholder("Buscar insumo…").fill(ins.codigo);
      await selector
        .getByRole("button", { name: new RegExp(`^${ins.codigo} — ${ins.descripcion}`) })
        .click();
      await expect(selector).toBeHidden();
      const fila = page
        .getByRole("table", { name: `Detalle de ${ins.seccion}` })
        .getByRole("row", { name: new RegExp(ins.descripcion) });
      await editarCelda(fila, 0, ins.cantidad);
      if (ins.rendimiento) await editarCelda(fila, 1, ins.rendimiento);
    }
    // Totales que calcula Core: equipo 1 × 6.00 × 0.5 = 3.00; mano de obra
    // 2 × 4.20 × 0.5 = 4.20 más herramienta menor 5 % = 0.21; material
    // 7 × 8.50 = 59.50. CD = 66.91 y, con CI 20 %, CT = 80.292.
    const pie = page.getByRole("main").last();
    await expect(pie.getByText("$66.91")).toBeVisible();
    await expect(pie.getByText("$80.29")).toBeVisible();
  });

  await test.step("presupuesto: capítulo y rubro ligado al APU", async () => {
    await page.getByRole("link", { name: "Presupuesto", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Presupuesto", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Nuevo capítulo" }).click();
    const dialogoCap = page.getByRole("dialog", { name: "Nuevo capítulo" });
    await dialogoCap.getByPlaceholder("Nombre del capítulo").fill("Obras preliminares E2E");
    await dialogoCap.getByRole("button", { name: "Guardar" }).click();
    await expect(dialogoCap).toBeHidden();

    await page.getByRole("button", { name: "Agregar rubro" }).click();
    const dialogoRubro = page.getByRole("dialog", { name: "Agregar rubro al presupuesto" });
    await dialogoRubro.getByRole("button", { name: new RegExp(APU.descripcion) }).click();
    await dialogoRubro.getByLabel(/^Cantidad/).fill("10");
    await dialogoRubro.getByRole("button", { name: "Agregar" }).click();
    await expect(dialogoRubro).toBeHidden();
    await expect(page.getByText("Rubro agregado")).toBeVisible();
    // PU = CT del APU, con 2 decimales (80.29); 10 × 80.29 = 802.90.
    await expect(page.getByText("$802.90").first()).toBeVisible();
    // El desglose por componente se pide aparte (`/resumen`) y debe sumar el
    // total general. La recarga tolera las imágenes web anteriores a 489fc8e,
    // que no refrescaban el desglose al agregar un rubro; con una imagen
    // reconstruida se puede quitar y la prueba pasa igual.
    await page.reload();
    await expect(page.getByText("Total general").locator("..")).toContainText("$802.90");
  });

  await test.step("cronograma", async () => {
    await page.getByRole("link", { name: "Cronograma", exact: true }).click();
    await page.getByRole("button", { name: "Crear cronograma" }).click();
    const dialogo = page.getByRole("dialog", { name: "Crear cronograma" });
    await dialogo.getByRole("combobox", { name: "Unidad de tiempo" }).click();
    await page.getByRole("option", { name: "Mes" }).click();
    await dialogo.getByLabel("Número de períodos").fill("3");
    await dialogo.getByRole("button", { name: "Crear" }).click();
    await expect(dialogo).toBeHidden();
    await expect(page.getByText("3 períodos (mes)")).toBeVisible();
    await expect(page.getByText("Cargando vistas del cronograma…")).toBeHidden();
    // Al crearse, cada actividad se reparte sola entre todos los períodos.
    await expect(
      page.getByRole("button", { name: `Segmento 1–3 de ${APU.descripcion}` }),
    ).toBeVisible();
    await expect(page.getByRole("row", { name: /^Avance acumulado/ })).toContainText("100.00 %");
  });

  await test.step("descargar el cronograma en Excel", async () => {
    await page.getByRole("button", { name: "Descargar cronograma", exact: true }).click();
    const descarga = page.waitForEvent("download");
    await page.getByRole("button", { name: "Excel (.xlsx)" }).click();
    const bytes = await comprobarDescarga(await descarga, "xlsx");
    console.log(`cronograma .xlsx: ${bytes} bytes`);
  });

  await test.step("descargar el presupuesto en PDF", async () => {
    await page.getByRole("link", { name: "Documentos", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Exportar" })).toBeVisible();
    await page.getByRole("combobox", { name: "Formato de presupuesto" }).click();
    await page.getByRole("option", { name: "PDF (.pdf)" }).click();
    const boton = page.getByRole("button", { name: "Descargar presupuesto" });
    await expect(boton).toBeEnabled();
    const descarga = page.waitForEvent("download");
    await boton.click();
    const bytes = await comprobarDescarga(await descarga, "pdf");
    console.log(`presupuesto .pdf: ${bytes} bytes`);
  });
});

/** Edita la celda `n` (0 = cantidad, 1 = rendimiento) de una fila del APU. */
async function editarCelda(fila: Locator, n: number, valor: string) {
  const celdas = fila.getByRole("button", { name: /^Editar valor/ });
  // Cada fila tiene dos celdas editables: cantidad y rendimiento (o precio).
  await expect(celdas).toHaveCount(2);
  await celdas.nth(n).click();
  const campo = fila.getByRole("textbox");
  await campo.fill(valor);
  await campo.press("Enter");
  // Mientras se guarda, la celda deja de ser botón: se espera a que vuelvan todas.
  await expect(campo).toBeHidden();
  await expect(celdas).toHaveCount(2);
  await expect(celdas.nth(n)).toHaveAccessibleName(`Editar valor ${valor}`);
}
