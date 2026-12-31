import {
  keepPreviousData,
  useQuery,
  useMutation,
  useMutationState,
  useQueryClient,
} from "@tanstack/react-query";
import { getValidado, postValidado, putValidado, del } from "@/api/request";
import { qk } from "@/api/queryKeys";
import { paginaDe, proyectoSchema } from "@/api/schemas";
import type { ProyectoCrearRequest, ProyectoEditarRequest, ProyectoResponse } from "@/api/contract";
import { toast } from "sonner";
import { notificarError } from "@/lib/manejoErrores";

export const ESTADOS_PROYECTO: Record<ProyectoResponse["estado"], string> = {
  BORRADOR: "Borrador",
  EN_PROCESO: "En proceso",
  FINALIZADO: "Finalizado",
};

export function useProyectos(filtros?: Record<string, unknown>) {
  return useQuery({
    queryKey: qk.proyectos(filtros),
    queryFn: () => getValidado("/proyectos", paginaDe(proyectoSchema), filtros),
    placeholderData: keepPreviousData,
  });
}

export function useProyecto(id: string | null) {
  return useQuery({
    queryKey: qk.proyecto(id ?? ""),
    queryFn: () => getValidado(`/proyectos/${id}`, proyectoSchema),
    enabled: id != null,
  });
}

export function useCrearProyecto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ProyectoCrearRequest) => postValidado("/proyectos", proyectoSchema, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.proyectos() }),
  });
}

export function useEditarProyecto(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ProyectoEditarRequest) =>
      putValidado(`/proyectos/${id}`, proyectoSchema, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.proyectos() });
      qc.invalidateQueries({ queryKey: qk.proyecto(id) });
    },
    onError: (error) => notificarError(error, "Error al actualizar el proyecto"),
  });
}

/**
 * El `PUT` lleva el proyecto entero, así que antes se lee: con los datos de la lista se desharía lo
 * que se hubiera editado en otra pestaña.
 */
const CAMBIAR_ESTADO = ["cambiar-estado-proyecto"];

/** El estado que tiene el proyecto o, si se está guardando otro, el último que se pidió. */
export function useEstadoPedido({ id, estado }: Pick<ProyectoResponse, "id" | "estado">) {
  const pedidos = useMutationState({
    filters: { mutationKey: CAMBIAR_ESTADO, status: "pending" },
    select: (m) => m.state.variables as Pick<ProyectoResponse, "id" | "estado">,
  });
  return pedidos.findLast((p) => p.id === id)?.estado ?? estado;
}

export function useCambiarEstado() {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: CAMBIAR_ESTADO,
    // Dos cambios seguidos se envían en orden.
    scope: { id: "estado-proyecto" },
    mutationFn: async ({ id, estado }: Pick<ProyectoResponse, "id" | "estado">) => {
      const p = await getValidado(`/proyectos/${id}`, proyectoSchema);
      const cuerpo: ProyectoEditarRequest = {
        nombreProyecto: p.nombreProyecto,
        codigo: p.codigo || undefined,
        descripcion: p.descripcion,
        direccionInstitucional: p.direccionInstitucional ?? "",
        subdireccionInstitucional: p.subdireccionInstitucional,
        estado,
      };
      return putValidado(`/proyectos/${id}`, proyectoSchema, cuerpo);
    },
    onSuccess: (proyecto) => {
      qc.setQueryData(qk.proyecto(proyecto.id), proyecto);
      toast.success(`Estado cambiado a «${ESTADOS_PROYECTO[proyecto.estado]}»`);
      return qc.invalidateQueries({ queryKey: qk.proyectos() });
    },
    onError: (error) => notificarError(error, "Error al cambiar el estado del proyecto"),
  });
}

export function useEliminarProyecto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => del(`/proyectos/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.proyectos() }),
    onError: (error) => notificarError(error, "Error al eliminar el proyecto"),
  });
}
