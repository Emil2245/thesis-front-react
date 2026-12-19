import { z } from "zod";
import { cabeEnPrecio, MENSAJE_DECIMALES_PRECIO, parsearEntradaDecimal } from "@/lib/decimal";

export const celdaCantidadSchema = z
  .string()
  .refine(
    (v) => parsearEntradaDecimal(v) !== null && Number(parsearEntradaDecimal(v)) > 0,
    "Debe ser mayor que 0",
  );

export const celdaRendimientoSchema = z
  .string()
  .refine(
    (v) => parsearEntradaDecimal(v) !== null && Number(parsearEntradaDecimal(v)) > 0,
    "Debe ser mayor que 0",
  );

export const precioOverrideSchema = z
  .string()
  .refine(
    (v) => v === "" || (parsearEntradaDecimal(v) !== null && Number(parsearEntradaDecimal(v)) > 0),
    "Debe ser mayor que 0 o vacío para heredar",
  )
  .refine((v) => cabeEnPrecio(Number(parsearEntradaDecimal(v))), MENSAJE_DECIMALES_PRECIO);
