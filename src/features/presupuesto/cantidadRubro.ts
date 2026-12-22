import {
  asDecimal,
  compararDecimal,
  escalaDe,
  ESCALA_DINERO,
  formatearNumero,
  mensajeEntradaDecimal,
  parsearEntradaDecimal,
  type Decimal,
} from "@/lib/decimal";

/** La cantidad completa: si el campo ocultara decimales, salir de él los perdería. */
export const cantidadParaCampo = (cantidad: string): string =>
  formatearNumero(asDecimal(cantidad), { min: 2, max: ESCALA_DINERO });

type Lectura =
  | { estado: "sin-cambio" }
  | { estado: "invalida"; mensaje: string }
  | { estado: "nueva"; cantidad: Decimal };

/** Decide qué hacer al salir del campo de cantidad de un rubro. */
export function leerCantidad(entrada: string, guardada: string): Lectura {
  const cantidad = parsearEntradaDecimal(entrada);
  if (cantidad === null) return { estado: "invalida", mensaje: mensajeEntradaDecimal(entrada) };
  if (compararDecimal(cantidad, asDecimal(guardada)) === 0) return { estado: "sin-cambio" };
  if (Number(cantidad) <= 0) {
    return { estado: "invalida", mensaje: "La cantidad debe ser mayor que 0" };
  }
  if (escalaDe(cantidad) > ESCALA_DINERO) {
    return { estado: "invalida", mensaje: "La cantidad admite máximo 6 decimales" };
  }
  return { estado: "nueva", cantidad };
}
