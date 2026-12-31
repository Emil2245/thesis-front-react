import { useCallback, useMemo, useRef, type RefObject, type SyntheticEvent } from "react";
import { defaultRangeExtractor, useVirtualizer, type Range } from "@tanstack/react-virtual";

/** Desde este número de filas se pintan solo las cercanas; por debajo, todas. */
export const MINIMO_FILAS_VIRTUALES = 100;

/** Lo que recibe cada fila para que la lista la reconozca, la mida y la numere. */
export type FilaMedible = {
  clave: string;
  /** Posición en la lista completa; solo si no se pintan todas las filas. */
  indice?: number;
  medir?: (fila: HTMLTableRowElement | null) => void;
};

/** Atributos del `<tr>` de una fila de `useFilasVirtuales`. */
export const atributosDeFila = ({ clave, indice, medir }: FilaMedible) => ({
  ref: medir,
  "data-clave": clave,
  "data-index": indice,
  // La fila 1 es la cabecera de la tabla.
  "aria-rowindex": indice === undefined ? undefined : indice + 2,
});

export type FilaVisible = {
  clave: string;
  indice: number;
  /** Alto de las filas sin pintar que hay justo antes de esta. */
  hueco: number;
};

const claveDe = (evento: SyntheticEvent) =>
  (evento.target as Element).closest<HTMLElement>("tr[data-clave]")?.dataset.clave;

/**
 * Filas de una tabla larga que hay que pintar: las visibles y un margen.
 *
 * La fila con el foco y la última que se pulsó no se desmontan aunque queden
 * lejos: ahí puede haber una cantidad a medio escribir, un menú abierto o una
 * barra que se está arrastrando. Se guardan por separado porque en una pantalla
 * táctil se arrastra la lista desde otra fila sin mover el foco.
 */
export function useFilasVirtuales({
  claves,
  contenedor,
  altoEstimado,
}: {
  claves: string[];
  contenedor: RefObject<HTMLElement | null>;
  /** Alto aproximado de una fila que aún no se ha pintado; luego se mide. */
  altoEstimado: (indice: number) => number;
}) {
  const virtual = claves.length >= MINIMO_FILAS_VIRTUALES;
  const conFoco = useRef<string>(undefined);
  const pulsada = useRef<string>(undefined);
  const indices = useMemo(() => new Map(claves.map((clave, i) => [clave, i])), [claves]);

  const virtualizador = useVirtualizer<HTMLElement, HTMLTableRowElement>({
    count: claves.length,
    enabled: virtual,
    getScrollElement: () => contenedor.current,
    estimateSize: altoEstimado,
    getItemKey: useCallback((i: number) => claves[i] ?? i, [claves]),
    overscan: 12,
    rangeExtractor: useCallback(
      (rango: Range) => {
        const pintadas = new Set(defaultRangeExtractor(rango));
        const foco = indices.get(conFoco.current ?? "");
        // Con sus vecinas, para que el tabulador siga desde ahí.
        if (foco !== undefined) for (const i of [foco - 1, foco, foco + 1]) pintadas.add(i);
        const pulsadaEn = indices.get(pulsada.current ?? "");
        if (pulsadaEn !== undefined) pintadas.add(pulsadaEn);
        return [...pintadas].filter((i) => i >= 0 && i < rango.count).sort((a, b) => a - b);
      },
      [indices],
    ),
  });

  // Los eventos de un menú abierto también llegan aquí, pero no salen de ninguna fila.
  const recordarFoco = useCallback((evento: SyntheticEvent) => {
    conFoco.current = claveDe(evento) ?? conFoco.current;
  }, []);
  const recordarPulsada = useCallback((evento: SyntheticEvent) => {
    pulsada.current = claveDe(evento) ?? pulsada.current;
  }, []);

  let filas: FilaVisible[];
  let final = 0;
  if (virtual) {
    let fin = 0;
    filas = virtualizador.getVirtualItems().map((item) => {
      const hueco = item.start - fin;
      fin = item.end;
      return { clave: claves[item.index] ?? "", indice: item.index, hueco };
    });
    final = virtualizador.getTotalSize() - fin;
  } else {
    filas = claves.map((clave, indice) => ({ clave, indice, hueco: 0 }));
  }

  return {
    virtual,
    filas,
    /** Alto de las filas sin pintar que quedan después de la última. */
    final,
    medibleDe: (indice: number): FilaMedible => ({
      clave: claves[indice] ?? "",
      indice: virtual ? indice : undefined,
      medir: virtual ? virtualizador.measureElement : undefined,
    }),
    /** Desplaza la lista hasta la fila, que puede no estar pintada todavía. */
    acercar: (clave: string) => {
      const indice = indices.get(clave);
      if (virtual && indice !== undefined) {
        virtualizador.scrollToIndex(indice, { align: "center" });
      }
    },
    /** Va en el elemento con desplazamiento. */
    propsContenedor: {
      onFocusCapture: recordarFoco,
      onPointerDownCapture: recordarPulsada,
      // Al medir una fila ya se corrige la posición; que no la corrija también el navegador.
      style: virtual ? ({ overflowAnchor: "none" } as const) : undefined,
    },
  };
}
