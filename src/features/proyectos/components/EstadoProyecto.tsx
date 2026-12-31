import { ChevronDownIcon, Trash2Icon } from "lucide-react";
import type { ProyectoResponse } from "@/api/contract";
import { ChipEstado } from "@/components/comunes/ChipEstado";
import { ConfirmarDestructivo } from "@/components/comunes/ConfirmarDestructivo";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ESTADOS_PROYECTO, useCambiarEstado, useEstadoPedido } from "../hooks/useProyectos";

type Proyecto = Pick<ProyectoResponse, "id" | "nombreProyecto" | "estado">;

/** Los tres estados, dentro del menú de un proyecto. */
export function OpcionesEstado({ proyecto }: { proyecto: Proyecto }) {
  const cambiar = useCambiarEstado();
  const actual = useEstadoPedido(proyecto);
  return (
    <DropdownMenuRadioGroup
      aria-label="Estado"
      value={actual}
      onValueChange={(valor) => {
        const estado = valor as ProyectoResponse["estado"];
        if (estado !== actual) cambiar.mutate({ id: proyecto.id, estado });
      }}
    >
      <DropdownMenuLabel>Estado</DropdownMenuLabel>
      {Object.entries(ESTADOS_PROYECTO).map(([valor, etiqueta]) => (
        <DropdownMenuRadioItem key={valor} value={valor}>
          {etiqueta}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  );
}

/** El estado del proyecto abierto: al pulsarlo se elige otro. */
export function SelectorEstado({ proyecto }: { proyecto: Proyecto }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Estado: ${ESTADOS_PROYECTO[proyecto.estado]}. Cambiar`}
        className="inline-flex items-center gap-1 rounded-md py-1 pr-1 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <ChipEstado estado={proyecto.estado} />
        <ChevronDownIcon className="size-4 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-auto">
        <OpcionesEstado proyecto={proyecto} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** El backend no elimina un proyecto finalizado: el menú dice por qué y qué hacer. */
export function AccionEliminarProyecto({
  proyecto,
  onEliminar,
}: {
  proyecto: Proyecto;
  onEliminar: () => void;
}) {
  if (proyecto.estado === "FINALIZADO") {
    // Sin `disabled`: con él, el teclado se la salta y nadie oiría el motivo.
    return (
      <DropdownMenuItem
        aria-disabled
        className="items-start text-muted-foreground"
        onSelect={(e) => e.preventDefault()}
      >
        <Trash2Icon className="mt-0.5" />
        <span className="flex flex-col">
          Eliminar
          <span className="text-xs">Cambia su estado para poder eliminarlo</span>
        </span>
      </DropdownMenuItem>
    );
  }
  return (
    <ConfirmarDestructivo
      titulo="Eliminar proyecto"
      descripcion={`¿Eliminar "${proyecto.nombreProyecto}"? Esta acción no se puede deshacer.`}
      textoConfirmar="Eliminar"
      onConfirmar={onEliminar}
    >
      <DropdownMenuItem className="text-destructive" onSelect={(e) => e.preventDefault()}>
        <Trash2Icon /> Eliminar
      </DropdownMenuItem>
    </ConfirmarDestructivo>
  );
}
