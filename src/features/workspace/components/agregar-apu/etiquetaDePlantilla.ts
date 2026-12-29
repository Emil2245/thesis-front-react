import type { PlantillaApuResumenResponse } from "@/api/contract";

/** Dos plantillas pueden llamarse igual: la obra de la que salen las distingue. */
export const etiquetaDePlantilla = ({ nombre, origen }: PlantillaApuResumenResponse) =>
  origen ? `${nombre} (${origen.proyecto})` : nombre;
