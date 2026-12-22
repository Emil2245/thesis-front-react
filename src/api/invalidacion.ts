import type { QueryClient } from "@tanstack/react-query";
import { qk } from "./queryKeys";

/** Familias de consultas que muestran costos calculados por el servidor. */
export const FAMILIAS_DE_COSTOS = [["apu"], ["presupuesto"], ["cronograma"]] as const;

/**
 * Marca para recargar todo lo que se deriva del presupuesto (resumen, validación,
 * lista de APU, cronograma, vistas y control previo de exportación). No incluye el
 * propio presupuesto, porque quien llama ya guardó en la caché la respuesta, ni el
 * detalle de cada APU, que no cambia: recargar su especificación técnica borraría el
 * texto que se esté escribiendo en el workspace.
 */
export function invalidarDerivadosDePresupuesto(qc: QueryClient, presupuestoId: string) {
  void qc.invalidateQueries({
    queryKey: qk.presupuesto(presupuestoId),
    predicate: ({ queryKey }) => queryKey.length > 2 && queryKey[2] !== "apu",
  });
  void qc.invalidateQueries({ queryKey: ["cronograma"] });
}
