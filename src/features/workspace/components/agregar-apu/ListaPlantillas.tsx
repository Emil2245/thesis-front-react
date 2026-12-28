import { useRef } from "react";
import type { KeyboardEvent } from "react";

import type { PlantillaApuResumenResponse } from "@/api/contract";
import { ObraDeOrigen } from "@/components/comunes/InsigniaOrigen";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { BuscadorPlantillas } from "@/features/apu-editor/hooks/useBuscadorPlantillas";
import { cn } from "@/lib/utils";

interface ListaPlantillasProps {
  buscador: BuscadorPlantillas;
  activaId: string | null;
  onActivar: (plantilla: PlantillaApuResumenResponse) => void;
  /** Sin él se elige una sola, la activa: no hay casillas. */
  seleccion?: {
    ids: ReadonlySet<string>;
    onCambiar: (id: string, checked: boolean, ordenVisual: string[]) => void;
  };
}

export function ListaPlantillas({
  buscador,
  activaId,
  onActivar,
  seleccion,
}: ListaPlantillasProps) {
  const { plantillas, cargando, ocultarResultados, page, totalPaginas, cambiarPagina } = buscador;
  const filasRef = useRef<Array<HTMLButtonElement | null>>([]);
  const ordenVisual = plantillas.map((plantilla) => plantilla.id);
  // Tras buscar o pasar de página, la activa puede no estar en la lista: entonces el foco entra por la primera.
  const activaVisible = plantillas.some((plantilla) => plantilla.id === activaId);

  const navegar = (event: KeyboardEvent<HTMLButtonElement>, indice: number) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const siguiente = event.key === "ArrowDown" ? indice + 1 : indice - 1;
    const destino = plantillas[siguiente];
    if (destino) {
      filasRef.current[siguiente]?.focus();
      onActivar(destino);
    }
  };

  let estado: string | null = null;
  if (buscador.sinFuentes) estado = "Selecciona al menos una fuente.";
  else if (buscador.error) estado = "No se pudieron cargar las plantillas.";
  else if (cargando && plantillas.length === 0) estado = "Cargando plantillas…";
  else if (plantillas.length === 0) estado = buscador.mensajeVacio;

  return (
    <section
      aria-label="Plantillas disponibles"
      className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border"
    >
      <div
        key={page} // Cada página empieza arriba.
        aria-busy={cargando}
        className="relative min-h-0 flex-1 overflow-y-auto p-1"
      >
        {estado ? (
          <p className="grid min-h-44 place-items-center px-4 text-center text-sm text-muted-foreground">
            {estado}
          </p>
        ) : (
          <ul
            aria-label="Plantillas disponibles"
            className={cn("space-y-1", ocultarResultados && "invisible")}
            aria-hidden={ocultarResultados || undefined}
          >
            {plantillas.map((plantilla, indice) => {
              // Dos plantillas pueden llamarse igual: la obra de la que salen las distingue.
              const etiqueta = plantilla.origen
                ? `${plantilla.nombre} (${plantilla.origen.proyecto})`
                : plantilla.nombre;
              return (
                <li
                  key={plantilla.id}
                  className={cn(
                    "flex items-start gap-3 rounded-md border border-transparent p-3 hover:bg-muted/60 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/50",
                    activaId === plantilla.id && "border-foreground/20 bg-muted",
                  )}
                >
                  {seleccion ? (
                    <Checkbox
                      checked={seleccion.ids.has(plantilla.id)}
                      aria-label={`Seleccionar ${etiqueta}`}
                      onCheckedChange={(checked) =>
                        seleccion.onCambiar(plantilla.id, checked === true, ordenVisual)
                      }
                      className="mt-0.5"
                    />
                  ) : null}
                  <button
                    ref={(elemento) => {
                      filasRef.current[indice] = elemento;
                    }}
                    type="button"
                    aria-label={`${seleccion ? "Ver detalles de" : "Usar"} ${etiqueta}`}
                    aria-current={activaId === plantilla.id || undefined}
                    tabIndex={
                      activaId === plantilla.id || (!activaVisible && indice === 0) ? 0 : -1
                    }
                    onClick={() => onActivar(plantilla)}
                    onKeyDown={(event) => navegar(event, indice)}
                    className="min-w-0 flex-1 cursor-pointer text-left outline-none"
                  >
                    {/* Entero: muchas solo cambian al final, en la medida («… 20mm», «… 25mm»). */}
                    <span className="block font-medium">{plantilla.nombre}</span>
                    <span className="mt-1 flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                      <span>{plantilla.tipo === "SISTEMA" ? "Sistema" : "Personal"}</span>
                      {plantilla.unidad ? <span>{plantilla.unidad}</span> : null}
                      {plantilla.origen ? <ObraDeOrigen origen={plantilla.origen} /> : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {ocultarResultados ? (
          <p className="absolute inset-0 grid place-items-center bg-background/80 text-sm text-muted-foreground">
            Actualizando resultados…
          </p>
        ) : null}
      </div>
      {totalPaginas > 1 ? (
        <div className="flex items-center justify-between border-t p-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => cambiarPagina(page - 1)}
            disabled={page === 0 || cargando}
          >
            Anterior
          </Button>
          <span className="text-xs text-muted-foreground">
            Página {page + 1} de {totalPaginas}
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => cambiarPagina(page + 1)}
            disabled={page + 1 >= totalPaginas || cargando}
          >
            Siguiente
          </Button>
        </div>
      ) : null}
    </section>
  );
}
