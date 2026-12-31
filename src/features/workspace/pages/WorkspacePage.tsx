import { useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { SearchIcon, PlusIcon } from "lucide-react";
import { EstadoVacio } from "@/components/comunes/EstadoVacio";
import { TarjetaTabla } from "@/components/comunes/TarjetaTabla";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { CapituloResponse } from "@/api/contract";
import { usePresupuesto } from "@/features/presupuesto/hooks/usePresupuesto";
import { useReglaRedondeo } from "@/features/proyectos/hooks/useParametros";
import { useProyecto } from "@/features/proyectos/hooks/useProyectos";
import { useProyectoActivoId, useVersionActiva } from "@/shell/contexto";
import { PestanaApu } from "../components/PestanaApu";
import { PestanaEspecificacionTecnica } from "../components/PestanaEspecificacionTecnica";
import { PestanaInsumos } from "../components/PestanaInsumos";
import { PresupuestoCompacto } from "../components/PresupuestoCompacto";
import { DialogoAgregarApu } from "../components/DialogoAgregarApu";
import { WorkspaceSplit } from "../components/WorkspaceSplit";

type RubroContext = { apuId: string; capituloId: string };

function encontrarRubroContext(
  capitulos: CapituloResponse[],
  rubroId: string | null,
): RubroContext | null {
  if (!rubroId) return null;

  for (const capitulo of capitulos) {
    const rubro = capitulo.rubros.find((item) => item.id === rubroId);
    if (rubro) return { apuId: rubro.apuId, capituloId: capitulo.id };
    const nested = encontrarRubroContext(capitulo.subcapitulos, rubroId);
    if (nested) return nested;
  }
  return null;
}

export function WorkspacePage() {
  const proyectoId = useProyectoActivoId();
  const { data: proyecto, isPending: proyectoPendiente } = useProyecto(proyectoId);
  const { activa, isPending: versionPendiente } = useVersionActiva();
  const presupuestoQuery = usePresupuesto(activa?.presupuestoId ?? "");
  const regla = useReglaRedondeo(proyectoId);
  const [params] = useSearchParams();
  const rubroId = params.get("rubro");
  const rubroContext = presupuestoQuery.data
    ? encontrarRubroContext(presupuestoQuery.data.capitulos, rubroId)
    : null;
  const selectedApuId = rubroContext?.apuId ?? null;
  const [busqueda, setBusqueda] = useState("");
  const [agregarApuAbierto, setAgregarApuAbierto] = useState(false);
  const agregarApuTriggerRef = useRef<HTMLButtonElement>(null);

  if (proyectoPendiente || versionPendiente || (activa && presupuestoQuery.isPending))
    return <output className="block">Cargando proyecto, versión y presupuesto…</output>;
  if (!proyecto)
    return (
      <EstadoVacio
        titulo="Proyecto no encontrado"
        descripcion="No se encontró el proyecto solicitado."
      />
    );

  const tienePresupuesto = Boolean(activa && presupuestoQuery.data);

  return (
    // Ocupa todo el alto, también el espacio que `main` deja para los avisos.
    <div className="-mb-22 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <WorkspaceSplit
        left={
          <TarjetaTabla
            titulo="Presupuesto"
            tituloClassName="text-base font-semibold"
            className="flex min-h-0 flex-1 flex-col"
            accion={
              <div className="flex min-w-0 items-center gap-2">
                <div className="relative min-w-0">
                  <SearchIcon className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="search"
                    aria-label="Buscar en presupuesto"
                    placeholder="Buscar…"
                    value={busqueda}
                    onChange={(event) => setBusqueda(event.target.value)}
                    disabled={!tienePresupuesto}
                    className="h-8 w-24 pl-7 md:w-28 lg:w-40"
                  />
                </div>
                <Button
                  ref={agregarApuTriggerRef}
                  type="button"
                  size="sm"
                  aria-label="Agregar APU"
                  title="Agregar APU"
                  onClick={() => setAgregarApuAbierto(true)}
                  disabled={!tienePresupuesto}
                >
                  <PlusIcon data-icon="inline-start" />
                  <span className="hidden lg:inline">Agregar APU</span>
                </Button>
              </div>
            }
          >
            {!activa ? (
              <EstadoVacio
                titulo="Sin versión"
                descripcion="Selecciona una versión de presupuesto para continuar."
              />
            ) : presupuestoQuery.isError ? (
              <div className="p-4">
                <p role="alert">No se pudo cargar el presupuesto.</p>
                <button
                  type="button"
                  onClick={() => presupuestoQuery.refetch()}
                  className="mt-2 underline"
                >
                  Reintentar
                </button>
              </div>
            ) : presupuestoQuery.data ? (
              <PresupuestoCompacto
                key={presupuestoQuery.data.presupuestoId}
                presupuesto={presupuestoQuery.data}
                busqueda={busqueda}
                regla={regla}
              />
            ) : null}
          </TarjetaTabla>
        }
        right={
          <TarjetaTabla titulo="APU" className="flex min-h-0 flex-1 flex-col">
            <Tabs defaultValue="apu" className="flex min-h-0 flex-1 flex-col">
              <TabsList className="mx-3 mt-2 shrink-0" aria-label="Contenido del APU">
                <TabsTrigger value="apu">APU</TabsTrigger>
                <TabsTrigger value="insumos">Insumos</TabsTrigger>
                <TabsTrigger value="especificacion">Especificación técnica</TabsTrigger>
              </TabsList>
              <TabsContent value="apu" className="min-h-0 flex-1 overflow-hidden">
                <PestanaApu
                  apuId={selectedApuId}
                  proyectoId={proyecto.id}
                  presupuestoId={activa?.presupuestoId ?? ""}
                />
              </TabsContent>
              <TabsContent
                value="insumos"
                className="scrollbar-discreet min-h-0 flex-1 overflow-auto"
              >
                <PestanaInsumos
                  apuId={selectedApuId}
                  proyectoId={proyecto.id}
                  presupuestoId={activa?.presupuestoId ?? ""}
                />
              </TabsContent>
              <TabsContent
                value="especificacion"
                className="scrollbar-discreet min-h-0 flex-1 overflow-auto"
              >
                <PestanaEspecificacionTecnica
                  apuId={selectedApuId}
                  presupuestoId={activa?.presupuestoId ?? ""}
                />
              </TabsContent>
            </Tabs>
          </TarjetaTabla>
        }
      />
      {activa && presupuestoQuery.data && agregarApuAbierto ? (
        <DialogoAgregarApu
          open
          onOpenChange={setAgregarApuAbierto}
          presupuestoId={activa.presupuestoId}
          proyectoId={proyecto.id}
          capitulos={presupuestoQuery.data.capitulos}
          defaultCapituloId={rubroContext?.capituloId}
          returnFocusRef={agregarApuTriggerRef}
        />
      ) : null}
    </div>
  );
}
