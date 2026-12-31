import type { RefObject } from "react";
import { ChevronDownIcon, ChevronUpIcon, SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function resultado(total: number, posicion: number) {
  if (total === 0) return "Sin coincidencias";
  if (posicion >= 0) return `${posicion + 1} de ${total}`;
  return total === 1 ? "1 coincidencia" : `${total} coincidencias`;
}

/**
 * Buscador del Gantt: no filtra, salta de una coincidencia a otra. Enter va a
 * la siguiente y Mayús+Enter, a la anterior.
 */
export function BuscadorGantt({
  campo,
  texto,
  onTexto,
  total,
  posicion,
  onIr,
}: {
  campo: RefObject<HTMLInputElement | null>;
  texto: string;
  onTexto: (texto: string) => void;
  total: number;
  /** Posición de la coincidencia en la que se está, o -1. */
  posicion: number;
  onIr: (paso: 1 | -1) => void;
}) {
  return (
    <search className="flex items-center gap-1">
      <div className="relative min-w-0 flex-1 sm:max-w-64">
        <SearchIcon
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          ref={campo}
          type="search"
          aria-label="Buscar en el Gantt"
          placeholder="Buscar…"
          value={texto}
          onChange={(event) => onTexto(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            onIr(event.shiftKey ? -1 : 1);
          }}
          className="h-8 pl-7"
        />
      </div>
      <output className="px-1 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
        {texto.trim() && resultado(total, posicion)}
      </output>
      {total > 0 && (
        <>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Coincidencia anterior"
            onClick={() => onIr(-1)}
          >
            <ChevronUpIcon />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Coincidencia siguiente"
            onClick={() => onIr(1)}
          >
            <ChevronDownIcon />
          </Button>
        </>
      )}
    </search>
  );
}
