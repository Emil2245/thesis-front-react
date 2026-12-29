import type { AdvertenciaPlantillaResponse } from "@/api/contract";
import { ESCALA_DINERO, formatearMoneda } from "@/lib/decimal";

/** Motivos con los que la fila queda sin precio; con los demás sí lo tiene. */
const SIN_PRECIO = new Set(["no-existe-en-base-proyecto", "codigo-de-otro-insumo"]);

/** Para `classNames` del toast: los avisos van en líneas separadas por `\n`. */
export const CLASES_AVISO = { description: "whitespace-pre-line [overflow-wrap:anywhere]" };

const yMas = (total: number, maximo: number) =>
  total > maximo ? [`…y ${total - maximo} más`] : [];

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

/** Aviso de los insumos con otro precio; `null` si no hay. */
function avisoDePrecios(advertencias: AdvertenciaPlantillaResponse[], maximo: number) {
  const lineas = lineasDePrecio(advertencias);
  if (lineas.length === 0) return null;
  return {
    titulo:
      lineas.length === 1
        ? "1 insumo tiene otro precio en tu proyecto"
        : `${lineas.length} insumos tienen otro precio en tu proyecto`,
    descripcion: [
      ...lineas.slice(0, maximo),
      ...yMas(lineas.length, maximo),
      "Se usó el de tu proyecto. Si prefieres otro, edita el insumo en tu proyecto.",
    ].join("\n"),
  };
}

/** Una línea por insumo, con su código: el `mensaje` habla de «ese código» sin decir cuál. */
export function lineasDeAvisos(advertencias: AdvertenciaPlantillaResponse[], maximo = 4): string {
  const sinPrecioPrimero = [
    ...advertencias.filter((a) => SIN_PRECIO.has(a.motivo)),
    ...advertencias.filter((a) => !SIN_PRECIO.has(a.motivo)),
  ];
  const lineas = [...new Set(sinPrecioPrimero.map(lineaDe))];
  return [...lineas.slice(0, maximo), ...yMas(lineas.length, maximo)].join("\n");
}

const contar = (advertencias: AdvertenciaPlantillaResponse[]) =>
  new Set(advertencias.map((a) => a.insumoCodigo)).size;

/** Aviso al crear un proyecto desde una plantilla, que puede traer decenas de advertencias. */
export function avisoDeProyecto(advertencias: AdvertenciaPlantillaResponse[]) {
  const noExisten = advertencias.filter((a) => a.motivo === "no-existe-en-base-proyecto");
  const deOtro = advertencias.filter((a) => a.motivo === "codigo-de-otro-insumo");
  const conPrecio = advertencias.filter((a) => !SIN_PRECIO.has(a.motivo) && !esOtroPrecio(a));

  const sinPrecio = contar([...noExisten, ...deOtro]);
  const derivados = contar(conPrecio);
  const tituloDerivados =
    derivados === 1
      ? "1 insumo de la plantilla se agregó con otro código"
      : `${derivados} insumos de la plantilla se agregaron con otro código`;

  const partes: string[] = [];
  if (noExisten.length > 0) {
    const codigos = [...new Set(noExisten.map((a) => a.insumoCodigo))];
    const lista = [codigos.slice(0, 10).join(", "), ...yMas(codigos.length, 10)].join(" ");
    partes.push(`Completa el precio o agrega el insumo en la base del proyecto: ${lista}`);
  }
  if (deOtro.length > 0) partes.push(lineasDeAvisos(deOtro, 2));
  if (conPrecio.length > 0) {
    const lineas = lineasDeAvisos(conPrecio, 2);
    partes.push(sinPrecio > 0 ? `${tituloDerivados}:\n${lineas}` : lineas);
  }
  const precios = avisoDePrecios(advertencias, 2);
  if (precios && partes.length === 0) return precios;
  if (precios) partes.push(`${precios.titulo}:\n${precios.descripcion}`);

  const tituloSinPrecio =
    sinPrecio === 1
      ? "1 insumo de la plantilla quedó sin precio"
      : `${sinPrecio} insumos de la plantilla quedaron sin precio`;
  return {
    titulo: sinPrecio > 0 ? tituloSinPrecio : tituloDerivados,
    descripcion: partes.join("\n\n"),
  };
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
