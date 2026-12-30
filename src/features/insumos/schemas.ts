import { z } from "zod";
import {
  cabeEnPrecio,
  MENSAJE_DECIMALES_PRECIO,
  mensajeEntradaDecimal,
  parsearEntradaDecimal,
} from "@/lib/decimal";

/** Igual que el backend: más de 2 decimales sólo si es el precio ya guardado. */
const precioPositivo = (guardado?: number) =>
  z
    .string()
    .refine((v) => parsearEntradaDecimal(v) !== null, {
      error: (issue) => mensajeEntradaDecimal(String(issue.input ?? "")),
    })
    .refine((v) => Number(parsearEntradaDecimal(v)) > 0, "El precio debe ser mayor que 0")
    .refine((v) => {
      const precio = Number(parsearEntradaDecimal(v));
      return precio === guardado || cabeEnPrecio(precio);
    }, MENSAJE_DECIMALES_PRECIO);

const base = {
  codigo: z.string().trim().min(1, "El código es obligatorio").max(50, "Máximo 50 caracteres"),
  descripcion: z.string().min(1, "La descripción es obligatoria"),
};

export const insumoSchema = (precioGuardado?: number) =>
  z.discriminatedUnion("tipo", [
    z.object({
      ...base,
      tipo: z.literal("MANO_OBRA"),
      unidad: z.literal("h"),
      precioUnitario: precioPositivo(precioGuardado),
    }),
    z.object({
      ...base,
      tipo: z.literal("EQUIPO"),
      unidad: z.literal("h"),
      precioUnitario: precioPositivo(precioGuardado),
    }),
    z.object({
      ...base,
      tipo: z.literal("MATERIAL"),
      unidad: z.string().min(1, "La unidad es obligatoria"),
      precioUnitario: precioPositivo(precioGuardado),
    }),
    z.object({
      ...base,
      tipo: z.literal("TRANSPORTE"),
      unidad: z.string().min(1, "La unidad es obligatoria"),
      precioUnitario: precioPositivo(precioGuardado),
    }),
  ]);

export type InsumoFormData = z.input<ReturnType<typeof insumoSchema>>;

export const csvRowSchema = z.object({
  codigo: z.string().min(1),
  descripcion: z.string().min(1),
  tipo: z.enum(["EQUIPO", "MANO_OBRA", "MATERIAL", "TRANSPORTE"]),
  unidad: z.string().min(1),
  precio: z.string().min(1),
});

export type CsvRow = z.infer<typeof csvRowSchema>;
