import { Dot, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { formatearMoneda } from "@/lib/decimal";
import { decimalesDe } from "@/lib/redondeo";
import { cantidadParaCampo, leerCantidad } from "../cantidadRubro";
import type { ReglaRedondeo, RubroResponse } from "@/api/contract";

interface FilaRubroProps {
  rubro: RubroResponse;
  regla?: ReglaRedondeo;
  nivel: number;
  onEliminar: (rubroId: string) => void;
  onCantidadChange: (rubroId: string, cantidad: string) => void;
}

export function FilaRubro({ rubro, regla, nivel, onEliminar, onCantidadChange }: FilaRubroProps) {
  return (
    <div
      className={cn("flex items-center gap-2 border-b py-2 px-2 text-sm hover:bg-muted/30")}
      style={{ paddingLeft: `${nivel * 24 + 32}px` }}
    >
      <Dot className="size-4 shrink-0 text-muted-foreground" />
      <span className="min-w-[4rem] font-mono text-xs text-muted-foreground">{rubro.item}</span>
      <span className="w-20 text-xs font-mono text-muted-foreground truncate">{rubro.codigo}</span>
      <span className="w-0 min-w-40 flex-1 truncate">{rubro.descripcion}</span>
      <span className="w-16 text-xs text-right text-muted-foreground">{rubro.unidad}</span>
      <div className="w-24">
        <Input
          type="text"
          defaultValue={cantidadParaCampo(rubro.cantidad)}
          className="h-7 text-xs text-right"
          onBlur={(e) => {
            const lectura = leerCantidad(e.target.value, rubro.cantidad);
            if (lectura.estado === "nueva") {
              onCantidadChange(rubro.id, lectura.cantidad);
              return;
            }
            if (lectura.estado === "invalida") toast.error(lectura.mensaje);
            e.target.value = cantidadParaCampo(rubro.cantidad);
          }}
        />
      </div>
      <span className="w-28 text-right font-mono tabular-nums text-xs text-muted-foreground">
        {formatearMoneda(rubro.precioUnitario, decimalesDe(regla, "precioUnitario"))}
      </span>
      <span className="w-28 text-right font-mono tabular-nums text-xs font-semibold">
        {formatearMoneda(rubro.precioTotal, decimalesDe(regla, "renglon"))}
      </span>
      <div className="flex items-center gap-1 w-16 justify-end">
        <Button
          variant="ghost"
          size="icon"
          className="size-6 text-destructive"
          title="Eliminar rubro"
          onClick={() => onEliminar(rubro.id)}
        >
          <Trash2 className="size-3" />
        </Button>
      </div>
    </div>
  );
}
