import { useState } from "react";
import type { InsumoBusquedaResponse, SeccionTipo, UsarPrecio } from "@/api/contract";
import { useBusquedaParaApu } from "../hooks/useBusquedaParaApu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SearchIcon } from "lucide-react";
import { ESCALA_DINERO, formatearMoneda } from "@/lib/decimal";

export interface SeleccionInsumo {
  seccionTipo: SeccionTipo;
  insumoId: string;
  /** Solo si el proyecto ya tenía ese código con otro precio o unidad. */
  usarPrecio?: UsarPrecio;
}

interface SelectorInsumoProps {
  abierto: boolean;
  onClose: () => void;
  onRestaurarFoco?: () => void;
  proyectoId: string;
  tipo: SeccionTipo;
  onSeleccionar: (sel: SeleccionInsumo, insumo: InsumoBusquedaResponse) => void;
}

const mismaUnidad = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** El backend reutiliza el insumo del proyecto si el código coincide; si difiere, decide el usuario. */
function difiereDelProyecto({ enProyecto, precioUnitario, unidad }: InsumoBusquedaResponse) {
  return (
    enProyecto !== undefined &&
    (enProyecto.precioUnitario !== precioUnitario || !mismaUnidad(enProyecto.unidad, unidad))
  );
}

/** Con 2 decimales, salvo que así los dos precios parezcan el mismo. */
function formatearDistintos(a: number, b: number): [string, string] {
  const dp = formatearMoneda(a) === formatearMoneda(b) ? ESCALA_DINERO : 2;
  return [formatearMoneda(a, dp), formatearMoneda(b, dp)];
}

export function SelectorInsumo({
  abierto,
  onClose,
  onRestaurarFoco,
  proyectoId,
  tipo,
  onSeleccionar,
}: SelectorInsumoProps) {
  const [fuente, setFuente] = useState("LOCAL");
  const [q, setQ] = useState("");
  const [porDecidir, setPorDecidir] = useState<InsumoBusquedaResponse | null>(null);

  const { data, isPending } = useBusquedaParaApu({
    proyectoId,
    fuente,
    q: q || undefined,
  });
  const resultados = data?.contenido ?? [];

  const elegir = (insumo: InsumoBusquedaResponse, usarPrecio?: UsarPrecio) => {
    // La sección es la del grid que abrió el selector; el backend
    // la exige (@NotNull) para saber en qué bloque cae la fila.
    onSeleccionar(
      { seccionTipo: tipo, insumoId: insumo.id, ...(usarPrecio ? { usarPrecio } : {}) },
      insumo,
    );
    onClose();
  };

  return (
    <Dialog open={abierto} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        onCloseAutoFocus={(event) => {
          if (onRestaurarFoco) {
            event.preventDefault();
            onRestaurarFoco();
          }
        }}
        className="sm:max-w-lg"
      >
        {porDecidir?.enProyecto ? (
          <DecidirPrecio
            insumo={porDecidir}
            enProyecto={porDecidir.enProyecto}
            onElegir={(usarPrecio) => elegir(porDecidir, usarPrecio)}
            onVolver={() => setPorDecidir(null)}
          />
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Seleccionar insumo</DialogTitle>
            </DialogHeader>

            <div className="space-y-3">
              <div className="flex gap-2">
                <Select value={fuente} onValueChange={setFuente}>
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="LOCAL">Local</SelectItem>
                    <SelectItem value="CENTRAL">Central</SelectItem>
                    <SelectItem value="COMBINADA">Combinada</SelectItem>
                  </SelectContent>
                </Select>
                <div className="relative flex-1">
                  <SearchIcon className="absolute left-2 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    className="pl-8"
                    placeholder="Buscar insumo…"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                  />
                </div>
              </div>

              <div className="max-h-60 space-y-1 overflow-y-auto">
                {isPending && <p className="text-sm text-muted-foreground">Buscando…</p>}
                {resultados?.length === 0 && (
                  <p className="text-sm text-muted-foreground">Sin resultados</p>
                )}
                {resultados?.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted"
                    onClick={() => (difiereDelProyecto(r) ? setPorDecidir(r) : elegir(r))}
                  >
                    <div className="flex flex-col">
                      <span className="font-medium">
                        {r.codigo} — {r.descripcion}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {r.unidad} · {formatearMoneda(r.precioUnitario)}
                      </span>
                    </div>
                    {/* De dónde sale este precio (N04 §A9): `fuente` da el nivel y
                    `baseNombre` la base concreta. Son dos datos distintos, así
                    que son dos etiquetas: enseñar el nombre de la base *en vez*
                    del nivel dejaba al usuario sin saber si era central o suya.
                    El backend emite "PROYECTO" para la base local; comparar
                    contra "LOCAL" mandaba todas las filas a la rama Central. */}
                    <div className="flex shrink-0 items-center gap-1">
                      <Badge variant={r.fuente === "PROYECTO" ? "secondary" : "outline"}>
                        {r.fuente === "PROYECTO" ? "Local" : "Central"}
                      </Badge>
                      {/* Sin nombre no hay etiqueta: un valor por defecto aquí sería
                      el nivel repetido haciéndose pasar por nombre de base. */}
                      {r.baseNombre && (
                        <Badge variant="outline" className="text-xs" title="Base de origen">
                          {r.baseNombre}
                        </Badge>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <DialogFooter showCloseButton />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface DecidirPrecioProps {
  insumo: InsumoBusquedaResponse;
  enProyecto: NonNullable<InsumoBusquedaResponse["enProyecto"]>;
  onElegir: (usarPrecio: UsarPrecio) => void;
  onVolver: () => void;
}

function DecidirPrecio({ insumo, enProyecto, onElegir, onVolver }: DecidirPrecioProps) {
  const [delProyecto, elegido] = formatearDistintos(
    enProyecto.precioUnitario,
    insumo.precioUnitario,
  );
  const comparable = mismaUnidad(enProyecto.unidad, insumo.unidad);

  return (
    <>
      <DialogHeader>
        <DialogTitle>El proyecto ya tiene {insumo.codigo}</DialogTitle>
        <DialogDescription>
          {comparable
            ? "Su precio es distinto del que eligió. Indique cuál usar en esta fila."
            : "Está en otra unidad, así que aquí solo puede usarse el del proyecto. Para usar el otro, créelo en el proyecto con otro código."}
        </DialogDescription>
      </DialogHeader>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-md border p-3">
          <dt className="text-muted-foreground">En el proyecto</dt>
          <dd className="font-medium">
            {delProyecto} / {enProyecto.unidad}
          </dd>
        </div>
        <div className="rounded-md border p-3">
          <dt className="text-muted-foreground">El que eligió</dt>
          <dd className="font-medium">
            {elegido} / {insumo.unidad}
          </dd>
        </div>
      </dl>
      {comparable && (
        <p className="text-xs text-muted-foreground">
          Usar el que eligió cambia solo esta fila; el precio del proyecto se mantiene.
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onVolver}>
          Volver
        </Button>
        <Button
          type="button"
          variant={comparable ? "outline" : "default"}
          onClick={() => onElegir("PROYECTO")}
        >
          Usar el del proyecto
        </Button>
        {comparable && (
          <Button type="button" onClick={() => onElegir("ELEGIDO")}>
            Usar el que elegí
          </Button>
        )}
      </DialogFooter>
    </>
  );
}
