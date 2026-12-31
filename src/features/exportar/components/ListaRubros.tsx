import type { RubroRefResponse } from "@/api/contract";
import { compararItem } from "@/lib/ordenItem";

const MAXIMO = 10;

/** Los primeros rubros en el orden del presupuesto; de los demás, cuántos son. */
export function ListaRubros({ rubros }: { rubros: (RubroRefResponse & { motivo?: string })[] }) {
  if (rubros.length === 0) return null;
  const resto = rubros.length - MAXIMO;
  return (
    <ul className="list-inside list-disc">
      {rubros
        .toSorted((a, b) => compararItem(a.item, b.item))
        .slice(0, MAXIMO)
        .map((r) => (
          <li key={r.id}>
            {r.item} — {r.descripcion}
            {r.motivo && ` (${r.motivo})`}
          </li>
        ))}
      {resto > 0 && <li>y {resto} más</li>}
    </ul>
  );
}
