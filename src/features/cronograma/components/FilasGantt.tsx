import {
  memo,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { AlertTriangleIcon, ChevronDownIcon, ChevronRightIcon } from "lucide-react";

import type {
  ActividadCronogramaResponse,
  CapituloCronogramaResponse,
  RubroCronogramaResponse,
  SegmentoResponse,
  UnidadTiempo,
} from "@/api/contract";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { esCero, formatearPuntosPorcentaje, type Decimal } from "@/lib/decimal";
import { atributosDeFila, type FilaMedible } from "@/hooks/useFilasVirtuales";
import { cn } from "@/lib/utils";
import { etiquetaPeriodo } from "./etiquetaPeriodo";
import { estiloGrilla, IDENTITY_WIDTHS, limitar } from "./medidasGantt";
import {
  detectarFijos,
  fijosEn,
  periodosDeSegmentos,
  segmentosDePeriodos,
  type Fijos,
} from "./programacionGantt";

/** Indentación de los títulos de capítulo/subcapítulo, según su profundidad. */
function indentacionTitulo(nivel: number): CSSProperties | undefined {
  return nivel === 0 ? undefined : { paddingLeft: `${nivel * 12}px` };
}

function nombreSegmento(segmento: SegmentoResponse) {
  return `${segmento.inicio}–${segmento.fin}`;
}

export type AccionesSegmento = {
  onPointerDown: (
    event: ReactPointerEvent<HTMLElement>,
    segmento: SegmentoResponse,
    operacion: "mover" | "inicio" | "fin",
  ) => void;
  onKeyDown: (event: ReactKeyboardEvent<HTMLDivElement>, segmento: SegmentoResponse) => void;
  onCortar: (periodo: number) => void;
  onUnir: (anterior: SegmentoResponse, siguiente: SegmentoResponse) => void;
  onEliminar: (segmento: SegmentoResponse) => void;
  onEditar: (periodo: number) => void;
};

/**
 * Línea de tiempo editable de una actividad. Los meses vacíos son botones con
 * un «+» que late al pasar el cursor; las barras se arrastran,
 * se estiran por sus bordes y ofrecen cortar/unir con clic derecho.
 */
function TimelineActividad({
  periodos,
  periodWidth,
  actividad,
  periodosActivos,
  fijos,
  pendiente,
  unidadTiempo,
  onCrearPointerDown,
  onPointerMove,
  onPointerUp,
  onCeldaClick,
  acciones,
}: {
  periodos: number[];
  periodWidth: number;
  actividad: ActividadCronogramaResponse;
  periodosActivos: number[];
  fijos: Fijos;
  pendiente: boolean;
  unidadTiempo: UnidadTiempo;
  onCrearPointerDown: (event: ReactPointerEvent<HTMLButtonElement>, periodo: number) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void;
  onCeldaClick: (periodo: number) => void;
  acciones: AccionesSegmento;
}) {
  const activos = new Set(periodosActivos);
  const segmentos = segmentosDePeriodos(periodosActivos);
  // Período bajo el clic derecho: decide si «Cortar aquí» tiene sentido.
  const [periodoMenu, setPeriodoMenu] = useState<number | null>(null);

  const periodoEnPuntero = (event: ReactMouseEvent<HTMLElement>, segmento: SegmentoResponse) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const indice = Math.floor((event.clientX - rect.left) / periodWidth);
    return limitar(segmento.inicio + indice, segmento.inicio, segmento.fin);
  };

  return (
    <div className="relative grid min-h-10" style={estiloGrilla(periodos, periodWidth)}>
      {/* Siempre el mismo elemento por período: si la celda de origen de un
          arrastre cambiara de tipo al activarse, se desmontaría y el navegador
          perdería la captura del puntero a mitad del gesto. */}
      {periodos.map((periodo) => {
        const activo = activos.has(periodo);
        return (
          <button
            key={periodo}
            type="button"
            tabIndex={activo ? -1 : undefined}
            aria-hidden={activo || undefined}
            aria-label={
              activo
                ? undefined
                : `Agregar ${etiquetaPeriodo(unidadTiempo, periodo)} a ${actividad.descripcion}`
            }
            className={cn(
              "relative min-h-10 touch-none border-l border-dashed border-border/50 outline-none",
              // El «+» que aparece al pasar el cursor es CSS (`index.css`).
              !activo && "celda-vacia cursor-copy",
            )}
            onPointerDown={activo ? undefined : (event) => onCrearPointerDown(event, periodo)}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onClick={activo ? undefined : () => onCeldaClick(periodo)}
            // En un mes vacío el primer clic ya crea la barra; el segundo abre
            // el editor de peso de ese mes, igual que sobre una barra.
            onDoubleClick={() => acciones.onEditar(periodo)}
          />
        );
      })}
      {segmentos.map((segmento, index) => {
        const left = (segmento.inicio - 1) * periodWidth + 3;
        const width = (segmento.fin - segmento.inicio + 1) * periodWidth - 6;
        const anterior = segmentos[index - 1];
        const siguiente = segmentos[index + 1];
        const etiqueta = `Segmento ${nombreSegmento(segmento)} de ${actividad.descripcion}`;
        const mesesDelSegmento = periodos.slice(segmento.inicio - 1, segmento.fin);
        const puedeCortar =
          periodoMenu !== null && periodoMenu >= segmento.inicio && periodoMenu <= segmento.fin
            ? segmento.fin > segmento.inicio
            : false;
        return (
          // La clave es el índice, no el rango: al mover con el teclado la
          // barra conserva su nodo y, con él, el foco.
          <ContextMenu key={index}>
            <ContextMenuTrigger asChild>
              <div
                role="button"
                tabIndex={0}
                aria-label={etiqueta}
                aria-keyshortcuts="ArrowLeft ArrowRight Shift+ArrowLeft Shift+ArrowRight Delete"
                title={`${etiquetaPeriodo(unidadTiempo, segmento.inicio)}–${etiquetaPeriodo(unidadTiempo, segmento.fin)} · arrastra para mover, estira los bordes, clic derecho para cortar o unir`}
                data-testid={`segmento-${actividad.id}-${segmento.inicio}-${segmento.fin}`}
                className={cn(
                  "group/seg absolute top-1.5 z-10 flex h-7 cursor-grab touch-none items-stretch rounded text-[10px] text-background shadow-sm outline-none transition-[left,width] duration-150 focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing",
                  pendiente ? "bg-foreground/55" : "bg-foreground/75",
                )}
                style={{ left, width }}
                onPointerDown={(event) => acciones.onPointerDown(event, segmento, "mover")}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onKeyDown={(event) => acciones.onKeyDown(event, segmento)}
                onContextMenu={(event) => setPeriodoMenu(periodoEnPuntero(event, segmento))}
                // Atajo del menú «Editar peso»: doble clic sobre el mes.
                onDoubleClick={(event) => acciones.onEditar(periodoEnPuntero(event, segmento))}
              >
                {/* El reparto lo hace el servidor; mientras guarda no hay cifra que enseñar. */}
                {mesesDelSegmento.map((periodo) => (
                  <span
                    key={periodo}
                    className={cn(
                      "flex flex-1 items-center justify-center truncate font-mono tabular-nums",
                      fijos[periodo] !== undefined && "font-bold underline underline-offset-2",
                    )}
                    title={fijos[periodo] !== undefined ? "Valor fijado a mano" : undefined}
                  >
                    {pendiente
                      ? "…"
                      : formatearPuntosPorcentaje(actividad.avancePorPeriodo[String(periodo)], 2)}
                  </span>
                ))}
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 -left-1 w-2.5 cursor-ew-resize rounded-l bg-foreground opacity-0 transition-opacity group-hover/seg:opacity-100"
                  onPointerDown={(event) => {
                    event.stopPropagation();
                    acciones.onPointerDown(event, segmento, "inicio");
                  }}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                />
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 -right-1 w-2.5 cursor-ew-resize rounded-r bg-foreground opacity-0 transition-opacity group-hover/seg:opacity-100"
                  onPointerDown={(event) => {
                    event.stopPropagation();
                    acciones.onPointerDown(event, segmento, "fin");
                  }}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                />
              </div>
            </ContextMenuTrigger>
            <ContextMenuContent>
              {periodoMenu !== null &&
                periodoMenu >= segmento.inicio &&
                periodoMenu <= segmento.fin && (
                  <>
                    <ContextMenuItem onSelect={() => acciones.onEditar(periodoMenu)}>
                      Editar peso de {etiquetaPeriodo(unidadTiempo, periodoMenu)}…
                    </ContextMenuItem>
                    <ContextMenuSeparator />
                  </>
                )}
              {anterior && (
                <ContextMenuItem onSelect={() => acciones.onUnir(anterior, segmento)}>
                  Unir con la barra anterior ({nombreSegmento(anterior)} → {anterior.inicio}–
                  {segmento.fin})
                </ContextMenuItem>
              )}
              {siguiente && (
                <ContextMenuItem onSelect={() => acciones.onUnir(segmento, siguiente)}>
                  Unir con la barra siguiente ({nombreSegmento(siguiente)} → {segmento.inicio}–
                  {siguiente.fin})
                </ContextMenuItem>
              )}
              {puedeCortar && periodoMenu !== null && (
                <ContextMenuItem onSelect={() => acciones.onCortar(periodoMenu)}>
                  {periodoMenu > segmento.inicio && periodoMenu < segmento.fin
                    ? `Cortar en ${etiquetaPeriodo(unidadTiempo, periodoMenu)}`
                    : `Quitar ${etiquetaPeriodo(unidadTiempo, periodoMenu)}`}
                </ContextMenuItem>
              )}
              {(anterior || siguiente || puedeCortar) && <ContextMenuSeparator />}
              <ContextMenuItem variant="destructive" onSelect={() => acciones.onEliminar(segmento)}>
                Eliminar barra
              </ContextMenuItem>
            </ContextMenuContent>
          </ContextMenu>
        );
      })}
      {segmentos.map((segmento) => (
        <span key={`sr-${segmento.inicio}-${segmento.fin}`} className="sr-only">
          {etiquetaPeriodo(unidadTiempo, segmento.inicio)} a{" "}
          {etiquetaPeriodo(unidadTiempo, segmento.fin)}
        </span>
      ))}
    </div>
  );
}

function TimelineResumen({
  periodos,
  periodWidth,
  segmentos,
  etiqueta,
}: {
  periodos: number[];
  periodWidth: number;
  segmentos: SegmentoResponse[];
  etiqueta: string;
}) {
  return (
    <div className="relative grid min-h-10" style={estiloGrilla(periodos, periodWidth)}>
      {periodos.map((periodo) => (
        <div key={periodo} className="border-l border-dashed border-border/50" aria-hidden="true" />
      ))}
      {segmentos.map((segmento, index) => {
        const left = (segmento.inicio - 1) * periodWidth + 3;
        const width = (segmento.fin - segmento.inicio + 1) * periodWidth - 6;
        return (
          <div
            key={`${segmento.inicio}-${segmento.fin}-${index}`}
            aria-hidden="true"
            data-testid="barra-resumen"
            className="absolute top-2.5 z-10 h-5 rounded bg-foreground/40 transition-[left,width] duration-150"
            style={{ left, width }}
          />
        );
      })}
      <span className="sr-only">
        {etiqueta}:{" "}
        {segmentos.length > 0
          ? segmentos.map((segmento) => nombreSegmento(segmento)).join(", ")
          : "sin actividad programada"}
      </span>
    </div>
  );
}

/**
 * Barra de porcentaje animada: el relleno transiciona en ancho cada vez que
 * `valor` cambia (al montar o tras guardar), en vez de saltar de golpe.
 */
function BarraPorcentaje({ valor, claro }: { valor: number; claro?: boolean }) {
  const porcentaje = Math.min(100, Math.max(0, valor));
  return (
    // El <progress> nativo no se puede animar ni colorear de forma
    // consistente entre navegadores; div + role="progressbar" es el patrón
    // estándar (Radix/shadcn lo usan igual) para una barra a medida.
    <div
      className={cn(
        "h-1.5 w-full overflow-hidden rounded-full",
        claro ? "bg-background/60" : "bg-muted",
      )}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="progressbar"
      aria-valuenow={Math.round(porcentaje)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full bg-primary transition-[width] duration-700 ease-out"
        style={{ width: `${porcentaje}%` }}
      />
    </div>
  );
}

/**
 * Rojo–amarillo–verde para 0–100 %: el matiz HSL recorre 0→120 en línea
 * recta, así que el amarillo (60) cae justo en el 50 % sin tabla de paradas.
 */
function colorAvance(porcentaje: number): string {
  const acotado = Math.min(100, Math.max(0, porcentaje));
  return `hsl(${acotado * 1.2}deg 75% 45% / 0.35)`;
}

/**
 * Un solo `linear-gradient` para toda la fila en vez de un color plano por
 * celda: la parada de cada período va en su centro, así el color se funde
 * con el de sus vecinos en vez de cortar en seco en cada borde de columna.
 */
function gradienteAvance(valores: Decimal[]): string {
  if (valores.length === 0) return "transparent";
  const paradas = valores.map((valor, indice) => {
    const posicion = ((indice + 0.5) / valores.length) * 100;
    return `${colorAvance(Number(valor))} ${posicion}%`;
  });
  return `linear-gradient(to right, ${paradas.join(", ")})`;
}

export function SummaryTimeline({
  periodos,
  periodWidth,
  valores,
  coloreado,
}: {
  periodos: number[];
  periodWidth: number;
  valores: Decimal[];
  coloreado?: boolean;
}) {
  return (
    <div
      className="grid min-h-10"
      style={{
        ...estiloGrilla(periodos, periodWidth),
        backgroundImage: coloreado ? gradienteAvance(valores) : undefined,
      }}
    >
      {periodos.map((periodo, index) => (
        <div
          key={periodo}
          className="flex items-center justify-center border-l border-dashed border-border/50 px-1 text-[10px] font-mono tabular-nums"
        >
          {formatearPuntosPorcentaje(valores[index], 2)}
        </div>
      ))}
    </div>
  );
}

/** Gestos de una fila; el objeto es siempre el mismo para no repintarla. */
export type GestosGantt = {
  crear: (
    event: ReactPointerEvent<HTMLButtonElement>,
    actividad: ActividadCronogramaResponse,
    periodo: number,
  ) => void;
  moverPuntero: (event: ReactPointerEvent<HTMLElement>) => void;
  soltarPuntero: (event: ReactPointerEvent<HTMLElement>) => void;
  clicCelda: (actividad: ActividadCronogramaResponse, periodo: number) => void;
  accionesDe: (actividad: ActividadCronogramaResponse) => AccionesSegmento;
};

type FilaComun = FilaMedible & {
  nivel: number;
  periodos: number[];
  anchoPeriodo: number;
  /** Es la coincidencia del buscador en la que se está. */
  hallada: boolean;
};

const atributosComunes = ({ hallada, nivel, ...medible }: FilaComun) => ({
  ...atributosDeFila(medible),
  id: `gantt-${medible.clave}`,
  "data-level": nivel,
  // La coincidencia recibe el foco para seguir buscando o editando desde ella.
  tabIndex: hallada ? -1 : undefined,
  "aria-current": hallada || undefined,
});

// En las celdas y no en la fila: las fijas llevan fondo propio y la taparían.
const CLASE_HALLADA =
  "outline-none *:bg-[color-mix(in_oklab,var(--advertencia)_20%,var(--background))]! focus:*:shadow-[inset_0_2px_var(--ring),inset_0_-2px_var(--ring)]";

const FONDO_CAPITULO = "bg-[color-mix(in_oklab,var(--muted)_20%,var(--background))]";
const ESTILO_ITEM = { width: IDENTITY_WIDTHS.item };
const ESTILO_DESCRIPCION = { left: IDENTITY_WIDTHS.item, width: IDENTITY_WIDTHS.descripcion };
const ESTILO_PESO = {
  left: IDENTITY_WIDTHS.item + IDENTITY_WIDTHS.descripcion,
  width: IDENTITY_WIDTHS.peso,
};

/*
 * Las filas van con `memo` y solo reciben valores que no cambian entre
 * pintados: mover una barra repinta su fila y las de sus capítulos, no todas.
 */

export const FilaCapitulo = memo(function FilaCapitulo({
  capitulo,
  tieneHijos,
  expandido,
  peso,
  inicio,
  fin,
  onAlternar,
  ...comun
}: FilaComun & {
  capitulo: CapituloCronogramaResponse;
  tieneHijos: boolean;
  expandido: boolean;
  peso: number;
  /** Primer y último período con actividad; sin ellos no hay barra resumen. */
  inicio?: number;
  fin?: number;
  onAlternar: (id: string) => void;
}) {
  const { nivel, periodos, anchoPeriodo } = comun;
  return (
    <tr
      {...atributosComunes(comun)}
      className={cn("border-b bg-muted/20", comun.hallada && CLASE_HALLADA)}
    >
      <th
        scope="row"
        className={cn(
          "sticky left-0 z-20 border-r px-2 py-1.5 text-left font-semibold",
          FONDO_CAPITULO,
        )}
        style={ESTILO_ITEM}
      >
        <div className="flex items-center gap-1">
          {tieneHijos ? (
            <button
              type="button"
              aria-label={`${expandido ? "Contraer" : "Expandir"} capítulo ${capitulo.item}`}
              aria-expanded={expandido}
              className="shrink-0 rounded p-0.5 focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => onAlternar(capitulo.id)}
            >
              {expandido ? (
                <ChevronDownIcon className="size-4" aria-hidden="true" />
              ) : (
                <ChevronRightIcon className="size-4" aria-hidden="true" />
              )}
            </button>
          ) : (
            <span className="size-4 shrink-0" aria-hidden="true" />
          )}
          <span className="min-w-0 truncate font-mono text-xs text-muted-foreground">
            {capitulo.item}
          </span>
        </div>
      </th>
      <td
        className={cn(
          "sticky z-20 border-r px-3 py-1.5 font-semibold",
          FONDO_CAPITULO,
          nivel > 0 && "text-xs",
        )}
        style={ESTILO_DESCRIPCION}
      >
        <span style={indentacionTitulo(nivel)} className="inline-block">
          {capitulo.descripcion}
        </span>
      </td>
      <td className={cn("sticky z-20 border-r px-2 py-1.5", FONDO_CAPITULO)} style={ESTILO_PESO}>
        <div className="flex flex-col gap-1">
          <span className="text-right font-mono text-xs font-semibold tabular-nums">
            {formatearPuntosPorcentaje(peso, 2)}
          </span>
          <BarraPorcentaje valor={peso} />
        </div>
      </td>
      <td colSpan={periodos.length} className="p-0">
        <TimelineResumen
          periodos={periodos}
          periodWidth={anchoPeriodo}
          segmentos={inicio === undefined || fin === undefined ? [] : [{ inicio, fin }]}
          etiqueta={`Resumen del capítulo ${capitulo.item}`}
        />
      </td>
    </tr>
  );
});

export const FilaRubro = memo(function FilaRubro({
  rubro,
  ...comun
}: FilaComun & { rubro: RubroCronogramaResponse }) {
  const { periodos, anchoPeriodo } = comun;
  return (
    <tr {...atributosComunes(comun)} className={cn("border-b", comun.hallada && CLASE_HALLADA)}>
      <th
        scope="row"
        className="sticky left-0 z-20 border-r bg-background px-2 py-1.5 text-left font-medium"
        style={ESTILO_ITEM}
      >
        <span className="block truncate font-mono text-xs text-muted-foreground">{rubro.item}</span>
      </th>
      <td className="sticky z-20 border-r bg-background px-3 py-1.5" style={ESTILO_DESCRIPCION}>
        <span className="inline-block">
          {rubro.descripcion}
          <span className="ml-2 text-xs text-muted-foreground">Sin actividad</span>
        </span>
      </td>
      <td
        className="sticky z-20 border-r bg-background px-2 py-1.5 text-right text-muted-foreground"
        style={ESTILO_PESO}
      >
        —
      </td>
      <td colSpan={periodos.length} className="p-0">
        <TimelineResumen
          periodos={periodos}
          periodWidth={anchoPeriodo}
          segmentos={[]}
          etiqueta={`Rubro ${rubro.item} sin actividad`}
        />
      </td>
    </tr>
  );
});

export const FilaActividad = memo(function FilaActividad({
  actividad,
  unidadTiempo,
  resaltada,
  borrador,
  arrastrados,
  fijosSesion,
  gestos,
  ...comun
}: FilaComun & {
  actividad: ActividadCronogramaResponse;
  unidadTiempo: UnidadTiempo;
  resaltada: boolean;
  /** Períodos ya decididos que el servidor aún no devolvió. */
  borrador?: number[];
  /** Períodos que se ven mientras se arrastra una barra de esta fila. */
  arrastrados?: number[];
  fijosSesion?: Fijos;
  gestos: GestosGantt;
}) {
  const { nivel, periodos, anchoPeriodo } = comun;
  const visibles = arrastrados ?? borrador ?? periodosDeSegmentos(actividad.segmentos);
  return (
    <tr
      {...atributosComunes(comun)}
      className={cn(
        "border-b transition-colors duration-700 hover:bg-muted/20",
        resaltada && "bg-advertencia/20",
        comun.hallada && CLASE_HALLADA,
      )}
    >
      <th
        scope="row"
        className="sticky left-0 z-20 border-r bg-background px-2 py-1.5 text-left font-normal"
        style={ESTILO_ITEM}
      >
        <span className="block truncate font-mono text-xs text-muted-foreground">
          {actividad.item}
        </span>
      </th>
      <td
        className="sticky z-20 border-r bg-background px-3 py-1.5 text-xs"
        style={ESTILO_DESCRIPCION}
      >
        <span style={indentacionTitulo(nivel - 1)} className="inline-block">
          {actividad.descripcion}
          {/* La desviación la calcula el servidor: distinta de cero es
              justo lo que bloquea la exportación. */}
          {!esCero(actividad.desviacion) && (
            <span className="ml-2 inline-flex items-center gap-1 rounded bg-advertencia/15 px-1.5 text-xs text-advertencia-texto">
              <AlertTriangleIcon className="size-3" aria-hidden="true" />
              Sin asignar
            </span>
          )}
        </span>
      </td>
      <td className="sticky z-20 border-r bg-background px-2 py-1.5" style={ESTILO_PESO}>
        <div className="flex flex-col gap-1">
          <span className="text-right font-mono text-xs tabular-nums">
            {formatearPuntosPorcentaje(actividad.pesoPonderado, 2)}
          </span>
          <BarraPorcentaje valor={Number(actividad.pesoPonderado)} />
        </div>
      </td>
      <td colSpan={periodos.length} className="p-0">
        <TimelineActividad
          periodos={periodos}
          periodWidth={anchoPeriodo}
          actividad={actividad}
          periodosActivos={visibles}
          fijos={fijosEn(fijosSesion ?? detectarFijos(actividad.avancePorPeriodo), visibles)}
          pendiente={arrastrados !== undefined || borrador !== undefined}
          unidadTiempo={unidadTiempo}
          onCrearPointerDown={(event, periodo) => gestos.crear(event, actividad, periodo)}
          onPointerMove={gestos.moverPuntero}
          onPointerUp={gestos.soltarPuntero}
          onCeldaClick={(periodo) => gestos.clicCelda(actividad, periodo)}
          acciones={gestos.accionesDe(actividad)}
        />
      </td>
    </tr>
  );
});
