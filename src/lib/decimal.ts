export type Decimal = string & { readonly __brand: "Decimal" };

export const asDecimal = (v: string): Decimal => v as Decimal;

export const DECIMAL_ZERO = asDecimal("0.000000");

// Requisito de negocio 2026-09-11: punto para decimales, coma para miles,
// en todo el frontend — es la convención opuesta a la de es-EC
// (`Intl.NumberFormat('es-EC')` da coma decimal / punto de miles).
// en-US produce exactamente la convención pedida sin tocar cada función.
const LOCALE = "en-US";

/** Decimales con que se muestra una cifra: fijos, o entre un mínimo y un máximo sin ceros de más. */
export type DecimalesVisibles = number | { min: number; max: number };

// Crear un `Intl.NumberFormat` cuesta mucho más que usarlo, y aquí solo hay un
// puñado de combinaciones: cada una se crea una vez.
const formatos = new Map<string, Intl.NumberFormat>();

function formatoDe(style: "decimal" | "currency" | "percent", min: number, max: number) {
  const clave = `${style}-${min}-${max}`;
  let formato = formatos.get(clave);
  if (!formato) {
    formato = new Intl.NumberFormat(LOCALE, {
      style,
      currency: style === "currency" ? "USD" : undefined,
      minimumFractionDigits: min,
      maximumFractionDigits: max,
    });
    formatos.set(clave, formato);
  }
  return formato;
}

const rangoDeDecimales = (dp: DecimalesVisibles) =>
  typeof dp === "number" ? { min: dp, max: dp } : dp;

export function formatearMoneda(
  valor: Decimal | number | null | undefined,
  dp: DecimalesVisibles = 2,
): string {
  if (valor == null || valor === "") return "—";
  const n = Number(valor);
  if (!Number.isFinite(n)) return "—";
  const { min, max } = rangoDeDecimales(dp);
  return formatoDe("currency", min, max).format(n);
}

export function formatearNumero(
  valor: Decimal | number | null | undefined,
  { min = 2, max = 4 }: { min?: number; max?: number } = {},
): string {
  if (valor == null || valor === "") return "—";
  const n = Number(valor);
  if (!Number.isFinite(n)) return "—";
  return formatoDe("decimal", min, max).format(n);
}

export function formatearPorcentaje(
  valor: Decimal | number | null | undefined,
  dp: DecimalesVisibles = ESCALA_PORCENTAJE,
): string {
  if (valor == null || valor === "") return "—";
  const n = Number(valor);
  if (!Number.isFinite(n)) return "—";
  const { min, max } = rangoDeDecimales(dp);
  return formatoDe("percent", min, max).format(n);
}

/**
 * El cronograma manda **puntos de porcentaje** (`"75.6757"` son
 * 75,6757 %), no la fracción que usa el resto del contrato (`"0.756757"`).
 * Pasarlos por `formatearPorcentaje` los multiplica por 100 y pinta
 * «7.567,57 %», que es lo que hacía la tabla de actividades.
 */
export function formatearPuntosPorcentaje(
  valor: Decimal | number | null | undefined,
  dp = ESCALA_PORCENTAJE,
): string {
  const n = formatearNumero(valor, { min: dp, max: dp });
  return n === "—" ? n : `${n} %`;
}

/** Decimales que trae un decimal string: `"25.2252"` → 4. */
export const escalaDe = (valor: string): number => (valor.split(".")[1] ?? "").length;

const sinEspacios = (entrada: string) => entrada.replace(/\s/g, "");

/** `1,234`: puede ser 1.234 (coma decimal) o 1234 (coma de miles). `0,125` no: ningún millar empieza por 0. */
const ENTRADA_AMBIGUA = /^-?[1-9]\d{0,2},\d{3}$/;

/**
 * Única lectura de números escritos por el usuario (H-8.5). El punto y la coma
 * valen como separador decimal; si aparecen los dos, el último es el decimal y
 * el otro, el de miles (`1.234,56` y `1,234.56`). El punto solo es siempre
 * decimal, igual que en los valores que muestra la aplicación. Una entrada
 * ambigua no se adivina: devuelve `null` (véase `mensajeEntradaDecimal`).
 */
export function parsearEntradaDecimal(entrada: string): Decimal | null {
  const texto = sinEspacios(entrada);
  if (ENTRADA_AMBIGUA.test(texto)) return null;
  if (/^-?\d+([.,]\d+)?$/.test(texto)) return asDecimal(texto.replace(",", "."));
  // Con separador de miles: grupos exactos de tres y, si hay decimales, el otro separador.
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(texto)) return asDecimal(texto.replaceAll(",", ""));
  if (/^-?\d{1,3}(\.\d{3})+,\d+$/.test(texto) || /^-?\d{1,3}(\.\d{3}){2,}$/.test(texto)) {
    return asDecimal(texto.replaceAll(".", "").replace(",", "."));
  }
  return null;
}

/** Explica por qué `parsearEntradaDecimal` rechazó la entrada; `general` es el mensaje si no es ambigua. */
export function mensajeEntradaDecimal(
  entrada: string,
  general = "Ingresa un número válido",
): string {
  const texto = sinEspacios(entrada);
  if (!ENTRADA_AMBIGUA.test(texto)) return general;
  return `«${texto}» puede leerse de dos formas: escribe ${texto.replace(",", ".")} o ${texto.replace(",", "")}`;
}

// Escalas que fija el backend: dinero 6 decimales, porcentajes 4, pesos y avances del cronograma 8.
export const ESCALA_DINERO = 6;
export const ESCALA_PORCENTAJE = 4;
export const ESCALA_AVANCE = 8;

// Un porcentaje a escala 4 (12,3456 %) es una fracción a escala 6 (0,123456).
const ESCALA_FRACCION = ESCALA_PORCENTAJE + 2;

/**
 * Recorta la cola que arrastra cualquier operación en float64:
 * `395115.32 - 355603.788` da `39511.53200000001`, no `39511.532`.
 *
 * Este módulo es el único sitio del repo autorizado a usar `toFixed`/`parseFloat` (ADR 9).
 */
export const cuantizar = (valor: number, escala: number): number => Number(valor.toFixed(escala));

/** Frontera de entrada: lo que teclea el usuario se cuantiza una sola vez, aquí. */
export function parsearEntradaNumerica(entrada: string, escala: number): number | null {
  const decimal = parsearEntradaDecimal(entrada);
  return decimal === null ? null : cuantizar(Number(decimal), escala);
}

// Se lee con más decimales de los que caben para que la validación vea los que sobran.
const ESCALA_LECTURA_PORCENTAJE = 8;
export const parsearPorcentaje = (entrada: string): number | null =>
  parsearEntradaNumerica(entrada, ESCALA_LECTURA_PORCENTAJE);

/**
 * Herramienta menor e indirectos se guardan como fracción `NUMERIC(7,6)`: el
 * porcentaje tecleado admite 4 decimales (12.7998 % = 0.127998).
 */
export const cabeEnPorcentajeCalculo = (porcentaje: number): boolean =>
  cuantizar(porcentaje, ESCALA_PORCENTAJE) === porcentaje;
export const MENSAJE_DECIMALES_PORCENTAJE_CALCULO = "Máximo 4 decimales";
/** 0.18 → "18.00%"; 0.127998 → "12.7998%" */
export const formatearPorcentajeCalculo = (valor: number | null | undefined): string =>
  formatearPorcentaje(valor, { min: 2, max: ESCALA_PORCENTAJE });

/**
 * El IVA y los rangos permitidos se guardan como fracción `NUMERIC(5,4)`: el
 * porcentaje tecleado no puede llevar más de 2 decimales. Con más, se redondea
 * en silencio.
 */
export const cabeEnPorcentajeGuardado = (porcentaje: number): boolean =>
  cuantizar(porcentaje, 2) === porcentaje;
export const MENSAJE_DECIMALES_PORCENTAJE = "Máximo 2 decimales";

/**
 * Un precio escrito a mano lleva 2 decimales como máximo. El importado por CSV
 * puede traer 6: se muestra a 2 y se conserva exacto mientras no se cambie.
 */
const ESCALA_PRECIO = 2;
export const MENSAJE_DECIMALES_PRECIO = "Máximo 2 decimales";
export const cabeEnPrecio = (precio: number): boolean =>
  cuantizar(precio, ESCALA_PRECIO) === precio;
/** 12.5 → "12.50"; 4.123457 → "4.12" */
export const precioParaCampo = (precio: number): string => precio.toFixed(ESCALA_PRECIO);
/** Aviso cuando el campo muestra el precio recortado. */
export const ayudaPrecioExacto = (precio: number | null | undefined): string | undefined =>
  precio == null || cabeEnPrecio(precio)
    ? undefined
    : `Valor exacto importado: ${precio}. Se conserva si no lo cambias.`;

/** 12,5 % → 0.125 */
export const porcentajeAFraccion = (porcentaje: number): number =>
  cuantizar(porcentaje / 100, ESCALA_FRACCION);

/** 12,5 % → "0.125000", para los endpoints que exigen decimal string. */
export const porcentajeAFraccionDecimal = (porcentaje: number): Decimal =>
  asDecimal(porcentajeAFraccion(porcentaje).toFixed(ESCALA_DINERO));

/** 0.125 → 12,5 % */
export const fraccionAPorcentaje = (fraccion: Decimal | number): number =>
  cuantizar(Number(fraccion) * 100, ESCALA_PORCENTAJE);

export function compararDecimal(a: Decimal, b: Decimal): number {
  const na = Number(a);
  const nb = Number(b);
  return na === nb ? 0 : na < nb ? -1 : 1;
}

export function esCero(valor: Decimal | number | null | undefined): boolean {
  if (valor == null) return true;
  if (typeof valor === "number") return valor === 0;
  return /^-?0+(\.0+)?$/.test(valor.trim());
}

/**
 * Avance del cronograma en unidades enteras de su última cifra: `"25.22520000"` → 2522520000.
 * Repartir en enteros (como `AvancePatchCalculos` del backend) garantiza que
 * la suma cuadre exacta con el peso; en float64 se escaparía una unidad.
 */
export function aUnidadesPorcentaje(valor: Decimal | string | null | undefined): number {
  if (valor == null) return 0;
  const [entero = "0", fraccion = ""] = valor.trim().split(".");
  const negativo = entero.startsWith("-");
  const decimales = fraccion.padEnd(ESCALA_AVANCE, "0").slice(0, ESCALA_AVANCE);
  const unidades = Math.abs(Number(entero)) * 10 ** ESCALA_AVANCE + Number(decimales);
  return negativo ? -unidades : unidades;
}

/** 2522520000 → `"25.22520000"`, el decimal string que exige `REEMPLAZAR_AVANCES`. */
export function deUnidadesPorcentaje(unidades: number): Decimal {
  const signo = unidades < 0 ? "-" : "";
  const abs = Math.abs(Math.trunc(unidades));
  const escala = 10 ** ESCALA_AVANCE;
  const fraccion = String(abs % escala).padStart(ESCALA_AVANCE, "0");
  return asDecimal(`${signo}${Math.floor(abs / escala)}.${fraccion}`);
}
