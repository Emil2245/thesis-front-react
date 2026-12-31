/** Los avisos del servidor llevan códigos y nombres internos: aquí se dicen con palabras de la pantalla. */
const TEXTOS: Record<string, string> = {
  "presupuesto-pu-cero": "Hay rubros con precio unitario cero.",
  "presupuesto-cantidad-cero": "Hay rubros con cantidad cero.",
  "presupuesto-sin-actividad": "Hay rubros sin actividad en el cronograma.",
  "presupuesto-filas-pendientes": "Hay rubros cuyo APU tiene filas sin insumo y con precio 0.",
  "cronograma-borrador": "El cronograma todavía no llega al 100 %.",
  "mspdi-fecha-inicio-requerida":
    "Falta la fecha de inicio del proyecto. Ponla con el botón Editar del resumen.",
  "cronograma-desactualizado":
    "El presupuesto cambió después de la última revisión del cronograma.",
};

export const textoDeExportacion = (codigo: string, delServidor: string) =>
  TEXTOS[codigo] ?? delServidor;
