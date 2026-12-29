import { XIcon } from "lucide-react";
import type { PlantillaApuResumenResponse } from "@/api/contract";
import { Button } from "@/components/ui/button";
import { etiquetaDePlantilla } from "./etiquetaDePlantilla";

/** Qué se va a agregar, aunque la búsqueda ya no lo muestre. Sin marcar ninguna, se agrega la que está abierta. */
export function PlantillasElegidas({
  elegidas,
  activa,
  sinCapitulos,
  onQuitar,
}: {
  elegidas: PlantillaApuResumenResponse[];
  activa: PlantillaApuResumenResponse | null;
  sinCapitulos: boolean;
  onQuitar: (id: string) => void;
}) {
  const n = elegidas.length;
  const resumen = sinCapitulos
    ? "Este presupuesto no tiene capítulos. Crea uno para poder agregar APUs."
    : n > 0
      ? `${n} ${n === 1 ? "plantilla elegida. Entrará" : "plantillas elegidas. Entrarán"} con cantidad 1; cámbiala en el presupuesto.`
      : activa
        ? `Se agregará «${etiquetaDePlantilla(activa)}» con cantidad 1; cámbiala en el presupuesto.`
        : "Marca las plantillas que quieras agregar. Entran con cantidad 1.";
  return (
    <div className="space-y-2">
      <p role="status" className="text-sm text-muted-foreground">
        {resumen}
      </p>
      {n > 0 && (
        <ul
          aria-label="Plantillas elegidas"
          className="flex max-h-20 flex-wrap gap-2 overflow-y-auto"
        >
          {elegidas.map((plantilla) => {
            const etiqueta = etiquetaDePlantilla(plantilla);
            return (
              <li
                key={plantilla.id}
                className="flex max-w-full items-center gap-1 rounded-md bg-muted pl-2 text-xs"
              >
                <span title={etiqueta} className="max-w-64 truncate">
                  {plantilla.nombre}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Quitar ${etiqueta}`}
                  onClick={() => onQuitar(plantilla.id)}
                >
                  <XIcon />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
