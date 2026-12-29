import { AlertTriangle, XCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { RubroRefResponse, ValidacionPresupuestoResponse } from "@/api/contract";
import { compararItem } from "@/lib/ordenItem";

const MAXIMO = 10;

/** Los códigos de los primeros, en el orden del presupuesto: pueden ser cientos. */
function primeros(rubros: RubroRefResponse[]) {
  const items = rubros.map((r) => r.item).toSorted(compararItem);
  const resto = items.length - MAXIMO;
  return items.slice(0, MAXIMO).join(", ") + (resto > 0 ? ` y ${resto} más` : "");
}

interface BannerIntegridadProps {
  data?: ValidacionPresupuestoResponse;
  isLoading: boolean;
}

export function BannerIntegridad({ data, isLoading }: BannerIntegridadProps) {
  if (isLoading || !data) return null;
  if (data.exportable) return null;

  const total =
    data.itemsPuCero.length +
    data.itemsCantidadCero.length +
    data.itemsSinActividad.length +
    data.itemsConFilasPendientes.length;

  return (
    <Alert variant="destructive">
      <AlertTriangle className="size-4" />
      <AlertTitle>
        El presupuesto no es exportable ({total} incidencia{total !== 1 ? "s" : ""})
      </AlertTitle>
      <AlertDescription>
        <ul className="mt-2 space-y-1 text-sm">
          {data.itemsPuCero.length > 0 && (
            <li className="flex items-center gap-2">
              <Tooltip>
                <TooltipTrigger>
                  <XCircle className="size-3.5 text-destructive" />
                </TooltipTrigger>
                <TooltipContent>Precio unitario cero</TooltipContent>
              </Tooltip>
              <span>
                {data.itemsPuCero.length} rubro{data.itemsPuCero.length > 1 ? "s" : ""} con precio
                unitario cero: {primeros(data.itemsPuCero)}
              </span>
            </li>
          )}
          {data.itemsCantidadCero.length > 0 && (
            <li className="flex items-center gap-2">
              <Tooltip>
                <TooltipTrigger>
                  <XCircle className="size-3.5 text-destructive" />
                </TooltipTrigger>
                <TooltipContent>Cantidad cero</TooltipContent>
              </Tooltip>
              <span>
                {data.itemsCantidadCero.length} rubro{data.itemsCantidadCero.length > 1 ? "s" : ""}{" "}
                con cantidad cero: {primeros(data.itemsCantidadCero)}
              </span>
            </li>
          )}
          {data.itemsSinActividad.length > 0 && (
            <li className="flex items-center gap-2">
              <Tooltip>
                <TooltipTrigger>
                  <XCircle className="size-3.5 text-destructive" />
                </TooltipTrigger>
                <TooltipContent>Sin actividad en cronograma</TooltipContent>
              </Tooltip>
              <span>
                {data.itemsSinActividad.length} rubro{data.itemsSinActividad.length > 1 ? "s" : ""}{" "}
                sin actividad: {primeros(data.itemsSinActividad)}
              </span>
            </li>
          )}
          {data.itemsConFilasPendientes.length > 0 && (
            <li className="flex items-center gap-2">
              <Tooltip>
                <TooltipTrigger>
                  <XCircle className="size-3.5 text-destructive" />
                </TooltipTrigger>
                <TooltipContent>Filas de APU sin insumo y con precio 0</TooltipContent>
              </Tooltip>
              <span>
                {data.itemsConFilasPendientes.length} rubro
                {data.itemsConFilasPendientes.length > 1 ? "s" : ""} con filas de APU sin insumo y
                con precio 0: {primeros(data.itemsConFilasPendientes)}
              </span>
            </li>
          )}
        </ul>
      </AlertDescription>
    </Alert>
  );
}
