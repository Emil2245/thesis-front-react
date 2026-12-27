import { InfoIcon } from "lucide-react";
import { useInsumoUsos } from "../hooks/useInsumoUsos";
import type { InsumoUsoResponse } from "@/api/contract";

/** APU distintos que usan el insumo y cuántos cambian: los que tienen alguna fila con el precio heredado. */
export function resumirUsos(usos: readonly InsumoUsoResponse[]) {
  const total = new Set(usos.map((u) => u.apuId)).size;
  const cambian = new Set(usos.filter((u) => !u.override).map((u) => u.apuId)).size;
  return { total, cambian, manuales: total - cambian };
}

function textoAlcance({ total, cambian, manuales }: ReturnType<typeof resumirUsos>): string {
  if (total === 0) return "No se usa en ningún APU de este proyecto.";
  const usado = `Se usa en ${total} APU, contando todas las versiones del proyecto.`;
  if (cambian === 0) {
    return total === 1
      ? `${usado} Tiene precio manual: no cambiará.`
      : `${usado} Todos tienen precio manual: ninguno cambiará.`;
  }
  if (manuales === 0) {
    return `${usado} El precio nuevo se aplicará en ${total === 1 ? "él" : "todos"}.`;
  }
  return `${usado} El precio nuevo se aplicará en ${cambian}; ${
    manuales === 1 ? "el otro tiene" : `los otros ${manuales} tienen`
  } precio manual.`;
}

/** Qué cambia en el proyecto al guardar el insumo. Se muestra antes de guardar. */
export function AvisoUsoInsumo({
  proyectoId,
  insumoId,
  apuId,
}: {
  proyectoId: string;
  insumoId: string;
  /** APU desde el que se abrió: si su precio es manual, se dice cómo cambiarlo. */
  apuId?: string;
}) {
  const { data: usos, isPending, isError } = useInsumoUsos(proyectoId, insumoId);
  const enEsteApu = usos?.filter((u) => u.apuId === apuId) ?? [];
  const esteEsManual = enEsteApu.length > 0 && enEsteApu.every((u) => u.override);

  return (
    <output className="flex gap-2 rounded-lg bg-muted px-3 py-2 text-xs">
      <InfoIcon aria-hidden className="mt-0.5 size-3.5 shrink-0" />
      <span className="space-y-1">
        <span className="block">
          {isPending
            ? "Consultando dónde se usa…"
            : isError
              ? "No se pudo consultar dónde se usa. El precio cambiará en todos los APU que no tengan uno manual."
              : textoAlcance(resumirUsos(usos))}
        </span>
        {esteEsManual && (
          <span className="block font-medium">
            El APU que estás viendo tiene precio manual. Para cambiarlo usa «Editar APU».
          </span>
        )}
      </span>
    </output>
  );
}
