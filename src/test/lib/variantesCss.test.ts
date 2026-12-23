import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { compile } from "tailwindcss";
import { expect, it } from "vitest";

const require = createRequire(import.meta.url);

async function loadStylesheet(id: string, base: string) {
  // Las animaciones y la fuente no definen variantes de estado.
  if (id === "tw-animate-css" || id.startsWith("@fontsource"))
    return { path: id, base, content: "" };
  const ruta = require.resolve(id === "tailwindcss" ? "tailwindcss/index.css" : id);
  return { path: ruta, base: path.dirname(ruta), content: await readFile(ruta, "utf8") };
}

/**
 * Radix marca el estado con `data-state="checked"` y Tailwind, sin las variantes de shadcn, traduce
 * `data-checked:` a `[data-checked]`, que nunca existe. La clase se genera igual y no pinta nada: un
 * interruptor activo se veía como uno inactivo. jsdom no carga el CSS, así que se compila aquí.
 */
it.each([
  ["data-checked", 'data-state="checked"'],
  ["data-unchecked", 'data-state="unchecked"'],
  ["data-open", 'data-state="open"'],
  ["data-closed", 'data-state="closed"'],
  ["data-active", 'data-state="active"'],
  ["data-horizontal", 'data-orientation="horizontal"'],
  ["data-vertical", 'data-orientation="vertical"'],
])("la variante %s reconoce el atributo que emite Radix", async (variante, atributo) => {
  const hoja = path.resolve("src/index.css");
  const css = await compile(await readFile(hoja, "utf8"), {
    base: path.dirname(hoja),
    loadStylesheet,
  });

  expect(css.build([`${variante}:bg-primary`])).toContain(`[${atributo}]`);
});
