import { useQuery } from "@tanstack/react-query";
import { getValidado } from "@/api/request";
import { qk } from "@/api/queryKeys";
import { paginaDe, insumoBusquedaSchema } from "@/api/schemas";

interface BusquedaParams {
  proyectoId: string;
  fuente?: string;
  q?: string;
}

export function useBusquedaParaApu({ proyectoId, fuente, q }: BusquedaParams) {
  const params: Record<string, unknown> = {};
  if (q) params.q = q;
  // COMBINADA no manda filtro: el backend une la base central y la del proyecto.
  if (fuente === "CENTRAL") params.soloCentrales = true;
  if (fuente === "LOCAL") params.soloLocales = true;

  return useQuery({
    queryKey: [...qk.insumos(proyectoId, params), "selector"],
    queryFn: () =>
      getValidado(
        `/proyectos/${proyectoId}/insumos/selector`,
        paginaDe(insumoBusquedaSchema),
        params,
      ),
    enabled: !!proyectoId,
    // `enProyecto` cambia al agregar filas o editar precios: se pide en cada apertura.
    staleTime: 0,
  });
}
