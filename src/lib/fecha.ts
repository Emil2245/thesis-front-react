import { addMonths, addWeeks, format, parseISO } from "date-fns";
import type { UnidadTiempo } from "@/api/contract";
import { es } from "date-fns/locale";

/**
 * Formatea una fecha calendario `YYYY-MM-DD` (p. ej. `LocalDate` del back) como
 * «1 de marzo de 2026». `new Date("YYYY-MM-DD")` la interpreta como medianoche UTC
 * y en UTC−5 muestra el día anterior; `parseISO` la interpreta como fecha local.
 */
export function formatearFechaLarga(iso: string): string {
  return format(parseISO(iso), "d 'de' MMMM 'de' yyyy", { locale: es });
}

/** Mes y año de un instante o una fecha ISO: «mayo de 2025». */
export function formatearMes(iso: string): string {
  return format(parseISO(iso), "MMMM 'de' yyyy", { locale: es });
}

/** Suma un plazo a una fecha `YYYY-MM-DD` y devuelve otra en el mismo formato. */
export function sumarPlazo(iso: string, plazo: number, unidad: UnidadTiempo): string {
  const sumar = unidad === "SEMANA" ? addWeeks : addMonths;
  return format(sumar(parseISO(iso), plazo), "yyyy-MM-dd");
}
