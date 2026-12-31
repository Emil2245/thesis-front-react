import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { CopiaProyectoResponse, CopiarProyectoRequest } from "@/api/contract";
import { ApiError } from "@/api/problem";
import { qk } from "@/api/queryKeys";
import { postValidado } from "@/api/request";
import { copiaProyectoSchema } from "@/api/schemas";
import { notificarError } from "@/lib/manejoErrores";

/** El 404 es un ejemplo que se retiró, o un proyecto que se borró, con el diálogo abierto. */
export const esCopiaSinOriginal = (error: unknown) =>
  error instanceof ApiError && error.status === 404;

/** Qué precios cambiaron al copiar un ejemplo y cuáles no se pudieron actualizar. */
export function resumenDePrecios({
  preciosActualizados: cambiados,
  insumosSinBaseCentral: iguales,
}: CopiaProyectoResponse): string | undefined {
  const frases: string[] = [];
  if (cambiados === 1) frases.push("1 precio cambió respecto al original.");
  if (cambiados > 1) frases.push(`${cambiados} precios cambiaron respecto al original.`);
  if (iguales === 1) frases.push("1 insumo conserva el precio del ejemplo.");
  if (iguales > 1) frases.push(`${iguales} insumos conservan el precio del ejemplo.`);
  return frases.join(" ") || undefined;
}

/** Copia un ejemplo, con los precios vigentes de su base central, o uno propio, con los suyos. */
export function useCopiarProyecto(esEjemplo: boolean) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ proyectoId, body }: { proyectoId: string; body: CopiarProyectoRequest }) =>
      postValidado(
        `/${esEjemplo ? "proyectos-ejemplo" : "proyectos"}/${proyectoId}/copias`,
        copiaProyectoSchema,
        body,
      ),
    // Sin devolver la promesa: la copia se abre sin esperar a que se recargue la lista.
    onSuccess: (copia) => {
      void qc.invalidateQueries({ queryKey: qk.proyectos() });
      const description = resumenDePrecios(copia);
      if (description) toast.success("Copia creada", { description, duration: 10_000 });
      else toast.success("Copia creada");
    },
    onError: (error) => {
      if (!esCopiaSinOriginal(error)) {
        notificarError(error, "No se pudo crear la copia");
        return;
      }
      void qc.invalidateQueries({ queryKey: esEjemplo ? qk.proyectosEjemplo() : qk.proyectos() });
      if (esEjemplo) {
        toast.error("Este ejemplo ya no está disponible", {
          description: "El administrador lo retiró. La lista se ha actualizado.",
        });
      } else {
        toast.error("Este proyecto ya no existe");
      }
    },
  });
}
