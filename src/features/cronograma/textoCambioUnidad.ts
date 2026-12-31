import type { UnidadTiempo } from "@/api/contract";

const PRIMERO: Record<UnidadTiempo, string> = { MES: "el mes 1", SEMANA: "la semana 1" };

/** Al cambiar la unidad el servidor no convierte los avances: los deja en el mismo número de período. */
export const textoCambioUnidad = (actual: UnidadTiempo, nueva: UnidadTiempo) =>
  `Los avances conservan su número: ${PRIMERO[actual]} pasa a ser ${PRIMERO[nueva]}. Revisa después el reparto.`;
