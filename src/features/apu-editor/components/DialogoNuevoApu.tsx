import { useState } from "react";
import { useCrearApu } from "../hooks/useApus";
import { useBuscadorPlantillas } from "../hooks/useBuscadorPlantillas";
import { useParametros } from "@/features/proyectos/hooks/useParametros";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Spinner } from "@/components/ui/spinner";
import type { PlantillaApuResumenResponse } from "@/api/contract";
import { BuscadorFiltrosPlantillas } from "@/features/workspace/components/agregar-apu/BuscadorFiltrosPlantillas";
import { ListaPlantillas } from "@/features/workspace/components/agregar-apu/ListaPlantillas";
import { ApiError } from "@/api/problem";
import { avisoDePlantillas, CLASES_AVISO } from "@/lib/avisosPlantilla";
import { toast } from "sonner";

type Modo = "cero" | "plantilla";
type Datos = { descripcion: string; unidad: string };
const VACIO: Datos = { descripcion: "", unidad: "" };

interface DialogoNuevoApuProps {
  abierto: boolean;
  onClose: () => void;
  presupuestoId: string;
  proyectoId: string;
  onCreate: (apuId: string) => void;
}

export function DialogoNuevoApu({
  abierto,
  onClose,
  presupuestoId,
  proyectoId,
  onCreate,
}: DialogoNuevoApuProps) {
  const crear = useCrearApu(presupuestoId);
  const [codigo, setCodigo] = useState("");
  // Cada pestaña guarda lo suyo: lo que rellena una plantilla no aparece en «Desde cero».
  const [modo, setModo] = useState<Modo>("cero");
  const [datos, setDatos] = useState<Record<Modo, Datos>>({ cero: VACIO, plantilla: VACIO });
  const [plantillaId, setPlantillaId] = useState<string | null>(null);
  const [codigoError, setCodigoError] = useState<string | null>(null);

  const { descripcion, unidad } = datos[modo];
  const cambiar = (cambios: Partial<Datos>) =>
    setDatos((antes) => ({ ...antes, [modo]: { ...antes[modo], ...cambios } }));

  const { data: parametros } = useParametros(proyectoId);

  const modoAuto = parametros?.modoCodigoRubro === "AUTOGENERADO";

  const handleCrear = async () => {
    setCodigoError(null);
    try {
      const result = await crear.mutateAsync({
        codigo,
        descripcion,
        unidad,
        plantillaId: (modo === "plantilla" && plantillaId) || undefined,
      });
      const advertencias = result.advertencias ?? [];
      const aviso = avisoDePlantillas([
        {
          plantillaNombre: `Plantilla aplicada con ${advertencias.length} advertencia(s)`,
          advertencias,
        },
      ]);
      if (aviso) {
        toast.warning(aviso.titulo, {
          description: aviso.descripcion,
          classNames: CLASES_AVISO,
          duration: Infinity,
          closeButton: true,
        });
      }
      onCreate(result.id);
    } catch (e) {
      if (e instanceof ApiError && e.is("codigo-duplicado")) {
        setCodigoError("El código ya existe");
      } else {
        console.error("[DialogoNuevoApu] Error al crear APU:", e);
        toast.error("Error al crear APU", {
          description: e instanceof ApiError ? e.problem.mensaje : String(e),
        });
      }
    }
  };

  return (
    <Dialog open={abierto} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Nuevo APU</DialogTitle>
        </DialogHeader>

        <Tabs value={modo} onValueChange={(valor) => setModo(valor as Modo)}>
          <TabsList>
            <TabsTrigger value="cero">Desde cero</TabsTrigger>
            <TabsTrigger value="plantilla">Desde plantilla</TabsTrigger>
          </TabsList>

          <TabsContent value="cero" className="space-y-3 pt-3">
            <div className="space-y-1">
              <Label htmlFor="codigo">Código</Label>
              <Input
                id="codigo"
                value={codigo}
                onChange={(e) => {
                  setCodigo(e.target.value);
                  setCodigoError(null);
                }}
                disabled={modoAuto}
                placeholder={modoAuto ? "Generado automáticamente" : "Ej: APU-005"}
              />
              {codigoError && <p className="text-xs text-destructive">{codigoError}</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="descripcion">Descripción</Label>
              <Input
                id="descripcion"
                value={descripcion}
                onChange={(e) => cambiar({ descripcion: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="unidad">Unidad</Label>
              <Input
                id="unidad"
                value={unidad}
                onChange={(e) => cambiar({ unidad: e.target.value })}
              />
            </div>
          </TabsContent>

          <TabsContent value="plantilla" className="space-y-3 pt-3">
            <SelectorPlantilla
              activaId={plantillaId}
              onElegir={(plantilla) => {
                setPlantillaId(plantilla.id);
                // Las del sistema no traen descripción aparte: su nombre es el del APU.
                cambiar({
                  descripcion: plantilla.descripcionRubro || plantilla.nombre,
                  unidad: plantilla.unidad ?? "",
                });
              }}
            />
            <div className="space-y-1">
              <Label htmlFor="plantilla-descripcion">Descripción</Label>
              <Input
                id="plantilla-descripcion"
                value={descripcion}
                onChange={(e) => cambiar({ descripcion: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="plantilla-unidad">Unidad</Label>
              <Input
                id="plantilla-unidad"
                value={unidad}
                onChange={(e) => cambiar({ unidad: e.target.value })}
              />
            </div>
            {plantillaId && (
              <p className="text-xs text-advertencia-texto">
                Los valores son referenciales y deben revisarse
              </p>
            )}
          </TabsContent>
        </Tabs>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={handleCrear} disabled={crear.isPending}>
            {crear.isPending ? <Spinner /> : null}
            Crear APU
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Aparte del diálogo para que la búsqueda empiece al abrir la pestaña, no al entrar en la lista de APUs. */
function SelectorPlantilla({
  activaId,
  onElegir,
}: {
  activaId: string | null;
  onElegir: (plantilla: PlantillaApuResumenResponse) => void;
}) {
  const buscador = useBuscadorPlantillas();
  return (
    <>
      <BuscadorFiltrosPlantillas buscador={buscador} />
      <div className="grid h-[min(16rem,35vh)]">
        <ListaPlantillas buscador={buscador} activaId={activaId} onActivar={onElegir} />
      </div>
    </>
  );
}
