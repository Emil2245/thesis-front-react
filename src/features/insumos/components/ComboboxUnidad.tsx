import { TriangleAlertIcon } from "lucide-react";
import { Input } from "@/components/ui/input";

/** Las que se ofrecen con un botón. */
const UNIDADES_RAPIDAS = ["h", "kg", "m3", "m2", "m", "l", "u", "viaje"];

/** Las 29 de `unidad_catalogo` (V002 del backend) y otras corrientes. En minúscula. */
const UNIDADES_CONOCIDAS = new Set([
  ...UNIDADES_RAPIDAS,
  ...["km", "m3-km", "lb", "lt", "litro", "gal", "gln", "cc", "pto", "gl", "glb"],
  ...["saco", "sacos", "funda", "cja", "rollo", "roll", "hoja", "plancha", "tubo", "varilla"],
  ...["un", "sac", "pieza", "par", "jornal"],
]);

export function ComboboxUnidad({
  value,
  onChange,
  id,
  "aria-describedby": descritoPor,
}: {
  value: string;
  onChange: (v: string) => void;
  id?: string;
  "aria-describedby"?: string;
}) {
  const unidad = value.trim().toLowerCase();
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap gap-1">
        {UNIDADES_RAPIDAS.map((u) => (
          <button
            key={u}
            type="button"
            onClick={() => onChange(u)}
            data-active={unidad === u}
            className="rounded border border-input px-2 py-0.5 text-xs transition-colors hover:bg-accent data-[active=true]:bg-primary data-[active=true]:text-primary-foreground"
          >
            {u}
          </button>
        ))}
      </div>
      <Input
        id={id}
        aria-describedby={descritoPor}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="O escribe una unidad personalizada…"
      />
      {unidad !== "" && !UNIDADES_CONOCIDAS.has(unidad) && (
        <p className="flex items-center gap-1 text-xs text-advertencia-texto">
          <TriangleAlertIcon className="size-3" />
          Unidad no común. Verifica que sea correcta.
        </p>
      )}
    </div>
  );
}
