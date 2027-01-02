import type { ReglaRedondeo } from "@/api/contract";
import { ESCALA_DINERO } from "./decimal";

export type PasoRedondeo = Exclude<keyof ReglaRedondeo, "empates">;

/** Los siete pasos en el orden del cálculo, con el nombre que ve el usuario. */
export const PASOS_REDONDEO: readonly { paso: PasoRedondeo; etiqueta: string }[] = [
  { paso: "costoHora", etiqueta: "Costo hora" },
  { paso: "costoFila", etiqueta: "Costo de cada fila y herramienta menor" },
  { paso: "subtotales", etiqueta: "Subtotales" },
  { paso: "costoDirecto", etiqueta: "Costo directo" },
  { paso: "costoIndirecto", etiqueta: "Costos indirectos" },
  { paso: "precioUnitario", etiqueta: "Precio unitario" },
  { paso: "renglon", etiqueta: "Total de cada rubro" },
];

export const mismosPasos = (a: ReglaRedondeo, b: ReglaRedondeo): boolean =>
  PASOS_REDONDEO.every(({ paso }) => a[paso] === b[paso]);

export const mismaRegla = (a: ReglaRedondeo, b: ReglaRedondeo): boolean =>
  mismosPasos(a, b) && a.empates === b.empates;

/**
 * ¿Todos los importes calculados quedan con 2 decimales, como pide el modelo del SERCOP de 2026?
 * Subtotales y costo directo suman filas que ya van a 2: sin redondear quedan igual, pero con 3 o
 * más los documentos los imprimen con ceros (10.120). El costo total suma el directo y el indirecto.
 */
export const cumpleModelo2026 = (regla: ReglaRedondeo): boolean =>
  [
    regla.costoHora,
    regla.costoFila,
    regla.costoIndirecto,
    regla.precioUnitario,
    regla.renglon,
    regla.subtotales ?? 2,
    regla.costoDirecto ?? 2,
  ].every((decimales) => decimales === 2);

/** El costo total es la suma del directo y el indirecto, sin redondeo propio: se muestra entero. */
export const COSTO_TOTAL = { min: 2, max: ESCALA_DINERO };

/**
 * Decimales con que se muestra el resultado de un paso, para que las cifras en
 * pantalla sumen lo mismo que el cálculo. Un paso sin redondear enseña todos
 * los suyos. El costo hora y el total del rubro sin redondear se muestran con
 * los decimales de siempre (`undefined`). Mientras la regla carga no se recorta nada.
 */
export function decimalesDe(
  regla: ReglaRedondeo | undefined,
  paso: PasoRedondeo,
): { min: number; max: number } | undefined {
  const decimales = regla?.[paso];
  if (decimales != null) return { min: decimales, max: decimales };
  if (paso === "costoHora" || paso === "renglon") return undefined;
  return COSTO_TOTAL;
}
