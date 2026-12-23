import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getValidado, postValidado, del } from "@/api/request";
import { qk } from "@/api/queryKeys";
import { toast } from "sonner";
import { z } from "zod";
import {
  plantillaProyectoResumenSchema,
  plantillaProyectoSchema,
  proyectoDesdePlantillaSchema,
} from "@/api/schemas";
import type { PlantillaProyectoCrearRequest, ProyectoDesdePlantillaRequest } from "@/api/contract";
import { notificarError } from "@/lib/manejoErrores";

export function usePlantillasProyecto() {
  return useQuery({
    queryKey: qk.plantillasProyecto(),
    queryFn: () => getValidado("/plantillas-proyecto", z.array(plantillaProyectoResumenSchema)),
  });
}

/** El detalle, con el contenido que la lista no trae. */
export function usePlantillaProyecto(id: string | null) {
  return useQuery({
    queryKey: qk.plantillaProyecto(id ?? ""),
    queryFn: () => getValidado(`/plantillas-proyecto/${id}`, plantillaProyectoSchema),
    enabled: id != null,
  });
}

/** El proyecto va en la ruta: sin él no hay endpoint, así que es argumento del hook. */
export function useGuardarPlantillaProyecto(proyectoId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: PlantillaProyectoCrearRequest) =>
      postValidado(`/proyectos/${proyectoId}/guardar-plantilla`, plantillaProyectoSchema, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.plantillasProyecto() });
      toast.success("Plantilla guardada");
    },
    onError: (error) => notificarError(error, "Error al guardar la plantilla"),
  });
}

export function useCrearDesdePlantilla() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      plantillaId,
      body,
    }: {
      plantillaId: string;
      body: ProyectoDesdePlantillaRequest;
      // Se devuelve el envoltorio sin aplanar: la pantalla muestra `advertencias`.
    }) =>
      postValidado(`/proyectos/desde-plantilla/${plantillaId}`, proyectoDesdePlantillaSchema, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.proyectos() });
      toast.success("Proyecto creado desde la plantilla");
    },
    onError: (error) => notificarError(error, "Error al crear el proyecto"),
  });
}

export function useEliminarPlantillaProyecto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => del(`/plantillas-proyecto/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.plantillasProyecto() });
      toast.success("Plantilla eliminada");
    },
    onError: (error) => notificarError(error, "Error al eliminar la plantilla"),
  });
}
