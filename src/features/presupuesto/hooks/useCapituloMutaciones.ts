import { useMutation, useQueryClient } from "@tanstack/react-query";
import { postValidado, putValidado, patchValidado, delValidado } from "@/api/request";
import { qk } from "@/api/queryKeys";
import type { PresupuestoResponse, CapituloMoverRequest } from "@/api/contract";
import { presupuestoSchema } from "@/api/schemas";
import { toast } from "sonner";
import { notificarError } from "@/lib/manejoErrores";

export function useCapituloMutaciones(presupuestoId: string) {
  const queryClient = useQueryClient();

  // Borrar o mover un capítulo cambia el resumen por componente y el
  // cronograma, que se piden aparte.
  const onSuccess = (data: PresupuestoResponse) => {
    queryClient.setQueryData(qk.presupuesto(presupuestoId), data);
    queryClient.invalidateQueries({ queryKey: qk.presupuestoResumen(presupuestoId) });
    queryClient.invalidateQueries({ queryKey: qk.cronograma(presupuestoId) });
  };

  const crear = useMutation({
    mutationFn: (body: { descripcion: string; parentId?: string }) =>
      postValidado(`/presupuestos/${presupuestoId}/capitulos`, presupuestoSchema, body),
    onSuccess: (data) => {
      onSuccess(data);
      toast.success("Capítulo creado");
    },
    onError: (error) => notificarError(error, "Error al crear capítulo"),
  });

  const editar = useMutation({
    mutationFn: ({ capituloId, descripcion }: { capituloId: string; descripcion: string }) =>
      putValidado(`/presupuestos/${presupuestoId}/capitulos/${capituloId}`, presupuestoSchema, {
        descripcion,
      }),
    onSuccess: (data) => {
      onSuccess(data);
      toast.success("Capítulo editado");
    },
    onError: (error) => notificarError(error, "Error al editar capítulo"),
  });

  const mover = useMutation({
    mutationFn: ({ capituloId, body }: { capituloId: string; body: CapituloMoverRequest }) =>
      patchValidado(
        `/presupuestos/${presupuestoId}/capitulos/${capituloId}/mover`,
        presupuestoSchema,
        body,
      ),
    onSuccess: (data) => {
      onSuccess(data);
      toast.success("Capítulo movido");
    },
    onError: (error) => notificarError(error, "Error al mover capítulo"),
  });

  const eliminar = useMutation({
    mutationFn: (capituloId: string) =>
      delValidado(`/presupuestos/${presupuestoId}/capitulos/${capituloId}`, presupuestoSchema),
    onSuccess: (data) => {
      onSuccess(data);
      toast.success("Capítulo eliminado");
    },
    onError: (error) => notificarError(error, "Error al eliminar capítulo"),
  });

  return { crear, editar, mover, eliminar };
}
