import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getValidado, putValidado } from "@/api/request";
import { FAMILIAS_DE_COSTOS } from "@/api/invalidacion";
import { qk } from "@/api/queryKeys";
import type {
  ParametrosProyectoCiRequest,
  ParametrosProyectoEditarRequest,
  ParametrosProyectoResponse,
} from "@/api/contract";
import {
  parametrosProyectoCiSchema,
  parametrosProyectoSchema,
  perfilRedondeoSchema,
} from "@/api/schemas";

export function useParametros(proyectoId: string | null) {
  return useQuery({
    queryKey: qk.parametrosProyecto(proyectoId ?? ""),
    queryFn: () => getValidado(`/proyectos/${proyectoId}/parametros`, parametrosProyectoSchema),
    enabled: proyectoId != null,
  });
}

/** Regla de redondeo del proyecto; `undefined` mientras carga. */
export function useReglaRedondeo(proyectoId: string | null) {
  return useParametros(proyectoId || null).data?.reglaRedondeo;
}

export function usePerfilesRedondeo() {
  return useQuery({
    queryKey: qk.perfilesRedondeo(),
    queryFn: () => getValidado("/config/perfiles-redondeo", perfilRedondeoSchema.array()),
    staleTime: Infinity,
  });
}

export function useParametrosCi(proyectoId: string | null) {
  return useQuery({
    queryKey: qk.parametrosProyectoCi(proyectoId ?? ""),
    queryFn: () => getValidado(`/proyectos/${proyectoId}/ci`, parametrosProyectoCiSchema),
    enabled: proyectoId != null,
  });
}

export function useGuardarParametrosCi(proyectoId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ParametrosProyectoCiRequest) =>
      putValidado(`/proyectos/${proyectoId}/ci`, parametrosProyectoCiSchema, body),
    onSuccess: async (ci) => {
      // Lo guardado ya se ve aunque falle la recarga de abajo. Los parámetros llevan también el CI, y
      // enviar el anterior es un 400.
      qc.setQueryData(qk.parametrosProyectoCi(proyectoId), ci);
      qc.setQueryData<ParametrosProyectoResponse>(
        qk.parametrosProyecto(proyectoId),
        (previo) => previo && { ...previo, porcentajeIndirecto: ci.porcentajeIndirecto },
      );
      await Promise.all([
        ...FAMILIAS_DE_COSTOS.map((queryKey) => qc.invalidateQueries({ queryKey })),
        qc.invalidateQueries({ queryKey: qk.parametrosProyecto(proyectoId) }),
        qc.invalidateQueries({ queryKey: qk.parametrosProyectoCi(proyectoId) }),
        // Se recalculan todas las versiones: su lista muestra el total de cada una.
        qc.invalidateQueries({ queryKey: qk.versiones(proyectoId) }),
      ]);
    },
  });
}

export function useActualizarParametros(proyectoId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ParametrosProyectoEditarRequest) =>
      putValidado(`/proyectos/${proyectoId}/parametros`, parametrosProyectoSchema, {
        porcentajeHerramientaMenor: body.porcentajeHerramientaMenor,
        ...(body.porcentajeIndirecto !== undefined && {
          porcentajeIndirecto: body.porcentajeIndirecto,
        }),
        iva: body.iva,
        ...(body.moneda !== undefined && { moneda: body.moneda }),
        ...(body.mostrarSeccionesVacias !== undefined && {
          mostrarSeccionesVacias: body.mostrarSeccionesVacias,
        }),
        ...(body.sufijosSeccionActivos !== undefined && {
          sufijosSeccionActivos: body.sufijosSeccionActivos,
        }),
        ...(body.mostrarSubtotalesSeccion !== undefined && {
          mostrarSubtotalesSeccion: body.mostrarSubtotalesSeccion,
        }),
        ...(body.mostrarSubtotalesPie !== undefined && {
          mostrarSubtotalesPie: body.mostrarSubtotalesPie,
        }),
        ...(body.mostrarNombreProyectoHeader !== undefined && {
          mostrarNombreProyectoHeader: body.mostrarNombreProyectoHeader,
        }),
        ...(body.enumerarApus !== undefined && { enumerarApus: body.enumerarApus }),
        ...(body.mensajeFooter !== undefined && { mensajeFooter: body.mensajeFooter }),
        ...(body.modoCodigoRubro !== undefined && { modoCodigoRubro: body.modoCodigoRubro }),
        ...(body.reglaRedondeo !== undefined && { reglaRedondeo: body.reglaRedondeo }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.parametrosProyecto(proyectoId) });
      // Se recalculan todas las versiones: su lista muestra el total de cada una.
      qc.invalidateQueries({ queryKey: qk.versiones(proyectoId) });
      FAMILIAS_DE_COSTOS.forEach((queryKey) => qc.invalidateQueries({ queryKey }));
    },
  });
}
