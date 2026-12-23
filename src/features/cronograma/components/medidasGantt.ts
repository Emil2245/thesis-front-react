import type { CSSProperties } from "react";

// Ancho mínimo legible de una columna de período; se ensancha para llenar el
// contenedor cuando sobra espacio (ver `useAnchoPeriodo`).
export const PERIOD_MIN_WIDTH = 64;
export const IDENTITY_WIDTHS = {
  item: 64,
  descripcion: 230,
  peso: 80,
} as const;
export const IDENTITY_WIDTH = Object.values(IDENTITY_WIDTHS).reduce(
  (total, width) => total + width,
  0,
);

export function estiloGrilla(periodos: number[], periodWidth: number): CSSProperties {
  return {
    gridTemplateColumns: `repeat(${periodos.length}, ${periodWidth}px)`,
    minWidth: periodos.length * periodWidth,
  };
}

export function limitar(valor: number, minimo: number, maximo: number) {
  return Math.min(Math.max(valor, minimo), maximo);
}
