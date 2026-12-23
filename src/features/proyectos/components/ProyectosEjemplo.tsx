import { useState, type ReactNode } from "react";
import { CopyIcon } from "lucide-react";
import type { ProyectoEjemploResponse } from "@/api/contract";
import { EstadoVacio } from "@/components/comunes/EstadoVacio";
import { Moneda } from "@/components/comunes/Moneda";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatearNumero } from "@/lib/decimal";
import { useProyectosEjemplo } from "../hooks/useProyectosEjemplo";
import { DialogoCopiarEjemplo } from "./DialogoCopiarEjemplo";

const UNIDADES = { SEMANA: ["semana", "semanas"], MES: ["mes", "meses"] } as const;

function textoDuracion({ duracion, duracionUnidad }: ProyectoEjemploResponse) {
  if (duracion == null || duracionUnidad == null) return null;
  const [singular, plural] = UNIDADES[duracionUnidad];
  return `${duracion} ${duracion === 1 ? singular : plural}`;
}

/**
 * Las fichas de los proyectos de ejemplo y el diálogo para copiarlos. Sin
 * ejemplos muestra `vacio`; si no se pasa, no ocupa sitio, ni siquiera el título.
 */
export function ProyectosEjemplo({ titulo, vacio = null }: { titulo?: string; vacio?: ReactNode }) {
  const { data: ejemplos, isPending, isFetching, refetch } = useProyectosEjemplo();
  const [elegido, setElegido] = useState<ProyectoEjemploResponse | null>(null);

  if (ejemplos?.length === 0) return vacio;

  return (
    <section aria-label="Proyectos de ejemplo" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        {titulo && <h2 className="text-lg font-semibold tracking-tight">{titulo}</h2>}
        <p className="text-sm text-muted-foreground">
          Obras completas, con insumos, precios, APU, cantidades y cronograma. Trabajas en tu propia
          copia.
        </p>
      </div>
      {isPending ? (
        <div role="status" aria-label="Cargando proyectos de ejemplo" className={REJILLA}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-52 rounded-xl" />
          ))}
        </div>
      ) : ejemplos ? (
        <ul className={REJILLA}>
          {ejemplos.map((e) => (
            <li key={e.id} className="flex">
              <Ficha ejemplo={e} onCopiar={() => setElegido(e)} />
            </li>
          ))}
        </ul>
      ) : (
        <div role="alert">
          <EstadoVacio
            titulo="No se pudieron cargar los ejemplos"
            descripcion="Comprueba tu conexión e inténtalo de nuevo."
            accion={
              <Button variant="outline" disabled={isFetching} onClick={() => void refetch()}>
                {isFetching ? "Cargando…" : "Reintentar"}
              </Button>
            }
          />
        </div>
      )}
      {elegido && <DialogoCopiarEjemplo ejemplo={elegido} onClose={() => setElegido(null)} />}
    </section>
  );
}

const REJILLA = "grid gap-4 md:grid-cols-2 xl:grid-cols-3";

function Ficha({ ejemplo, onCopiar }: { ejemplo: ProyectoEjemploResponse; onCopiar: () => void }) {
  const duracion = textoDuracion(ejemplo);
  return (
    <Card className="w-full">
      <CardHeader>
        <h3 className="text-base leading-snug font-medium text-pretty break-words">
          {ejemplo.nombreProyecto}
        </h3>
        {ejemplo.codigo && (
          <p className="font-mono text-xs break-all text-muted-foreground">{ejemplo.codigo}</p>
        )}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-between gap-4">
        {ejemplo.descripcion && (
          <p className="line-clamp-3 text-pretty text-muted-foreground">{ejemplo.descripcion}</p>
        )}
        <dl className="mt-auto flex flex-wrap gap-x-6 gap-y-3">
          <Dato etiqueta="Total" valor={<Moneda valor={ejemplo.totalGeneral} />} />
          <Dato etiqueta="APU" valor={formatearNumero(ejemplo.numeroApus, { min: 0, max: 0 })} />
          {ejemplo.numeroVersiones > 1 && (
            <Dato etiqueta="Versiones" valor={ejemplo.numeroVersiones} />
          )}
          {duracion && <Dato etiqueta="Duración" valor={duracion} />}
        </dl>
      </CardContent>
      <CardFooter>
        <Button
          variant="outline"
          className="w-full"
          aria-label={`Crear mi copia de ${ejemplo.nombreProyecto}`}
          onClick={onCopiar}
        >
          <CopyIcon data-icon="inline-start" /> Crear mi copia
        </Button>
      </CardFooter>
    </Card>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
      <dd className="font-medium">{valor}</dd>
    </div>
  );
}
