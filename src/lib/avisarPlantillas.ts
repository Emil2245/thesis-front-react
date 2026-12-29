import { toast } from "sonner";
import { create } from "zustand";
import { agruparAvisos, resumirAvisos } from "@/lib/avisosPlantilla";
import type { DetalleAvisos } from "@/lib/avisosPlantilla";

/** Lo que muestra `DialogoAvisosPlantilla`, que está en el armazón: el diálogo que agregó ya se cerró. */
export const useAvisosPlantilla = create<{ detalle: DetalleAvisos | null; abierto: boolean }>(
  () => ({ detalle: null, abierto: false }),
);

const ID = "avisos-plantilla";

/**
 * Confirma que se usaron las plantillas. Si hay algo que decir de sus insumos lo resume en una línea, abajo para no
 * tapar los botones de la página, y el detalle se abre aparte. Se cierra solo.
 */
export function avisarPlantillas(titulo: string, resultados: Parameters<typeof agruparAvisos>[0]) {
  const detalle = agruparAvisos(resultados);
  const resumen = resumirAvisos(detalle);
  if (!resumen) {
    toast.success(titulo);
    return;
  }
  useAvisosPlantilla.setState({ detalle, abierto: false });
  const faltanPrecios = detalle.sinPrecio.length > 0;
  toast[faltanPrecios ? "warning" : "success"](titulo, {
    id: ID,
    description: resumen,
    position: "bottom-right",
    closeButton: true,
    duration: faltanPrecios ? 20_000 : 8_000,
    action: {
      label: "Ver detalle",
      onClick: () => useAvisosPlantilla.setState({ abierto: true }),
    },
  });
}

export function cerrarAvisosPlantilla() {
  toast.dismiss(ID);
  useAvisosPlantilla.setState({ abierto: false });
}
