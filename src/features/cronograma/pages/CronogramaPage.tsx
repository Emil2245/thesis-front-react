import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useProyectoActivoId, useVersionActiva } from "@/shell/contexto";
import { useReglaRedondeo } from "@/features/proyectos/hooks/useParametros";
import { useProyecto } from "@/features/proyectos/hooks/useProyectos";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useCronograma,
  useCrearCronograma,
  useConfigurarCronograma,
  useRevisarCronograma,
} from "../hooks/useCronograma";
import { useCronogramaVistas } from "../hooks/useCronogramaVistas";
import { GanttJerarquicoInteractivo } from "../components/GanttJerarquicoInteractivo";
import { CronogramaValorizado } from "../components/CronogramaValorizado";
import { CurvaSChart } from "../components/CurvaSChart";
import { BadgeDesactualizado } from "../components/BadgeDesactualizado";
import { DialogoConfigurarCronograma } from "../components/DialogoConfigurarCronograma";
import { DialogoConfirmarReduccion } from "../components/DialogoConfirmarReduccion";
import { EncabezadoPagina } from "@/components/comunes/EncabezadoPagina";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  CronogramaConfigurarRequest,
  PerdidaAvanceResponse,
  UnidadTiempo,
} from "@/api/contract";

type VistaCronograma = "gantt" | "valorizado" | "curva-s";

function esVistaCronograma(valor: string | null): valor is VistaCronograma {
  return valor === "gantt" || valor === "valorizado" || valor === "curva-s";
}

export function CronogramaPage() {
  // La versión la manda el selector de la barra superior, que ya cae en la
  // vigente cuando la URL no trae `?v=`.
  const { presupuestoId } = useVersionActiva();
  const versionId = presupuestoId ?? "";
  const proyectoId = useProyectoActivoId();
  const regla = useReglaRedondeo(proyectoId);
  const { data: proyecto } = useProyecto(proyectoId);

  // Esta primera lectura conserva el contrato existente y obtiene el id que
  // necesita la proyección única de vistas.
  const { data: cronograma, isLoading, isError: cronogramaError } = useCronograma(versionId);
  const crearCrono = useCrearCronograma(versionId);

  const [searchParams, setSearchParams] = useSearchParams();
  const vistaParam = searchParams.get("vista");
  const vistaActiva: VistaCronograma = esVistaCronograma(vistaParam) ? vistaParam : "gantt";
  const [configDialog, setConfigDialog] = useState(false);
  const [reduccion, setReduccion] = useState<{
    body: CronogramaConfigurarRequest;
    perdidas: PerdidaAvanceResponse[];
  } | null>(null);
  const [ultimaConfig, setUltimaConfig] = useState<CronogramaConfigurarRequest | null>(null);

  const cronogramaId = cronograma?.id ?? "";
  const vistas = useCronogramaVistas(cronogramaId);
  const configCrono = useConfigurarCronograma(cronogramaId, versionId, (perdidas) => {
    if (ultimaConfig) setReduccion({ body: ultimaConfig, perdidas });
  });
  const { mutate: revisar, isPending: revisando } = useRevisarCronograma(cronogramaId, versionId);
  const botonPlazo = useRef<HTMLButtonElement>(null);

  const marcarRevisado = (boton: HTMLButtonElement) => {
    if (revisando) return;
    revisar(undefined, {
      // El botón desaparece con el aviso: si aún tenía el foco, pasa al de la cabecera.
      onSuccess: () => {
        const enfocado = document.activeElement;
        if (enfocado === boton || enfocado === document.body) botonPlazo.current?.focus();
      },
    });
  };

  useEffect(() => {
    if (vistaParam === null || esVistaCronograma(vistaParam)) return;
    setSearchParams(
      (actuales) => {
        const siguientes = new URLSearchParams(actuales);
        siguientes.delete("vista");
        return siguientes;
      },
      { replace: true },
    );
  }, [setSearchParams, vistaParam]);

  const handleCambiarVista = useCallback(
    (valor: string) => {
      if (!esVistaCronograma(valor)) return;
      setSearchParams((actuales) => {
        const siguientes = new URLSearchParams(actuales);
        siguientes.set("vista", valor);
        return siguientes;
      });
    },
    [setSearchParams],
  );

  const handleConfigurar = useCallback(
    (unidadTiempo: UnidadTiempo, numeroPeriodos: number) => {
      const body = { unidadTiempo, numeroPeriodos };
      if (cronograma) {
        setUltimaConfig(body);
        configCrono.mutate(body);
      } else {
        crearCrono.mutate(body);
      }
      setConfigDialog(false);
    },
    [cronograma, configCrono, crearCrono],
  );

  if (isLoading) {
    return (
      <>
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-96" />
      </>
    );
  }

  if (cronogramaError) {
    return <p role="alert">No se pudo cargar el cronograma.</p>;
  }

  // Al crear se propone el plazo del proyecto; al reconfigurar, lo que ya tiene.
  const unidadInicial =
    cronograma?.unidadTiempo ?? (proyecto?.plazoUnidad === "SEMANA" ? "SEMANA" : "MES");
  const periodosInicial = cronograma?.numeroPeriodos ?? proyecto?.plazoEjecucion;

  const losPeriodos = unidadInicial === "SEMANA" ? "las semanas" : "los meses";

  const desactualizado =
    cronograma?.desactualizado === true || vistas.data?.gantt.cronograma.desactualizado === true;

  return (
    <>
      <EncabezadoPagina
        titulo="Cronograma"
        descripcion={
          cronograma
            ? `${cronograma.numeroPeriodos} períodos (${cronograma.unidadTiempo.toLowerCase()})`
            : "No configurado"
        }
        insignia={
          <>
            {cronograma?.estadoDistribucion === "BORRADOR" && (
              <Badge variant="secondary">Distribución incompleta</Badge>
            )}
            <BadgeDesactualizado desactualizado={desactualizado} />
          </>
        }
        acciones={
          <Button ref={botonPlazo} onClick={() => setConfigDialog(true)} disabled={!versionId}>
            {cronograma ? "Cambiar plazo" : "Crear cronograma"}
          </Button>
        }
      />

      {!cronograma && (
        <div className="py-16 text-center text-muted-foreground">
          <p>No hay cronograma para esta versión del presupuesto.</p>
          <p className="text-sm">
            Al crearlo, cada rubro se reparte por igual en todo el plazo; después ajustas{" "}
            {losPeriodos} de cada uno.
          </p>
        </div>
      )}

      {cronograma && (
        <>
          <section aria-label="Estado de las vistas del cronograma" className="space-y-2">
            {vistas.isLoading && <output>Cargando vistas del cronograma…</output>}
            {vistas.isFetching && !vistas.isLoading && <output>Actualizando vistas…</output>}
            {desactualizado && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <output className="text-sm text-muted-foreground">
                  El presupuesto cambió. Los pesos y los montos ya están al día; comprueba que{" "}
                  {losPeriodos} de cada rubro siguen siendo correctos.
                </output>
                <Button
                  variant="outline"
                  size="sm"
                  aria-disabled={revisando}
                  onClick={(e) => marcarRevisado(e.currentTarget)}
                >
                  Marcar como revisado
                </Button>
              </div>
            )}
            {vistas.isError && <p role="alert">No se pudieron cargar las vistas del cronograma.</p>}
            {!vistas.isLoading && !vistas.isError && vistas.data === null && (
              <output>No hay vistas disponibles para este cronograma.</output>
            )}
          </section>

          <Tabs value={vistaActiva} onValueChange={handleCambiarVista} className="min-w-0">
            <div className="border-b">
              <TabsList variant="line" aria-label="Vistas del cronograma" className="min-w-max">
                <TabsTrigger value="gantt">Gantt</TabsTrigger>
                <TabsTrigger value="valorizado">Cronograma valorizado</TabsTrigger>
                <TabsTrigger value="curva-s">Curva S</TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="gantt" className="pt-4">
              {vistas.data && (
                <GanttJerarquicoInteractivo
                  gantt={vistas.data.gantt}
                  cronogramaId={cronograma.id}
                  presupuestoId={versionId}
                />
              )}
            </TabsContent>

            <TabsContent value="valorizado" className="pt-4">
              {vistas.data && (
                <CronogramaValorizado
                  valorizado={vistas.data.valorizado}
                  regla={regla}
                  unidadTiempo={vistas.data.gantt.cronograma.unidadTiempo}
                />
              )}
            </TabsContent>

            <TabsContent value="curva-s" className="pt-4">
              {vistas.data && (
                <CurvaSChart
                  curvaS={vistas.data.curvaS}
                  totales={vistas.data.valorizado.totales}
                  unidadTiempo={vistas.data.gantt.cronograma.unidadTiempo}
                />
              )}
            </TabsContent>
          </Tabs>

          <DialogoConfirmarReduccion
            open={!!reduccion}
            onOpenChange={(open) => {
              if (!open) setReduccion(null);
            }}
            onConfirm={() => {
              if (reduccion) {
                configCrono.mutate({ ...reduccion.body, confirmarPerdida: true });
                setReduccion(null);
              }
            }}
            perdidas={reduccion?.perdidas ?? []}
            cambioUnidad={
              reduccion && reduccion.body.unidadTiempo !== cronograma.unidadTiempo
                ? { actual: cronograma.unidadTiempo, nueva: reduccion.body.unidadTiempo }
                : undefined
            }
            actividades={cronograma.actividades}
          />
        </>
      )}

      <DialogoConfigurarCronograma
        // El proyecto puede llegar después de montar: con otra propuesta se empieza de nuevo.
        key={`${unidadInicial}-${periodosInicial}`}
        open={configDialog}
        onOpenChange={setConfigDialog}
        onConfirm={handleConfigurar}
        unidadActual={unidadInicial}
        periodosActual={periodosInicial}
        modo={cronograma ? "reconfigurar" : "crear"}
      />
    </>
  );
}
