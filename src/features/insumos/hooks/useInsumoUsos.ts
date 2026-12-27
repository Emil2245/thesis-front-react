import { useQuery } from "@tanstack/react-query";
import type { InsumoResponse } from "@/api/contract";
import { getValidado } from "@/api/request";
import { z } from "zod";
import { insumoSchema, insumoUsoSchema } from "@/api/schemas";
import { qk } from "@/api/queryKeys";

export const getInsumo = (proyectoId: string, insumoId: string): Promise<InsumoResponse> =>
  getValidado(`/proyectos/${proyectoId}/insumos/${insumoId}`, insumoSchema);

export function useInsumoUsos(
  proyectoId: string,
  insumoId: string,
  { habilitado = true }: { habilitado?: boolean } = {},
) {
  return useQuery({
    queryKey: qk.insumoUso(proyectoId, insumoId),
    queryFn: () =>
      getValidado(`/proyectos/${proyectoId}/insumos/${insumoId}/usos`, z.array(insumoUsoSchema)),
    enabled: habilitado,
    // Editar un APU en otra pantalla cambia los usos y no invalida esta consulta.
    refetchOnMount: "always",
  });
}
