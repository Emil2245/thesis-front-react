import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import { qk } from "@/api/queryKeys";
import { getValidado, putValidado } from "@/api/request";
import { proyectoEjemploSchema, proyectoSchema } from "@/api/schemas";
import { notificarError } from "@/lib/manejoErrores";

export function useProyectosEjemplo() {
  return useQuery({
    queryKey: qk.proyectosEjemplo(),
    queryFn: () => getValidado("/proyectos-ejemplo", z.array(proyectoEjemploSchema)),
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
