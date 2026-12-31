import type { AdvertenciaPlantillaResponse } from "@/api/contract";
import { ESCALA_DINERO, formatearMoneda } from "@/lib/decimal";

/** Motivos con los que la fila queda sin precio; con los demás sí lo tiene. */
const SIN_PRECIO = new Set(["no-existe-en-base-proyecto", "codigo-de-otro-insumo"]);

/** En la biblioteca hay nombres de más de 200 caracteres, que llenarían el aviso. */
const acortar = (nombre: string) =>
  nombre.length > 80 ? `${nombre.slice(0, 79).trimEnd()}…` : nombre;

const lineaDe = (a: AdvertenciaPlantillaResponse) => `${a.insumoCodigo}: ${a.mensaje}`;

/** El insumo tiene otro precio en el proyecto, y se usa ese: no hay nada que arreglar. */
const esOtroPrecio = (a: AdvertenciaPlantillaResponse) => a.motivo === "insumo-con-otro-precio";

const LISTA = new Intl.ListFormat("es");

const precio = (valor?: number) => formatearMoneda(valor, { min: 2, max: ESCALA_DINERO });

/** Una línea por insumo con otro precio. El mismo puede venir de dos bases con dos precios: se dicen los dos. */
function lineasDePrecio(advertencias: AdvertenciaPlantillaResponse[]): string[] {
  const insumos = new Map<string, { inicio: string; enBases: Set<string> }>();
  for (const a of advertencias.filter(esOtroPrecio)) {
    const clave = a.codigoProyecto ?? a.insumoCodigo;
    const insumo = insumos.get(clave) ?? {
      inicio:
        `${acortar(a.insumoDescripcion ?? a.insumoCodigo)} (${a.insumoUnidad}): ` +
        `${precio(a.precioProyecto)} en tu proyecto`,
      enBases: new Set(),
    };
    insumo.enBases.add(precio(a.precioReferencia));
    insumos.set(clave, insumo);
  }
  return [...insumos.values()].map(
    ({ inicio, enBases }) =>
      `${inicio}, ${LISTA.format(enBases)} en ${enBases.size > 1 ? "las bases" : "la base"}`,
  );
}

/** Los insumos sobre los que hay algo que decir al usar una o varias plantillas, cada uno una vez. */
export interface DetalleAvisos {
  /** Con las plantillas que lo usan, para saber qué APU completar. */
  sinPrecio: { texto: string; plantillas: string[] }[];
  otroPrecio: string[];
  otroCodigo: string[];
}

export function agruparAvisos(
  resultados: { plantillaNombre: string; advertencias: AdvertenciaPlantillaResponse[] }[],
): DetalleAvisos {
  const sinPrecio = new Map<string, string[]>();
  for (const { plantillaNombre, advertencias } of resultados) {
    for (const texto of new Set(
      advertencias.filter((a) => SIN_PRECIO.has(a.motivo)).map(lineaDe),
    )) {
      sinPrecio.set(texto, [...(sinPrecio.get(texto) ?? []), acortar(plantillaNombre)]);
    }
  }
  const todas = resultados.flatMap((r) => r.advertencias);
  return {
    sinPrecio: [...sinPrecio].map(([texto, plantillas]) => ({ texto, plantillas })),
    otroPrecio: lineasDePrecio(todas),
    otroCodigo: [
      ...new Set(
        todas.filter((a) => !SIN_PRECIO.has(a.motivo) && !esOtroPrecio(a)).map((a) => a.mensaje),
      ),
    ],
  };
}

/** «Insumos: 2 sin precio · 1 con otro código»; vacío si no hay nada que decir. */
export function resumirAvisos({ sinPrecio, otroPrecio, otroCodigo }: DetalleAvisos): string {
  const partes = [
    sinPrecio.length > 0 && `${sinPrecio.length} sin precio`,
    otroPrecio.length > 0 && `${otroPrecio.length} con otro precio`,
    otroCodigo.length > 0 && `${otroCodigo.length} con otro código`,
  ].filter(Boolean);
  return partes.length > 0 ? `Insumos: ${partes.join(" · ")}` : "";
}
