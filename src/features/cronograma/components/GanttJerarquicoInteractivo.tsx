import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckIcon, Loader2 } from "lucide-react";

import type {
  ActividadCronogramaResponse,
  GanttBloqueResponse,
  SegmentoResponse,
} from "@/api/contract";
import { qk } from "@/api/queryKeys";
import { aUnidadesPorcentaje } from "@/lib/decimal";
import { useProgramarActividad } from "../hooks/useCronograma";
import { DescargaCronograma } from "./DescargaCronograma";
import { DialogoRepartoMes } from "./DialogoRepartoMes";
import { etiquetaPeriodo } from "./etiquetaPeriodo";
import {
  FilaActividad,
  FilaCapitulo,
  FilaRubro,
  SummaryTimeline,
  type AccionesSegmento,
  type GestosGantt,
} from "./FilasGantt";
import {
  ancestrosDe,
  filasDe,
  idsDeCapitulos,
  pesosDeCapitulos,
  rangosDeCapitulos,
} from "./jerarquiaGantt";
import {
  estiloGrilla,
  IDENTITY_WIDTH,
  IDENTITY_WIDTHS,
  limitar,
  PERIOD_MIN_WIDTH,
} from "./medidasGantt";
import {
  agregarRango,
  cuerpoProgramacion,
  deltaPermitido,
  desplazarFijos,
  detectarFijos,
  eliminarSegmento,
  fijosEn,
  mismosFijos,
  mismosPeriodos,
  moverSegmento,
  periodosDeSegmentos,
  quitarPeriodo,
  redimensionarSegmento,
  unirSegmentos,
  type Fijos,
} from "./programacionGantt";

type GanttJerarquicoInteractivoProps = {
  gantt: GanttBloqueResponse;
  cronogramaId: string;
  presupuestoId: string;
};

/**
 * Un gesto de puntero en curso. `base` son los períodos visibles al empezar:
 * cada movimiento recalcula el resultado desde ahí, no desde el anterior.
 */
type Arrastre =
  | {
      tipo: "segmento";
      actividad: ActividadCronogramaResponse;
      segmento: SegmentoResponse;
      operacion: "mover" | "inicio" | "fin";
      inicioX: number;
      base: number[];
    }
  | {
      tipo: "crear";
      actividad: ActividadCronogramaResponse;
      ancla: number;
      izquierda: number;
      base: number[];
    };

type VistaArrastre = { actividadId: string; periodos: number[] };

type ResultadoArrastre = { periodos: number[]; fijos?: Fijos };

// Indicador de guardado: el spinner dura al menos esto (un parpadeo de 80 ms
// no se lee) y el check se queda lo justo para verse. Nada de toasts: con el
// guardado automático saldría uno por gesto.
const SPINNER_MINIMO_MS = 800;
const CHECK_VISIBLE_MS = 1200;

type Indicador = "guardando" | "guardado" | null;

// Fuera del componente: sólo se llama desde manejadores, nunca al renderizar.
const ahora = () => Date.now();

type ErrorGuardado = { mensaje: string } | null;

function periodosDe(numeroPeriodos: number) {
  return Array.from({ length: numeroPeriodos }, (_, index) => index + 1);
}

/**
 * Ancho de columna de período que llena el contenedor cuando sobra espacio
 * (pocos períodos, pantalla ancha) y cae al mínimo legible cuando no alcanza
 * (el contenedor scrollea horizontalmente, como antes).
 */
function useAnchoPeriodo(numeroPeriodos: number) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [anchoDisponible, setAnchoDisponible] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setAnchoDisponible(el.clientWidth);
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) setAnchoDisponible(entry.contentRect.width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // MARGEN_SEGURIDAD_PX: colchón mínimo por el redondeo de sub-píxel de
  // `border-collapse` (varía por navegador/DPI). La tabla ya fija su
  // `width` exacto (ver más abajo), así que esto ya no tapa nada grande.
  const MARGEN_SEGURIDAD_PX = 2;
  const anchoPeriodo =
    anchoDisponible == null
      ? PERIOD_MIN_WIDTH
      : Math.max(
          PERIOD_MIN_WIDTH,
          Math.floor(
            (anchoDisponible - IDENTITY_WIDTH - MARGEN_SEGURIDAD_PX) / Math.max(numeroPeriodos, 1),
          ),
        );

  return { scrollerRef, anchoPeriodo };
}

/**
 * El mismo objeto en todos los pintados, para que las filas con `memo` no se
 * repinten; cada llamada usa los gestos del último pintado.
 */
function useGestosEstables(actuales: GestosGantt): GestosGantt {
  const ultimos = useRef(actuales);
  useLayoutEffect(() => {
    ultimos.current = actuales;
  });
  const [estables] = useState<GestosGantt>(() => ({
    crear: (...args) => ultimos.current.crear(...args),
    moverPuntero: (event) => ultimos.current.moverPuntero(event),
    soltarPuntero: (event) => ultimos.current.soltarPuntero(event),
    clicCelda: (...args) => ultimos.current.clicCelda(...args),
    accionesDe: (actividad) => {
      const acciones = () => ultimos.current.accionesDe(actividad);
      return {
        onPointerDown: (...args) => acciones().onPointerDown(...args),
        onKeyDown: (...args) => acciones().onKeyDown(...args),
        onCortar: (periodo) => acciones().onCortar(periodo),
        onUnir: (...args) => acciones().onUnir(...args),
        onEliminar: (segmento) => acciones().onEliminar(segmento),
        onEditar: (periodo) => acciones().onEditar(periodo),
      };
    },
  }));
  return estables;
}

export function GanttJerarquicoInteractivo({
  gantt,
  cronogramaId,
  presupuestoId,
}: GanttJerarquicoInteractivoProps) {
  const { cronograma, capitulos } = gantt;
  const numeroPeriodos = cronograma.numeroPeriodos;
  const periodos = useMemo(() => periodosDe(numeroPeriodos), [numeroPeriodos]);
  const { scrollerRef, anchoPeriodo } = useAnchoPeriodo(numeroPeriodos);
  const [expandidos, setExpandidos] = useState<Set<string>>(
    () => new Set(idsDeCapitulos(capitulos)),
  );
  // Programación optimista: lo que el usuario ya decidió y aún no volvió del
  // servidor. Se descarta cuando llega la proyección nueva o si falla.
  const [borradores, setBorradores] = useState<Record<string, number[]>>({});
  // Meses fijados a mano en esta sesión. El backend sólo guarda valores, así
  // que sin esto el fijo se deduce de ellos (`detectarFijos`).
  const [fijosSesion, setFijosSesion] = useState<Record<string, Fijos>>({});
  const [vistaArrastre, setVistaArrastre] = useState<VistaArrastre | null>(null);
  const [error, setError] = useState<ErrorGuardado>(null);
  const [edicion, setEdicion] = useState<{
    actividad: ActividadCronogramaResponse;
    periodo: number;
  } | null>(null);
  const [resaltada, setResaltada] = useState<string | null>(null);
  const arrastre = useRef<Arrastre | null>(null);
  const ultimoArrastre = useRef<ResultadoArrastre | null>(null);
  const omitirClick = useRef(false);
  const colas = useRef(new Map<string, Promise<unknown>>());
  const versiones = useRef(new Map<string, number>());
  const enCurso = useRef(0);
  const aviso = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const inicioGuardado = useRef(0);
  const [indicador, setIndicador] = useState<Indicador>(null);
  const queryClient = useQueryClient();
  const { mutateAsync: programar } = useProgramarActividad(cronogramaId, presupuestoId);

  const filas = useMemo(() => filasDe(capitulos, expandidos), [capitulos, expandidos]);
  const pesos = useMemo(() => pesosDeCapitulos(capitulos), [capitulos]);
  const rangos = useMemo(
    () =>
      rangosDeCapitulos(capitulos, (actividad) =>
        vistaArrastre?.actividadId === actividad.id
          ? vistaArrastre.periodos
          : borradores[actividad.id],
      ),
    [capitulos, borradores, vistaArrastre],
  );
  const unidad = cronograma.unidadTiempo === "SEMANA" ? "semana" : "mes";

  const periodosGuardados = (actividad: ActividadCronogramaResponse) =>
    borradores[actividad.id] ?? periodosDeSegmentos(actividad.segmentos);

  const periodosVisibles = (actividad: ActividadCronogramaResponse) =>
    vistaArrastre?.actividadId === actividad.id
      ? vistaArrastre.periodos
      : periodosGuardados(actividad);

  const fijosDe = (actividad: ActividadCronogramaResponse) =>
    fijosSesion[actividad.id] ?? detectarFijos(actividad.avancePorPeriodo);

  const alternarCapitulo = useCallback((id: string) => {
    setExpandidos((actuales) => {
      const siguientes = new Set(actuales);
      if (siguientes.has(id)) siguientes.delete(id);
      else siguientes.add(id);
      return siguientes;
    });
  }, []);

  // Un aviso pendiente no debe saltar después de salir del Gantt.
  useEffect(() => () => clearTimeout(aviso.current), []);

  const cerrarIndicador = (exito: boolean) => {
    if (enCurso.current > 0) return;
    if (!exito) {
      setIndicador(null);
      return;
    }
    const espera = Math.max(0, SPINNER_MINIMO_MS - (ahora() - inicioGuardado.current));
    aviso.current = setTimeout(() => {
      setIndicador("guardado");
      aviso.current = setTimeout(() => setIndicador(null), CHECK_VISIBLE_MS);
    }, espera);
  };

  /**
   * Guardado automático. Las peticiones de una misma actividad se encolan
   * para que lleguen en orden: cada una manda el conjunto completo, así que
   * la última en llegar es la que manda. Los meses fijos que sigan activos
   * conservan su valor; el resto se reparte (ver `programacionGantt`).
   */
  const guardar = (
    actividad: ActividadCronogramaResponse,
    siguientes: number[],
    fijosPedidos?: Fijos,
  ) => {
    const id = actividad.id;
    const fijos = fijosEn(fijosPedidos ?? fijosDe(actividad), siguientes);
    if (
      mismosPeriodos(periodosGuardados(actividad), siguientes) &&
      mismosFijos(fijosEn(fijosDe(actividad), siguientes), fijos)
    ) {
      return;
    }
    const version = (versiones.current.get(id) ?? 0) + 1;
    versiones.current.set(id, version);
    setBorradores((actuales) => ({ ...actuales, [id]: siguientes }));
    setFijosSesion((actuales) => ({ ...actuales, [id]: fijos }));
    setError(null);
    if (enCurso.current === 0) inicioGuardado.current = ahora();
    enCurso.current += 1;
    clearTimeout(aviso.current);
    setIndicador("guardando");

    const cuerpo = cuerpoProgramacion(
      siguientes,
      aUnidadesPorcentaje(actividad.pesoPonderado),
      fijos,
    );
    const previa = colas.current.get(id) ?? Promise.resolve();
    const tarea = previa.then(() => programar({ actividadId: id, body: cuerpo }));
    colas.current.set(
      id,
      tarea.catch(() => undefined),
    );

    const cerrar = async (fallo: ErrorGuardado) => {
      // Al guardar bien, `useProgramarActividad` ya pidió las vistas: se espera
      // a esa petición en vez de repetirla. Si falló, se piden aquí.
      await queryClient.invalidateQueries(
        { queryKey: qk.cronogramaVistas(cronogramaId) },
        { cancelRefetch: false },
      );
      enCurso.current -= 1;
      if (versiones.current.get(id) === version) {
        setBorradores(({ [id]: _descartado, ...resto }) => resto);
        if (fallo) {
          setFijosSesion(({ [id]: _descartado, ...resto }) => resto);
          setError(fallo);
        }
      }
      cerrarIndicador(!fallo);
    };
    tarea.then(
      () => cerrar(null),
      () =>
        cerrar({
          mensaje: `No se pudo guardar «${actividad.descripcion}»; se restauró la programación del servidor.`,
        }),
    );
  };

  /** Desde la lista de pendientes: abre su capítulo, la centra y la resalta. */
  const irAActividad = (actividad: ActividadCronogramaResponse) => {
    setExpandidos((actuales) => new Set([...actuales, ...ancestrosDe(capitulos, actividad.id)]));
    setResaltada(actividad.id);
    setTimeout(() => {
      const fila = document.getElementById(`gantt-actividad-${actividad.id}`);
      fila?.scrollIntoView?.({ block: "center", behavior: "smooth" });
      fila
        ?.querySelector<HTMLElement>("button[aria-label^='Agregar'], [role='button']")
        ?.focus({ preventScroll: true });
    }, 0);
    setTimeout(() => setResaltada((actual) => (actual === actividad.id ? null : actual)), 2500);
  };

  const capturar = (event: ReactPointerEvent<HTMLElement>) => {
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // JSDOM no implementa pointer capture; el navegador sí lo usa durante drag.
    }
  };

  const iniciarArrastreSegmento = (
    event: ReactPointerEvent<HTMLElement>,
    actividad: ActividadCronogramaResponse,
    segmento: SegmentoResponse,
    operacion: "mover" | "inicio" | "fin",
  ) => {
    if (event.button !== 0) return;
    omitirClick.current = false;
    arrastre.current = {
      tipo: "segmento",
      actividad,
      segmento,
      operacion,
      inicioX: event.clientX,
      base: periodosVisibles(actividad),
    };
    ultimoArrastre.current = null;
    capturar(event);
  };

  const iniciarCreacion = (
    event: ReactPointerEvent<HTMLButtonElement>,
    actividad: ActividadCronogramaResponse,
    periodo: number,
  ) => {
    if (event.button !== 0) return;
    omitirClick.current = false;
    const grilla = event.currentTarget.parentElement;
    const izquierda = grilla ? grilla.getBoundingClientRect().left : 0;
    arrastre.current = {
      tipo: "crear",
      actividad,
      ancla: periodo,
      izquierda,
      base: periodosVisibles(actividad),
    };
    ultimoArrastre.current = null;
    capturar(event);
  };

  const moverArrastre = (event: ReactPointerEvent<HTMLElement>) => {
    const actual = arrastre.current;
    if (!actual) return;
    let resultado: ResultadoArrastre;
    if (actual.tipo === "crear") {
      const periodo = limitar(
        Math.floor((event.clientX - actual.izquierda) / anchoPeriodo) + 1,
        1,
        numeroPeriodos,
      );
      if (periodo === actual.ancla && !ultimoArrastre.current) return;
      resultado = { periodos: agregarRango(actual.base, actual.ancla, periodo) };
    } else {
      const delta = Math.round((event.clientX - actual.inicioX) / anchoPeriodo);
      if (delta === 0 && !ultimoArrastre.current) return;
      if (actual.operacion === "mover") {
        const permitido = deltaPermitido(actual.segmento, delta, numeroPeriodos);
        resultado = {
          periodos: moverSegmento(actual.base, actual.segmento, delta, numeroPeriodos),
          // Un mes fijado viaja con su barra.
          fijos: desplazarFijos(fijosDe(actual.actividad), actual.segmento, permitido),
        };
      } else {
        resultado = {
          periodos: redimensionarSegmento(
            actual.base,
            actual.segmento,
            actual.operacion,
            delta,
            numeroPeriodos,
          ),
        };
      }
    }
    ultimoArrastre.current = resultado;
    // El puntero manda decenas de eventos por período: solo se repinta al cambiar.
    setVistaArrastre((previa) =>
      previa?.actividadId === actual.actividad.id &&
      mismosPeriodos(previa.periodos, resultado.periodos)
        ? previa
        : { actividadId: actual.actividad.id, periodos: resultado.periodos },
    );
  };

  const finalizarArrastre = (event: ReactPointerEvent<HTMLElement>) => {
    const actual = arrastre.current;
    if (!actual) return;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // JSDOM no implementa pointer capture.
    }
    arrastre.current = null;
    const resultado = ultimoArrastre.current;
    ultimoArrastre.current = null;
    setVistaArrastre(null);
    if (resultado) {
      // Hubo arrastre: el clic que el navegador dispara al soltar no debe
      // volver a agregar el período de origen.
      omitirClick.current = true;
      guardar(actual.actividad, resultado.periodos, resultado.fijos);
    }
  };

  const accionesDe = (actividad: ActividadCronogramaResponse): AccionesSegmento => {
    const actuales = () => periodosGuardados(actividad);
    return {
      onPointerDown: (event, segmento, operacion) =>
        iniciarArrastreSegmento(event, actividad, segmento, operacion),
      onKeyDown: (event, segmento) => {
        const base = actuales();
        if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
          event.preventDefault();
          const delta = event.key === "ArrowRight" ? 1 : -1;
          if (event.shiftKey) {
            guardar(actividad, redimensionarSegmento(base, segmento, "fin", delta, numeroPeriodos));
          } else {
            const permitido = deltaPermitido(segmento, delta, numeroPeriodos);
            guardar(
              actividad,
              moverSegmento(base, segmento, delta, numeroPeriodos),
              desplazarFijos(fijosDe(actividad), segmento, permitido),
            );
          }
        } else if (event.key === "Delete" || event.key === "Backspace") {
          event.preventDefault();
          guardar(actividad, eliminarSegmento(base, segmento));
        } else if (event.key === "Enter") {
          event.preventDefault();
          setEdicion({ actividad, periodo: segmento.inicio });
        }
      },
      onCortar: (periodo) => guardar(actividad, quitarPeriodo(actuales(), periodo)),
      onUnir: (anterior, siguiente) =>
        guardar(actividad, unirSegmentos(actuales(), anterior, siguiente)),
      onEliminar: (segmento) => guardar(actividad, eliminarSegmento(actuales(), segmento)),
      onEditar: (periodo) => setEdicion({ actividad, periodo }),
    };
  };

  const gestos = useGestosEstables({
    crear: iniciarCreacion,
    moverPuntero: moverArrastre,
    soltarPuntero: finalizarArrastre,
    clicCelda: (actividad, periodo) => {
      if (omitirClick.current) {
        omitirClick.current = false;
        return;
      }
      guardar(actividad, agregarRango(periodosGuardados(actividad), periodo, periodo));
    },
    accionesDe,
  });

  return (
    <section aria-labelledby="gantt-jerarquico-titulo" className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="gantt-jerarquico-titulo" className="text-base font-semibold">
            Gantt jerárquico
          </h2>
          <p className="text-sm text-muted-foreground">
            Haz clic o arrastra sobre un {unidad} vacío para agregar una barra; arrastra la barra
            para moverla y sus bordes para estirarla o reducirla. Doble clic en un {unidad} fija su
            peso; con clic derecho también puedes cortar o unir. El resto del peso se reparte solo y
            todo se guarda al soltar.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <output aria-live="polite" className="flex size-5 items-center justify-center">
            {indicador === "guardando" && (
              <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden="true" />
            )}
            {indicador === "guardado" && (
              <CheckIcon
                className="size-4 text-exito-texto animate-in fade-in zoom-in-50 duration-300"
                aria-hidden="true"
              />
            )}
            <span className="sr-only">
              {indicador === "guardando"
                ? "Guardando…"
                : indicador === "guardado"
                  ? "Cambios guardados"
                  : ""}
            </span>
          </output>
          <DescargaCronograma
            presupuestoId={presupuestoId}
            actividades={cronograma.actividades}
            onIrAActividad={irAActividad}
          />
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error.mensaje}
        </p>
      )}

      {edicion && (
        <DialogoRepartoMes
          onOpenChange={(abierto) => {
            if (!abierto) setEdicion(null);
          }}
          onGuardar={(fijos) => {
            guardar(edicion.actividad, periodosGuardados(edicion.actividad), fijos);
            setEdicion(null);
          }}
          actividad={edicion.actividad}
          periodo={edicion.periodo}
          periodos={periodosGuardados(edicion.actividad)}
          fijos={fijosDe(edicion.actividad)}
          unidadTiempo={cronograma.unidadTiempo}
        />
      )}

      <div ref={scrollerRef} className="max-h-[min(78vh,50rem)] overflow-auto rounded-lg border">
        <table
          className="mx-auto table-fixed border-collapse text-sm select-none"
          // `width` explícito (no `minWidth`): con `table-layout: fixed` y
          // `width: auto`, el navegador usa el ancho del contenedor en vez
          // de la suma real de columnas, así que los anchos declarados dejan
          // de coincidir con lo renderizado y aparece un scroll horizontal
          // fantasma de unos pocos píxeles.
          style={{ width: IDENTITY_WIDTH + periodos.length * anchoPeriodo }}
        >
          <caption className="sr-only">
            Gantt jerárquico por capítulos, rubros, actividades y períodos
          </caption>
          <colgroup>
            <col style={{ width: IDENTITY_WIDTHS.item }} />
            <col style={{ width: IDENTITY_WIDTHS.descripcion }} />
            <col style={{ width: IDENTITY_WIDTHS.peso }} />
            <col span={periodos.length} style={{ width: anchoPeriodo }} />
          </colgroup>
          <thead className="sticky top-0 z-30 bg-muted/95">
            <tr className="border-b">
              <th
                scope="col"
                className="sticky left-0 z-40 border-r bg-muted px-2 py-1.5 text-left font-medium"
                style={{ width: IDENTITY_WIDTHS.item }}
              >
                Ítem
              </th>
              <th
                scope="col"
                className="sticky z-40 border-r bg-muted px-3 py-1.5 text-left font-medium"
                style={{ left: IDENTITY_WIDTHS.item, width: IDENTITY_WIDTHS.descripcion }}
              >
                Descripción
              </th>
              <th
                scope="col"
                className="sticky z-40 border-r bg-muted px-2 py-1.5 text-right font-medium"
                style={{
                  left: IDENTITY_WIDTHS.item + IDENTITY_WIDTHS.descripcion,
                  width: IDENTITY_WIDTHS.peso,
                }}
              >
                Peso (%)
              </th>
              <th scope="col" colSpan={periodos.length} className="p-0">
                <div className="grid" style={estiloGrilla(periodos, anchoPeriodo)}>
                  {periodos.map((periodo) => (
                    <span key={periodo} className="border-l px-2 py-1.5 text-center font-medium">
                      {etiquetaPeriodo(cronograma.unidadTiempo, periodo)}
                    </span>
                  ))}
                </div>
              </th>
            </tr>
          </thead>
          <tbody>
            {filas.map((fila) => {
              const comun = { nivel: fila.nivel, periodos, anchoPeriodo };
              if (fila.tipo === "capitulo") {
                const { capitulo } = fila;
                const rango = rangos.get(capitulo.id);
                return (
                  <FilaCapitulo
                    key={fila.clave}
                    {...comun}
                    capitulo={capitulo}
                    tieneHijos={fila.tieneHijos}
                    expandido={expandidos.has(capitulo.id)}
                    peso={pesos.get(capitulo.id) ?? 0}
                    inicio={rango?.inicio}
                    fin={rango?.fin}
                    onAlternar={alternarCapitulo}
                  />
                );
              }
              if (fila.tipo === "rubro") {
                return <FilaRubro key={fila.clave} {...comun} rubro={fila.rubro} />;
              }
              const { actividad } = fila;
              return (
                <FilaActividad
                  key={fila.clave}
                  {...comun}
                  actividad={actividad}
                  unidadTiempo={cronograma.unidadTiempo}
                  resaltada={resaltada === actividad.id}
                  borrador={borradores[actividad.id]}
                  arrastrados={
                    vistaArrastre?.actividadId === actividad.id ? vistaArrastre.periodos : undefined
                  }
                  fijosSesion={fijosSesion[actividad.id]}
                  gestos={gestos}
                />
              );
            })}
            {(["Avance por período", "Avance acumulado"] as const).map((titulo, index) => (
              <tr key={titulo} className="border-b bg-muted/30">
                <th
                  scope="row"
                  colSpan={3}
                  className="sticky left-0 z-20 border-r bg-[color-mix(in_oklab,var(--muted)_30%,var(--background))] px-3 py-1.5 text-left text-xs font-medium"
                  style={{ width: IDENTITY_WIDTH }}
                >
                  {titulo}
                </th>
                <td colSpan={periodos.length} className="p-0">
                  <SummaryTimeline
                    periodos={periodos}
                    periodWidth={anchoPeriodo}
                    valores={index === 0 ? cronograma.avancePorPeriodo : cronograma.avanceAcumulado}
                    coloreado={index === 1}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
