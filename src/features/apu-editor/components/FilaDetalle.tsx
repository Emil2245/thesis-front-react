import type { DragEvent, ReactElement } from "react";
import type { ReglaRedondeo, SeccionTipo } from "@/api/contract";
import type { FilaEditor } from "../hooks/useApuEditor";
import { CeldaEditable } from "./CeldaEditable";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GripVerticalIcon, InfoIcon, MoreHorizontalIcon, RotateCcwIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { ayudaPrecioExacto, formatearMoneda, precioParaCampo } from "@/lib/decimal";
import { decimalesDe } from "@/lib/redondeo";
import { cn } from "@/lib/utils";

const ASA =
  "inline-flex size-5 shrink-0 cursor-grab items-center justify-center rounded text-muted-foreground/60 hover:bg-muted hover:text-foreground active:cursor-grabbing";

interface FilaDetalleProps {
  fila: FilaEditor;
  regla?: ReglaRedondeo;
  muestraRendimiento: boolean;
  onEditarCelda: (
    detalleId: string,
    campo: "cantidad" | "rendimiento" | "precioOverride",
    valor: string,
  ) => Promise<void>;
  onRestaurarHerencia: (detalleId: string) => Promise<void>;
  onEliminarFila: (detalleId: string) => Promise<void>;
  onReordenarFila: (detalleId: string, nuevoOrden: number) => Promise<void>;
  seccionTipo: SeccionTipo;
  indice: number;
  totalFilas: number;
}

export function FilaDetalle({
  fila,
  regla,
  muestraRendimiento,
  onEditarCelda,
  onRestaurarHerencia,
  onEliminarFila,
  onReordenarFila,
  seccionTipo,
  indice,
  totalFilas,
}: FilaDetalleProps) {
  const { detalle, protegida, heredado, estado } = fila;
  const esPrimera = indice === 0;
  const esUltima = indice === totalFilas - 1;

  const iniciarArrastre = (event: DragEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData(
      "text/plain",
      JSON.stringify({ detalleId: detalle.id, seccionTipo, indice }),
    );
  };

  const arrastrarSobre = (event: DragEvent<HTMLTableRowElement>) => {
    if (event.dataTransfer.types.includes("text/plain")) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
    }
  };

  const soltar = (event: DragEvent<HTMLTableRowElement>) => {
    event.preventDefault();
    const raw = event.dataTransfer.getData("text/plain");
    if (!raw) return;

    try {
      const payload = JSON.parse(raw) as {
        detalleId?: string;
        seccionTipo?: SeccionTipo;
        indice?: number;
      };
      if (
        payload.detalleId === undefined ||
        payload.seccionTipo !== seccionTipo ||
        payload.indice === undefined ||
        payload.detalleId === detalle.id
      )
        return;

      const after =
        event.clientY >=
        event.currentTarget.getBoundingClientRect().top +
          event.currentTarget.getBoundingClientRect().height / 2;
      const indiceInsercion = indice + (after ? 1 : 0);
      const indiceFinal = payload.indice < indiceInsercion ? indiceInsercion - 1 : indiceInsercion;
      if (indiceFinal !== payload.indice) {
        void onReordenarFila(payload.detalleId, indiceFinal + 1);
      }
    } catch {
      // Ignore drops that did not originate from an APU detail handle.
    }
  };

  // Las mismas acciones con clic derecho y en el botón de la fila, que es la vía
  // para el teclado y las pantallas táctiles.
  const acciones = [
    {
      texto: "Subir fila",
      inactiva: esPrimera,
      hacer: () => void onReordenarFila(detalle.id, detalle.orden - 1),
    },
    {
      texto: "Bajar fila",
      inactiva: esUltima,
      hacer: () => void onReordenarFila(detalle.id, detalle.orden + 1),
    },
    ...(protegida
      ? []
      : [
          {
            texto: "Eliminar fila",
            inactiva: false,
            destructiva: true,
            hacer: () => void onEliminarFila(detalle.id),
          },
        ]),
  ] satisfies { texto: string; inactiva: boolean; destructiva?: boolean; hacer: () => void }[];

  const envolverFila = (row: ReactElement) => (
    <ContextMenu key={detalle.id}>
      <ContextMenuTrigger asChild>{row}</ContextMenuTrigger>
      <ContextMenuContent>
        {acciones.map((a) => (
          <ContextMenuItem
            key={a.texto}
            disabled={a.inactiva}
            variant={a.destructiva ? "destructive" : "default"}
            onSelect={a.hacer}
          >
            {a.texto}
          </ContextMenuItem>
        ))}
      </ContextMenuContent>
    </ContextMenu>
  );

  const botonAcciones = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={`Acciones de ${detalle.descripcion}`}
          className="text-muted-foreground"
        >
          <MoreHorizontalIcon className="size-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {acciones.map((a) => (
          <DropdownMenuItem
            key={a.texto}
            disabled={a.inactiva}
            variant={a.destructiva ? "destructive" : "default"}
            onSelect={a.hacer}
          >
            {a.texto}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  if (protegida) {
    return (
      <TooltipProvider>
        {envolverFila(
          <tr
            className="h-9 border-b text-muted-foreground last:border-0"
            onDragOver={arrastrarSobre}
            onDrop={soltar}
          >
            <td className="px-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  draggable
                  aria-label={`Arrastrar ${detalle.descripcion}`}
                  title="Arrastrar para mover"
                  onDragStart={iniciarArrastre}
                  className={ASA}
                >
                  <GripVerticalIcon aria-hidden className="size-3.5" />
                </button>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="inline-flex items-center gap-1">
                      {detalle.descripcion}
                      <InfoIcon aria-hidden className="size-3 shrink-0" />
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>
                    Se calcula sola: % de herramienta menor × subtotal de mano de obra. El % se
                    cambia junto a los totales.
                  </TooltipContent>
                </Tooltip>
              </div>
            </td>
            {/* Cantidad, precio y rendimiento no existen en esta fila. */}
            <td colSpan={muestraRendimiento ? 5 : 3} />
            <td className="px-2.5 num">
              {formatearMoneda(detalle.costo, decimalesDe(regla, "costoFila"))}
            </td>
            <td className="px-1">{botonAcciones}</td>
          </tr>,
        )}
      </TooltipProvider>
    );
  }

  const celdaPrecio = (
    <td className="px-1.5">
      <div className="flex items-center gap-0.5">
        <CeldaEditable
          value={detalle.precioEfectivo != null ? String(detalle.precioEfectivo) : null}
          texto={
            detalle.precioEfectivo != null ? precioParaCampo(detalle.precioEfectivo) : undefined
          }
          ayuda={ayudaPrecioExacto(detalle.precioEfectivo)}
          onCommit={(v) => onEditarCelda(detalle.id, "precioOverride", v)}
          editable
          propio={!heredado}
          mensajeError={fila.mensajesValidacion.precioOverride}
        />
        {/* El hueco se reserva siempre para que los campos queden alineados. */}
        <span className="w-6 shrink-0">
          {!heredado && (
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={`Usar el precio del insumo en ${detalle.descripcion}`}
              title="Precio manual, solo de este APU. Clic para volver al precio del insumo."
              onClick={() => void onRestaurarHerencia(detalle.id)}
            >
              <RotateCcwIcon className="size-3 text-advertencia-texto" />
            </Button>
          )}
        </span>
      </div>
    </td>
  );

  return envolverFila(
    <tr
      className={cn(
        "h-9 border-b last:border-0",
        estado === "error" && "bg-destructive/10",
        estado === "pendiente" && "opacity-70",
      )}
      onDragOver={arrastrarSobre}
      onDrop={soltar}
    >
      <td className="px-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            draggable
            aria-label={`Arrastrar ${detalle.descripcion}`}
            title="Arrastrar para mover"
            onDragStart={iniciarArrastre}
            className={ASA}
          >
            <GripVerticalIcon aria-hidden className="size-3.5" />
          </button>
          <span className="font-medium">{detalle.descripcion}</span>
          {detalle.insumoId == null && (
            <Badge variant="outline" className="text-amber-600 border-amber-300">
              Pendiente
            </Badge>
          )}
        </div>
      </td>
      <td className="px-2.5 text-muted-foreground">{detalle.unidad ?? "—"}</td>
      <td className="px-1.5">
        <CeldaEditable
          value={detalle.cantidad != null ? String(detalle.cantidad) : null}
          onCommit={(v) => onEditarCelda(detalle.id, "cantidad", v)}
          editable
          mensajeError={fila.mensajesValidacion.cantidad}
        />
      </td>
      {celdaPrecio}
      {/* Mismo orden que el formulario oficial: cantidad × tarifa = costo hora × rendimiento. */}
      {muestraRendimiento && (
        <>
          <td className="px-2.5 num text-muted-foreground">
            {detalle.costoHora != null
              ? formatearMoneda(detalle.costoHora, decimalesDe(regla, "costoHora"))
              : "—"}
          </td>
          <td className="px-1.5">
            <CeldaEditable
              value={detalle.rendimiento != null ? String(detalle.rendimiento) : null}
              onCommit={(v) => onEditarCelda(detalle.id, "rendimiento", v)}
              editable
              mensajeError={fila.mensajesValidacion.rendimiento}
            />
          </td>
        </>
      )}
      <td className="px-2.5 num font-medium">
        {formatearMoneda(detalle.costo, decimalesDe(regla, "costoFila"))}
      </td>
      <td className="px-1">{botonAcciones}</td>
    </tr>,
  );
}
