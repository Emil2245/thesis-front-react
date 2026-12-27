import type { ReglaRedondeo, SeccionTipo } from "@/api/contract";
import type { SeccionEditor } from "../hooks/useApuEditor";
import { FilaDetalle } from "./FilaDetalle";
import { TarjetaTabla } from "@/components/comunes/TarjetaTabla";
import { Button } from "@/components/ui/button";
import { formatearMoneda } from "@/lib/decimal";
import { decimalesDe } from "@/lib/redondeo";
import { PlusIcon } from "lucide-react";

const ETIQUETA_PRECIO: Record<SeccionTipo, string> = {
  EQUIPO: "Tarifa/hr",
  MANO_OBRA: "Jornal/hr",
  MATERIAL: "Precio",
  TRANSPORTE: "Tarifa",
};

interface GridSeccionProps {
  seccion: SeccionEditor;
  regla?: ReglaRedondeo;
  onEditarCelda: (
    detalleId: string,
    campo: "cantidad" | "rendimiento" | "precioOverride",
    valor: string,
  ) => Promise<void>;
  onRestaurarHerencia: (detalleId: string) => Promise<void>;
  onEliminarFila: (detalleId: string) => Promise<void>;
  onReordenarFila: (detalleId: string, nuevoOrden: number) => Promise<void>;
  /** Plan 074 §2: abre el selector de insumo restringido al tipo de la sección. */
  onAgregarInsumo: (seccionTipo: SeccionTipo) => void;
}

export function GridSeccion({
  seccion,
  regla,
  onEditarCelda,
  onRestaurarHerencia,
  onEliminarFila,
  onReordenarFila,
  onAgregarInsumo,
}: GridSeccionProps) {
  const vacia = seccion.filas.length === 0;

  return (
    <TarjetaTabla
      className={vacia ? "[&>div]:border-b-0" : undefined}
      titulo={
        <span className="flex items-center gap-2">
          <span
            aria-hidden
            className="inline-flex size-4.5 items-center justify-center rounded-sm bg-muted text-[11px] font-semibold text-muted-foreground"
          >
            {seccion.bloque}
          </span>
          {seccion.etiqueta}
        </span>
      }
      accion={
        <div className="flex items-center gap-3">
          <span className="num text-sm whitespace-nowrap text-muted-foreground">
            <span className="max-sm:sr-only">Subtotal </span>
            {formatearMoneda(seccion.subtotal, decimalesDe(regla, "subtotales"))}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onAgregarInsumo(seccion.tipo)}
            aria-label={`Agregar insumo a ${seccion.etiqueta}`}
          >
            <PlusIcon data-icon="inline-start" />
            <span className="max-sm:sr-only">Agregar insumo</span>
          </Button>
        </div>
      }
    >
      {/* Una sección vacía ocupa solo su título: el botón de agregar ya está ahí. */}
      {vacia ? null : (
        <div className="w-full overflow-x-auto">
          <table className="w-full text-xs">
            <caption className="sr-only">Detalle de {seccion.etiqueta}</caption>
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th scope="col" className="h-8 px-2.5 font-medium">
                  Insumo
                </th>
                <th scope="col" className="h-8 w-12 px-2.5 font-medium">
                  U
                </th>
                <th scope="col" className="num h-8 w-24 px-3.5 font-medium">
                  Cantidad
                </th>
                {/* El hueco de la derecha es el del botón que restaura el precio. */}
                <th scope="col" className="num h-8 w-30 pr-10 pl-2.5 font-medium">
                  {ETIQUETA_PRECIO[seccion.tipo]}
                </th>
                {seccion.muestraRendimiento && (
                  <>
                    <th scope="col" className="num h-8 w-20 px-2.5 font-medium whitespace-nowrap">
                      Costo hora
                    </th>
                    <th scope="col" className="num h-8 w-24 px-3.5 font-medium">
                      Rendimiento
                    </th>
                  </>
                )}
                <th scope="col" className="num h-8 w-20 px-2.5 font-medium">
                  Costo
                </th>
                <th scope="col" className="h-8 w-8 px-1">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {seccion.filas.map((fila, indice) => (
                <FilaDetalle
                  key={fila.detalle.id}
                  fila={fila}
                  regla={regla}
                  muestraRendimiento={seccion.muestraRendimiento}
                  onEditarCelda={onEditarCelda}
                  onRestaurarHerencia={onRestaurarHerencia}
                  onEliminarFila={onEliminarFila}
                  onReordenarFila={onReordenarFila}
                  seccionTipo={seccion.tipo}
                  indice={indice}
                  totalFilas={seccion.filas.length}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </TarjetaTabla>
  );
}
