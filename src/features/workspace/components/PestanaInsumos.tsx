import { Fragment, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PencilIcon } from "lucide-react";
import { getApu } from "@/api/apus";
import { qk } from "@/api/queryKeys";
import type { ApuDetalleResponse, ApuResponse, InsumoResponse } from "@/api/contract";
import { DialogoInsumo } from "@/features/insumos/components/DialogoInsumo";
import { destinoProyecto } from "@/features/insumos/destino";
import { getInsumo } from "@/features/insumos/hooks/useInsumoUsos";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { formatearMoneda } from "@/lib/decimal";
import { notificarError } from "@/lib/manejoErrores";
import { COSTO_TOTAL } from "@/lib/redondeo";
import { mensajeCarga } from "../error";
import { EstadoVacio } from "@/components/comunes/EstadoVacio";

const ORDEN_SECCIONES: readonly ApuResponse["secciones"][number]["tipo"][] = [
  "EQUIPO",
  "MANO_OBRA",
  "MATERIAL",
  "TRANSPORTE",
];

const etiquetas: Record<(typeof ORDEN_SECCIONES)[number], string> = {
  EQUIPO: "Equipo",
  MANO_OBRA: "Mano de obra",
  MATERIAL: "Material",
  TRANSPORTE: "Transporte",
};

function Origen({ detalle }: { detalle: ApuDetalleResponse }) {
  if (detalle.esHerramientaMenor) return <span className="text-muted-foreground">Calculado</span>;
  if (!detalle.insumoId) return <Badge variant="outline">Pendiente</Badge>;
  return detalle.precioHeredado ? (
    <span className="text-muted-foreground">Heredado</span>
  ) : (
    <Badge
      variant="outline"
      className="border-advertencia/30 bg-advertencia/15 text-advertencia-texto"
    >
      Manual
    </Badge>
  );
}

export function PestanaInsumos({
  apuId,
  proyectoId,
  presupuestoId,
}: {
  apuId: string | null;
  proyectoId: string;
  presupuestoId?: string;
}) {
  const query = useQuery({
    queryKey: presupuestoId ? qk.apuWorkspace(presupuestoId, apuId ?? "") : qk.apu(apuId ?? ""),
    queryFn: () => getApu(apuId!),
    enabled: Boolean(apuId),
  });

  const [abriendo, setAbriendo] = useState<string | null>(null);
  const [insumo, setInsumo] = useState<InsumoResponse | null>(null);

  // Se pide al abrir: la fila del APU no trae el código ni el precio de la base.
  const editar = async (insumoId: string) => {
    if (abriendo) return;
    setAbriendo(insumoId);
    try {
      setInsumo(await getInsumo(proyectoId, insumoId));
    } catch (e) {
      notificarError(e, "No se pudo abrir el insumo");
    } finally {
      setAbriendo(null);
    }
  };

  if (!apuId) {
    return (
      <EstadoVacio
        titulo="Selecciona un APU"
        descripcion="Selecciona un rubro del presupuesto para consultar sus insumos."
      />
    );
  }
  if (query.isPending) {
    return (
      <output aria-busy="true" className="block p-3">
        Cargando insumos…
      </output>
    );
  }
  if (query.isError && !query.data) {
    return (
      <div className="space-y-2 p-3">
        <p role="alert">{mensajeCarga(query.error, "los insumos")}</p>
        <button type="button" onClick={() => query.refetch()} className="underline">
          Reintentar
        </button>
      </div>
    );
  }
  if (!query.data) {
    return (
      <EstadoVacio
        titulo="APU no disponible"
        descripcion="No se encontró información para este rubro."
      />
    );
  }

  const secciones = query.data.secciones.toSorted((a, b) => {
    const ordenA = ORDEN_SECCIONES.indexOf(a.tipo);
    const ordenB = ORDEN_SECCIONES.indexOf(b.tipo);
    return ordenA - ordenB || a.orden - b.orden;
  });
  const conFilas = secciones.filter((s) => s.detalles.length > 0);

  if (!conFilas.length) {
    return (
      <EstadoVacio
        titulo="Este APU no tiene insumos asociados"
        descripcion="No hay detalles de insumos para mostrar."
      />
    );
  }

  return (
    <div className="min-w-0 overflow-x-auto p-3 text-sm" aria-busy={query.isFetching}>
      {query.isError && <p role="alert">{mensajeCarga(query.error, "los insumos")}</p>}
      <table className="w-full table-auto text-left text-xs">
        <caption className="sr-only">Insumos asociados al APU {query.data.codigo}</caption>
        <thead>
          <tr className="border-b text-muted-foreground">
            <th scope="col" className="px-1 py-1 font-medium">
              Descripción
            </th>
            <th scope="col" className="px-1 py-1 font-medium">
              Unidad
            </th>
            <th scope="col" className="px-1 py-1 text-right font-medium">
              Cantidad
            </th>
            <th scope="col" className="px-1 py-1 text-right font-medium">
              Precio
            </th>
            <th scope="col" className="px-1 py-1 font-medium">
              Origen
            </th>
            <th scope="col">
              <span className="sr-only">Editar</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {conFilas.map((seccion) => (
            <Fragment key={seccion.tipo}>
              <tr className="border-b bg-muted/50">
                <th scope="colgroup" colSpan={6} className="px-1 py-1 font-medium">
                  {etiquetas[seccion.tipo]}
                </th>
              </tr>
              {seccion.detalles
                .toSorted((a, b) => a.orden - b.orden)
                .map((detalle) => (
                  <tr key={detalle.id} className="h-8 border-b last:border-b-0">
                    <td className="px-1 py-1 wrap-anywhere">{detalle.descripcion}</td>
                    <td className="w-px px-1 py-1 whitespace-nowrap">{detalle.unidad ?? "—"}</td>
                    <td className="num w-px px-1 py-1 whitespace-nowrap">
                      {detalle.cantidad ?? "—"}
                    </td>
                    <td className="num w-px px-1 py-1 whitespace-nowrap">
                      {detalle.precioEfectivo == null
                        ? "—"
                        : formatearMoneda(detalle.precioEfectivo, COSTO_TOTAL)}
                    </td>
                    <td className="w-px px-1 py-1 whitespace-nowrap">
                      <Origen detalle={detalle} />
                    </td>
                    <td className="w-px py-1">
                      {detalle.insumoId && (
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          aria-label={`Editar insumo ${detalle.descripcion}`}
                          title="Editar el insumo en todo el proyecto"
                          onClick={() => void editar(detalle.insumoId!)}
                        >
                          {abriendo === detalle.insumoId ? (
                            <Spinner className="size-3" />
                          ) : (
                            <PencilIcon className="size-3" />
                          )}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
            </Fragment>
          ))}
        </tbody>
      </table>
      {insumo && (
        <DialogoInsumo
          abierto
          onClose={() => setInsumo(null)}
          destino={destinoProyecto(proyectoId)}
          insumo={insumo}
          apuId={apuId}
        />
      )}
    </div>
  );
}
