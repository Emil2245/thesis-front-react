import { memo, useCallback, useState, type ComponentProps } from "react";
import { FilaCapitulo } from "./FilaCapitulo";
import { FilaRubro } from "./FilaRubro";
import type { CapituloResponse, PresupuestoResponse, ReglaRedondeo } from "@/api/contract";

interface ArbolPresupuestoProps {
  presupuesto: PresupuestoResponse;
  regla?: ReglaRedondeo;
  onAgregarSub: (padreId: string) => void;
  onEditarCapitulo: (capitulo: CapituloResponse) => void;
  onEliminarCapitulo: (capitulo: CapituloResponse) => void;
  onMoverCapitulo: (capitulo: CapituloResponse) => void;
  onAgregarRubro: (capituloId: string) => void;
  onEliminarRubro: (capituloId: string, rubroId: string) => void;
  onCantidadChange: (capituloId: string, rubroId: string, cantidad: string) => void;
}

// Con `memo` y manejadores que no cambian, abrir un capítulo no repinta los demás.
const Capitulo = memo(function Capitulo({
  onToggle,
  ...resto
}: Omit<ComponentProps<typeof FilaCapitulo>, "onToggle"> & { onToggle: (id: string) => void }) {
  return <FilaCapitulo {...resto} onToggle={() => onToggle(resto.capitulo.id)} />;
});

const Rubro = memo(function Rubro({
  capituloId,
  onEliminar,
  onCantidadChange,
  ...resto
}: Omit<ComponentProps<typeof FilaRubro>, "onEliminar" | "onCantidadChange"> & {
  capituloId: string;
  onEliminar: ArbolPresupuestoProps["onEliminarRubro"];
  onCantidadChange: ArbolPresupuestoProps["onCantidadChange"];
}) {
  return (
    <FilaRubro
      {...resto}
      onEliminar={(rubroId) => onEliminar(capituloId, rubroId)}
      onCantidadChange={(rubroId, cantidad) => onCantidadChange(capituloId, rubroId, cantidad)}
    />
  );
});

export function ArbolPresupuesto({
  presupuesto,
  regla,
  onAgregarSub,
  onEditarCapitulo,
  onEliminarCapitulo,
  onMoverCapitulo,
  onAgregarRubro,
  onEliminarRubro,
  onCantidadChange,
}: ArbolPresupuestoProps) {
  const [expandidos, setExpandidos] = useState<Set<string>>(() => new Set());

  const toggle = useCallback((id: string) => {
    setExpandidos((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const renderCapitulo = (cap: CapituloResponse, nivel: number) => {
    const estaExpandido = expandidos.has(cap.id);
    return (
      <div key={cap.id}>
        <Capitulo
          capitulo={cap}
          nivel={nivel}
          expandido={estaExpandido}
          onToggle={toggle}
          onAgregarSub={onAgregarSub}
          onEditar={onEditarCapitulo}
          onEliminar={onEliminarCapitulo}
          onMover={onMoverCapitulo}
          onAgregarRubro={onAgregarRubro}
        />
        {estaExpandido && (
          <div>
            {(cap.subcapitulos ?? []).map((sub) => renderCapitulo(sub, nivel + 1))}
            {(cap.rubros ?? []).map((r) => (
              <Rubro
                key={r.id}
                rubro={r}
                regla={regla}
                nivel={nivel + 1}
                capituloId={cap.id}
                onEliminar={onEliminarRubro}
                onCantidadChange={onCantidadChange}
              />
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    // Si las filas no caben a lo ancho se desplaza de lado. `shrink-0`: con desplazamiento propio, la
    // página lo encogería y cortaría las últimas filas.
    <div
      data-testid="arbol-presupuesto"
      className="scrollbar-discreet shrink-0 overflow-x-auto rounded-lg border"
    >
      <div className="w-max min-w-full">
        {presupuesto.capitulos.map((c) => renderCapitulo(c, 0))}
      </div>
    </div>
  );
}
