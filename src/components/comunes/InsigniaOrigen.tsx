import type { OrigenPlantilla } from "@/api/contract";
import { Badge } from "@/components/ui/badge";

/**
 * Origen de una base o plantilla. En UI las bases `CENTRAL` se etiquetan
 * «Sistema»: mismo modelo que las plantillas `SISTEMA` (sin dueño, las
 * gestiona SUPER_ADMIN, el usuario sólo las lee o las copia). No se renombra
 * `CENTRAL` en el contrato.
 */
export function InsigniaOrigen({ tipo }: { tipo: "SISTEMA" | "CENTRAL" | "PERSONAL" }) {
  return tipo === "PERSONAL" ? (
    <Badge variant="outline">Personal</Badge>
  ) : (
    <Badge variant="secondary">Sistema</Badge>
  );
}

/** La obra de la que sale una plantilla del sistema; el proceso y el APU, al pasar el ratón. */
export function ObraDeOrigen({ origen }: { origen: OrigenPlantilla }) {
  return (
    <span
      className="text-xs text-muted-foreground"
      title={`Proceso ${origen.proceso}, APU ${origen.apu}`}
    >
      {origen.proyecto}
    </span>
  );
}
