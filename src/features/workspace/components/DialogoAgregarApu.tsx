import { useMemo, useState, type RefObject } from "react";

import type { CapituloResponse, PlantillaApuResumenResponse } from "@/api/contract";
import { ApiError } from "@/api/problem";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DialogoCapitulo } from "@/features/presupuesto/components/DialogoCapitulo";
import { useCapituloMutaciones } from "@/features/presupuesto/hooks/useCapituloMutaciones";
import { useBuscadorPlantillas } from "@/features/apu-editor/hooks/useBuscadorPlantillas";
import { usePlantillaDetalle } from "@/features/apu-editor/hooks/usePlantillas";
import { useAgregarDesdePlantillas } from "@/features/presupuesto/hooks/useRubroMutaciones";
import { avisarPlantillas } from "@/lib/avisarPlantillas";
import { BuscadorFiltrosPlantillas } from "./agregar-apu/BuscadorFiltrosPlantillas";
import { DetallePlantilla } from "./agregar-apu/DetallePlantilla";
import { FormularioApuManualCompleto } from "./agregar-apu/FormularioApuManualCompleto";
import { ListaPlantillas } from "./agregar-apu/ListaPlantillas";
import { PlantillasElegidas } from "./agregar-apu/PlantillasElegidas";
import { CAPITULO_AL_FINAL, aplanarCapitulos } from "./agregar-apu/capitulos";
import { SelectorCapitulo } from "./agregar-apu/SelectorCapitulo";

interface DialogoAgregarApuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  presupuestoId: string;
  proyectoId: string;
  capitulos: CapituloResponse[];
  defaultCapituloId?: string;
  onCrearManualmente?: () => void;
  returnFocusRef?: RefObject<HTMLButtonElement | null>;
}

function ordenarSeleccionVisual(
  seleccionadas: PlantillaApuResumenResponse[],
  ordenVisual: string[],
): PlantillaApuResumenResponse[] {
  const posiciones = new Map(ordenVisual.map((id, indice) => [id, indice]));
  return seleccionadas.toSorted((a, b) => {
    const posicionA = posiciones.get(a.id);
    const posicionB = posiciones.get(b.id);
    if (posicionA === undefined || posicionB === undefined) return 0;
    return posicionA - posicionB;
  });
}

function nombrePlantillaFallida(
  error: unknown,
  plantillas: PlantillaApuResumenResponse[],
  idsEnviados: string[],
): string | null {
  if (!(error instanceof ApiError)) return null;
  const detalles = error.problem.detalles;
  if (!detalles || typeof detalles !== "object") return null;

  let plantillaId: string | undefined;
  if ("plantillaId" in detalles && typeof detalles.plantillaId === "string") {
    plantillaId = detalles.plantillaId;
  } else if (
    "indice" in detalles &&
    typeof detalles.indice === "number" &&
    Number.isInteger(detalles.indice)
  ) {
    plantillaId = idsEnviados[detalles.indice];
  }

  return plantillas.find((plantilla) => plantilla.id === plantillaId)?.nombre ?? null;
}

export function DialogoAgregarApu({
  open,
  onOpenChange,
  presupuestoId,
  proyectoId,
  capitulos,
  defaultCapituloId,
  onCrearManualmente,
  returnFocusRef,
}: DialogoAgregarApuProps) {
  const opcionesCapitulo = useMemo(() => aplanarCapitulos(capitulos), [capitulos]);
  const capituloInicial =
    defaultCapituloId && opcionesCapitulo.some(({ capitulo }) => capitulo.id === defaultCapituloId)
      ? defaultCapituloId
      : CAPITULO_AL_FINAL;
  const [capituloId, setCapituloId] = useState(capituloInicial);
  const buscador = useBuscadorPlantillas();
  const [activa, setActiva] = useState<PlantillaApuResumenResponse | null>(null);
  const [seleccionadas, setSeleccionadas] = useState<PlantillaApuResumenResponse[]>([]);
  const [errorAgregar, setErrorAgregar] = useState<string | null>(null);
  const [modo, setModo] = useState<"plantillas" | "manual">("plantillas");
  const [crearCapituloAbierto, setCrearCapituloAbierto] = useState(false);

  const detalleQuery = usePlantillaDetalle(activa?.id ?? null);
  const agregar = useAgregarDesdePlantillas(presupuestoId);
  const { crear: crearCapitulo } = useCapituloMutaciones(presupuestoId);
  const seleccionadasIds = useMemo(
    () => new Set(seleccionadas.map((plantilla) => plantilla.id)),
    [seleccionadas],
  );

  const seleccionar = (id: string, checked: boolean, ordenVisual: string[]) => {
    const plantilla = buscador.plantillas.find((item) => item.id === id);
    if (!plantilla) return;
    setSeleccionadas((actuales) => {
      const sinActual = actuales.filter((item) => item.id !== id);
      return checked ? ordenarSeleccionVisual([...sinActual, plantilla], ordenVisual) : sinActual;
    });
    setErrorAgregar(null);
  };

  const agregarPlantillas = async () => {
    const plantillaIds = elegidas.map((plantilla) => plantilla.id);
    setErrorAgregar(null);
    try {
      const response = await agregar.mutateAsync({
        ...(capituloId === CAPITULO_AL_FINAL ? {} : { capituloId }),
        plantillaIds,
      });
      avisarPlantillas(
        plantillaIds.length === 1
          ? "Plantilla agregada al presupuesto"
          : "Plantillas agregadas al presupuesto",
        response.resultados,
      );
      onOpenChange(false);
    } catch (error) {
      const nombre = nombrePlantillaFallida(error, elegidas, plantillaIds);
      const mensaje =
        error instanceof ApiError
          ? error.problem.mensaje
          : "No se pudieron agregar las plantillas.";
      setErrorAgregar(nombre ? `${mensaje}: ${nombre}.` : mensaje);
    }
  };

  const crearCapituloDesdeDialogo = async (descripcion: string) => {
    try {
      const presupuesto = await crearCapitulo.mutateAsync({ descripcion });
      const creado = presupuesto.capitulos.find(
        (capitulo) => capitulo.descripcion === descripcion.trim(),
      );
      if (creado) setCapituloId(creado.id);
      setCrearCapituloAbierto(false);
    } catch {
      // La mutación ya anuncia el error mediante el toast del hook.
    }
  };

  const sinCapitulos = opcionesCapitulo.length === 0;
  const elegidas = seleccionadas.length > 0 ? seleccionadas : activa ? [activa] : [];

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!agregar.isPending) onOpenChange(nextOpen);
      }}
    >
      <DialogContent
        className={
          modo === "plantillas"
            ? "max-h-[calc(100vh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden sm:max-w-4xl"
            : "max-h-[calc(100vh-2rem)] grid-rows-[auto_minmax(0,1fr)] overflow-hidden sm:max-w-4xl"
        }
        onCloseAutoFocus={(event) => {
          if (!returnFocusRef?.current) return;
          event.preventDefault();
          returnFocusRef.current.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>Agregar APU</DialogTitle>
          <DialogDescription>
            {modo === "plantillas"
              ? "Busca plantillas, revisa su contenido y agrega una o varias al presupuesto."
              : "Completa los datos del APU y agrega al menos un insumo."}
          </DialogDescription>
        </DialogHeader>

        {modo === "manual" ? (
          <div className="min-h-0 overflow-y-auto py-1">
            <FormularioApuManualCompleto
              presupuestoId={presupuestoId}
              proyectoId={proyectoId}
              {...(capituloId === CAPITULO_AL_FINAL ? {} : { capituloId })}
              onCreado={() => onOpenChange(false)}
              onCancelar={() => setModo("plantillas")}
            />
          </div>
        ) : (
          <>
            <div className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-4 overflow-hidden py-1">
              <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(15rem,0.7fr)] md:items-end">
                <BuscadorFiltrosPlantillas buscador={buscador} />
                <SelectorCapitulo
                  opciones={opcionesCapitulo}
                  value={capituloId}
                  onValueChange={setCapituloId}
                  onCrearCapitulo={() => setCrearCapituloAbierto(true)}
                />
              </div>

              <div className="grid min-h-0 gap-4 overflow-hidden md:grid-cols-2">
                <ListaPlantillas
                  buscador={buscador}
                  activaId={activa?.id ?? null}
                  onActivar={(plantilla) => {
                    setActiva(plantilla);
                    setErrorAgregar(null);
                  }}
                  seleccion={{ ids: seleccionadasIds, onCambiar: seleccionar }}
                />
                <DetallePlantilla
                  detalle={detalleQuery.data}
                  cargando={detalleQuery.isFetching}
                  error={detalleQuery.isError}
                  hayActiva={activa !== null}
                />
              </div>

              <PlantillasElegidas
                elegidas={seleccionadas}
                activa={activa}
                sinCapitulos={sinCapitulos}
                onQuitar={(id) =>
                  setSeleccionadas((actuales) => actuales.filter((item) => item.id !== id))
                }
              />

              {errorAgregar ? (
                <p
                  role="alert"
                  aria-live="assertive"
                  className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
                >
                  {errorAgregar}
                </p>
              ) : null}
            </div>

            <DialogFooter className="sm:justify-between">
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  onCrearManualmente?.();
                  setModo("manual");
                }}
                disabled={sinCapitulos || agregar.isPending}
              >
                Crear manualmente
              </Button>
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  disabled={agregar.isPending}
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  onClick={agregarPlantillas}
                  disabled={sinCapitulos || elegidas.length === 0 || agregar.isPending}
                  aria-label="Agregar plantillas"
                >
                  {agregar.isPending ? "Agregando…" : "Agregar"}
                </Button>
              </div>
            </DialogFooter>
          </>
        )}
      </DialogContent>
      <DialogoCapitulo
        open={crearCapituloAbierto}
        onOpenChange={setCrearCapituloAbierto}
        onConfirm={crearCapituloDesdeDialogo}
        titulo="Crear capítulo"
        etiqueta="Nombre del capítulo"
      />
    </Dialog>
  );
}
