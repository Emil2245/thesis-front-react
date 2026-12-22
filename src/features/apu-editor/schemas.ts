import { z } from "zod";
import {
  cabeEnPrecio,
  MENSAJE_DECIMALES_PRECIO,
  mensajeEntradaDecimal,
  parsearEntradaDecimal,
} from "@/lib/decimal";

const mensaje = (general: string) => ({
  error: (issue: { input?: unknown }) => mensajeEntradaDecimal(String(issue.input ?? ""), general),
});

export const celdaCantidadSchema = z
  .string()
  .refine(
    (v) => parsearEntradaDecimal(v) !== null && Number(parsearEntradaDecimal(v)) > 0,
    mensaje("Debe ser mayor que 0"),
  );

export const celdaRendimientoSchema = z
  .string()
  .refine(
    (v) => parsearEntradaDecimal(v) !== null && Number(parsearEntradaDecimal(v)) > 0,
    mensaje("Debe ser mayor que 0"),
  );

export const precioOverrideSchema = z
  .string()
  .refine(
    (v) => v === "" || (parsearEntradaDecimal(v) !== null && Number(parsearEntradaDecimal(v)) > 0),
    mensaje("Debe ser mayor que 0 o vacío para heredar"),
  )
  .refine((v) => cabeEnPrecio(Number(parsearEntradaDecimal(v))), MENSAJE_DECIMALES_PRECIO);
