import { useState } from "react";
import type { InsumoBusquedaResponse, SeccionTipo } from "@/api/contract";
import { useBusquedaParaApu } from "../hooks/useBusquedaParaApu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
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
import { formatearMoneda } from "@/lib/decimal";

interface SelectorInsumoProps {
  abierto: boolean;
  onClose: () => void;
  onRestaurarFoco?: () => void;
  proyectoId: string;
  tipo: SeccionTipo;
  onSeleccionar: (
    sel: { seccionTipo: SeccionTipo; insumoId: string },
    insumo: InsumoBusquedaResponse,
  ) => void;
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

  const { data, isPending } = useBusquedaParaApu({
    proyectoId,
    fuente,
    q: q || undefined,
  });
  const resultados = data?.contenido ?? [];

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
                onClick={() => {
                  // La sección es la del grid que abrió el selector; el backend
                  // la exige (@NotNull) para saber en qué bloque cae la fila.
                  onSeleccionar({ seccionTipo: tipo, insumoId: r.id }, r);
                  onClose();
                }}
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
      </DialogContent>
    </Dialog>
  );
}
