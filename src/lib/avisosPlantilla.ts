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

/** El proyecto ya tenía el insumo a otro precio y conserva el suyo: no hay nada que arreglar. */
const esOtroPrecio = (a: AdvertenciaPlantillaResponse) => a.motivo === "insumo-con-otro-precio";

const precio = (valor?: number) => formatearMoneda(valor, { min: 2, max: ESCALA_DINERO });

/** Los insumos que ya estaban en el proyecto a otro precio, una vez cada uno; `null` si no hay. */
function avisoDePrecios(advertencias: AdvertenciaPlantillaResponse[], maximo: number) {
  const insumos = new Map(
    advertencias.filter(esOtroPrecio).map((a) => [a.codigoProyecto ?? a.insumoCodigo, a]),
  );
  if (insumos.size === 0) return null;
  const lineas = [...insumos.values()].map(
    (a) =>
      `${acortar(a.insumoDescripcion ?? a.insumoCodigo)} (${a.insumoUnidad}): ` +
      `${precio(a.precioProyecto)} en tu proyecto, ${precio(a.precioReferencia)} en la base`,
  );
  return {
    titulo:
      insumos.size === 1
        ? "1 insumo ya estaba en tu proyecto a otro precio"
        : `${insumos.size} insumos ya estaban en tu proyecto a otro precio`,
    descripcion: [
      ...lineas.slice(0, maximo),
      ...yMas(lineas.length, maximo),
      "Se usó el de tu proyecto, no el de la base de insumos. Si quieres cambiarlo, edita el insumo en el proyecto.",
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

/** Un solo aviso para todas las plantillas agregadas a la vez (hasta 20); `null` si no hay nada que revisar. */
export function avisoDePlantillas(
  resultados: { plantillaNombre: string; advertencias: AdvertenciaPlantillaResponse[] }[],
) {
  // Los precios van juntos al final: suelen ser los mismos insumos en todas las plantillas.
  const todas = resultados.flatMap((r) => r.advertencias);
  const conAvisos = resultados
    .map((r) => ({
      nombre: acortar(r.plantillaNombre),
      advertencias: r.advertencias.filter((a) => !esOtroPrecio(a)),
    }))
    .filter((r) => r.advertencias.length > 0);
  const [primera] = conAvisos;
  if (!primera) return avisoDePrecios(todas, 4);

  const precios = avisoDePrecios(todas, 2);
  const alFinal = precios ? [`${precios.titulo}:\n${precios.descripcion}`] : [];
  if (conAvisos.length === 1) {
    return {
      titulo: primera.nombre,
      descripcion: [lineasDeAvisos(primera.advertencias), ...alFinal].join("\n\n"),
    };
  }

  const vistas = new Set<string>();
  const partes = conAvisos.slice(0, 3).map(({ nombre, advertencias }) => {
    const nuevas = advertencias.filter((a) => !vistas.has(lineaDe(a)));
    for (const a of nuevas) vistas.add(lineaDe(a));
    return nuevas.length > 0
      ? `${nombre}\n${lineasDeAvisos(nuevas, 2)}`
      : `${nombre}\nLos mismos avisos que las anteriores`;
  });
  const resto = conAvisos.length - partes.length;
  if (resto > 0) partes.push(resto === 1 ? "…y 1 plantilla más" : `…y ${resto} plantillas más`);
  return {
    titulo: `${conAvisos.length} plantillas necesitan revisión`,
    descripcion: [...partes, ...alFinal].join("\n\n"),
  };
}
