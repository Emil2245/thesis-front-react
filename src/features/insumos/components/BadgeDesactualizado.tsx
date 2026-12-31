import type { InsumoResponse } from "@/api/contract";
import { Badge } from "@/components/ui/badge";
import { formatearMes } from "@/lib/fecha";

/** Un precio antiguo, con el mes desde el que rige: la fecha dice más que la palabra. */
export function BadgeDesactualizado({
  insumo,
}: {
  insumo: Pick<InsumoResponse, "desactualizado" | "fechaActualizacion">;
}) {
  if (!insumo.desactualizado) return null;
  return (
    <Badge
      variant="outline"
      className="text-advertencia-texto border-advertencia/30"
      title="Desactualizado: tiene más de tres meses"
    >
      Precio de {formatearMes(insumo.fechaActualizacion)}
    </Badge>
  );
}
