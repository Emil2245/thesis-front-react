import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { formatearPuntosPorcentaje } from "@/lib/decimal";
import type {
  ActividadCronogramaResponse,
  PerdidaAvanceResponse,
  UnidadTiempo,
} from "@/api/contract";
import { textoCambioUnidad } from "../textoCambioUnidad";

interface DialogoConfirmarReduccionProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  /** Lo que viaja en el 409 `configuracion-cronograma-requiere-confirmacion`: solo lo que se borra. */
  perdidas: PerdidaAvanceResponse[];
  /** Solo si cambia: también se confirma, aunque no borre nada. */
  cambioUnidad?: { actual: UnidadTiempo; nueva: UnidadTiempo };
  actividades: ActividadCronogramaResponse[];
}

export function DialogoConfirmarReduccion({
  open,
  onOpenChange,
  onConfirm,
  perdidas,
  cambioUnidad,
  actividades,
}: DialogoConfirmarReduccionProps) {
  const itemDe = (actividadId: string) =>
    actividades.find((a) => a.id === actividadId)?.item ?? actividadId;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Confirmar cambio de plazo</DialogTitle>
        </DialogHeader>
        {cambioUnidad && (
          <p className="text-sm text-muted-foreground">
            {perdidas.length === 0 && "No se borra ningún avance. "}
            {textoCambioUnidad(cambioUnidad.actual, cambioUnidad.nueva)}
          </p>
        )}
        {perdidas.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Estos avances quedan fuera del nuevo plazo y se borrarán:
          </p>
        )}
        {/* El único sitio donde el usuario ve QUÉ va a perder. Antes se leía
            `periodosAfectados`, un campo que el backend no manda, y la lista
            salía siempre vacía. */}
        {perdidas.length > 0 && (
          <div className="max-h-64 overflow-y-auto border rounded-md">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left px-3 py-2 font-medium">Actividad</th>
                  <th className="text-right px-3 py-2 font-medium">Período</th>
                  <th className="text-right px-3 py-2 font-medium">Avance</th>
                </tr>
              </thead>
              <tbody>
                {perdidas.map((p) => (
                  <tr key={`${p.actividadId}-${p.periodo}`} className="border-b last:border-b-0">
                    <td className="px-3 py-1.5 font-mono text-xs">{itemDe(p.actividadId)}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{p.periodo}</td>
                    <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                      {formatearPuntosPorcentaje(p.valor)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button variant={perdidas.length > 0 ? "destructive" : "default"} onClick={onConfirm}>
            Confirmar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
