import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import type { CopiarEjemploRequest } from "@/api/contract";
import { ApiError } from "@/api/problem";
import { qk } from "@/api/queryKeys";
import { getValidado, postValidado, putValidado } from "@/api/request";
import { proyectoEjemploSchema, proyectoSchema } from "@/api/schemas";
import { notificarError } from "@/lib/manejoErrores";

export function useProyectosEjemplo() {
  return useQuery({
    queryKey: qk.proyectosEjemplo(),
    queryFn: () => getValidado("/proyectos-ejemplo", z.array(proyectoEjemploSchema)),
  });
}

/** El 404 es un ejemplo que se retiró con la lista ya en pantalla. */
export const esEjemploRetirado = (error: unknown) =>
  error instanceof ApiError && error.status === 404;

export function useCopiarEjemplo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ ejemploId, body }: { ejemploId: string; body: CopiarEjemploRequest }) =>
      postValidado(`/proyectos-ejemplo/${ejemploId}/copias`, proyectoSchema, body),
    // Sin devolver la promesa: la copia se abre sin esperar a que se recargue la lista.
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.proyectos() });
      toast.success("Copia creada");
    },
    onError: (error) => {
      if (!esEjemploRetirado(error)) {
        notificarError(error, "No se pudo crear la copia");
        return;
      }
      void qc.invalidateQueries({ queryKey: qk.proyectosEjemplo() });
      toast.error("Este ejemplo ya no está disponible", {
        description: "El administrador lo retiró. La lista se ha actualizado.",
      });
    },
  });
}

/** Solo SUPER_ADMIN y sobre un proyecto suyo: a otro usuario le da 403, y si es ajeno, 404. */
export function useMarcarDisponible(proyectoId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (disponible: boolean) =>
      putValidado(`/proyectos/${proyectoId}/disponible-para-copiar`, proyectoSchema, {
        disponible,
      }),
    onSuccess: (proyecto, disponible) => {
      qc.setQueryData(qk.proyecto(proyectoId), proyecto);
      void qc.invalidateQueries({ queryKey: qk.proyectos() });
      void qc.invalidateQueries({ queryKey: qk.proyectosEjemplo() });
      toast.success(
        disponible ? "Proyecto disponible para copiar" : "Proyecto retirado de los ejemplos",
      );
    },
    onError: (error) => notificarError(error, "No se pudo guardar el cambio"),
  });
}
