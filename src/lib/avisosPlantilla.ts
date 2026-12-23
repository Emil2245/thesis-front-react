import type { AdvertenciaPlantillaResponse } from "@/api/contract";

/** Motivos con los que la fila queda sin precio; con los demás sí lo tiene. */
const SIN_PRECIO = new Set(["no-existe-en-base-proyecto", "codigo-de-otro-insumo"]);

/** Para `classNames` del toast: los avisos van en líneas separadas por `\n`. */
export const CLASES_AVISO = { description: "whitespace-pre-line [overflow-wrap:anywhere]" };

const yMas = (total: number, maximo: number) =>
  total > maximo ? [`…y ${total - maximo} más`] : [];

/** Una línea por insumo, con su código: el `mensaje` habla de «ese código» sin decir cuál. */
export function lineasDeAvisos(advertencias: AdvertenciaPlantillaResponse[], maximo = 4): string {
  const sinPrecioPrimero = [
    ...advertencias.filter((a) => SIN_PRECIO.has(a.motivo)),
    ...advertencias.filter((a) => !SIN_PRECIO.has(a.motivo)),
  ];
  const lineas = [...new Set(sinPrecioPrimero.map((a) => `${a.insumoCodigo}: ${a.mensaje}`))];
  return [...lineas.slice(0, maximo), ...yMas(lineas.length, maximo)].join("\n");
}

const contar = (advertencias: AdvertenciaPlantillaResponse[]) =>
  new Set(advertencias.map((a) => a.insumoCodigo)).size;

/** Aviso al crear un proyecto desde una plantilla, que puede traer decenas de advertencias. */
export function avisoDeProyecto(advertencias: AdvertenciaPlantillaResponse[]) {
  const noExisten = advertencias.filter((a) => a.motivo === "no-existe-en-base-proyecto");
  const deOtro = advertencias.filter((a) => a.motivo === "codigo-de-otro-insumo");
  const conPrecio = advertencias.filter((a) => !SIN_PRECIO.has(a.motivo));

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
    partes.push(`Complete el precio o agregue el insumo en la base del proyecto: ${lista}`);
  }
  if (deOtro.length > 0) partes.push(lineasDeAvisos(deOtro, 2));
  if (conPrecio.length > 0) {
    const lineas = lineasDeAvisos(conPrecio, 2);
    partes.push(sinPrecio > 0 ? `${tituloDerivados}:\n${lineas}` : lineas);
  }

  const tituloSinPrecio =
    sinPrecio === 1
      ? "1 insumo de la plantilla quedó sin precio"
      : `${sinPrecio} insumos de la plantilla quedaron sin precio`;
  return {
    titulo: sinPrecio > 0 ? tituloSinPrecio : tituloDerivados,
    descripcion: partes.join("\n\n"),
  };
}
