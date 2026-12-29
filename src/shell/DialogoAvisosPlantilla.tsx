import { useEffect } from "react";
import type { ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cerrarAvisosPlantilla, useAvisosPlantilla } from "@/lib/avisarPlantillas";
import { useProyectoActivoId } from "./contexto";

function Grupo({
  titulo,
  ayuda,
  lineas,
}: {
  titulo: string;
  ayuda: string;
  lineas: { texto: string; nota?: ReactNode }[];
}) {
  if (lineas.length === 0) return null;
  return (
    <section className="space-y-1">
      <h3 className="font-medium">
        {titulo} ({lineas.length})
      </h3>
      <p className="text-muted-foreground">{ayuda}</p>
      <ul className="list-disc space-y-1 pl-5 [overflow-wrap:anywhere]">
        {lineas.map(({ texto, nota }) => (
          <li key={texto}>
            {texto}
            {nota && <span className="block text-muted-foreground">{nota}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** El «Ver detalle» del aviso que sale al usar plantillas. El aviso y el detalle son de un proyecto: se van con él. */
export function DialogoAvisosPlantilla() {
  const { detalle, abierto } = useAvisosPlantilla();
  const proyectoId = useProyectoActivoId();
  useEffect(() => cerrarAvisosPlantilla, [proyectoId]);

  return (
    <Dialog open={abierto} onOpenChange={(abrir) => !abrir && cerrarAvisosPlantilla()}>
      <DialogContent className="max-h-[85svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Insumos de las plantillas</DialogTitle>
          <DialogDescription>Los que no entraron tal como están en la base.</DialogDescription>
        </DialogHeader>
        <Grupo
          titulo="Sin precio"
          ayuda="Su fila quedó en cero. Complétala en el APU."
          lineas={(detalle?.sinPrecio ?? []).map(({ texto, plantillas }) => ({
            texto,
            nota: `En ${plantillas.join("; ")}`,
          }))}
        />
        <Grupo
          titulo="Con otro precio"
          ayuda="Se usó el de tu proyecto. Si prefieres otro, edita el insumo en tu proyecto."
          lineas={(detalle?.otroPrecio ?? []).map((texto) => ({ texto }))}
        />
        <Grupo
          titulo="Con otro código"
          ayuda="No tienes que hacer nada: el código de la plantilla ya era de otro insumo de tu proyecto."
          lineas={(detalle?.otroCodigo ?? []).map((texto) => ({ texto }))}
        />
      </DialogContent>
    </Dialog>
  );
}
