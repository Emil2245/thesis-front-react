import { z } from "zod";
import {
  MENSAJE_DECIMALES_PORCENTAJE,
  MENSAJE_DECIMALES_PORCENTAJE_CALCULO,
  cabeEnPorcentajeCalculo,
  cabeEnPorcentajeGuardado,
  porcentajeAFraccion,
} from "@/lib/decimal";

export const proyectoSchema = z.object({
  nombreProyecto: z.string().min(1, "El nombre es obligatorio").max(200),
  codigo: z.string().max(50).optional(),
  descripcion: z.string().max(2000).optional(),
  // @NotNull / @NotBlank en main: opcionales aquí, el formulario dejaba enviar
  // un cuerpo que el backend rechaza con 400.
  anio: z
    .number({ message: "El año es obligatorio" })
    .int("Año inválido")
    .min(2000, "Año inválido")
    .max(2100, "Año inválido"),
  fechaInicio: z.string().optional(),
  plazoEjecucion: z
    .number({ message: "La duración es obligatoria" })
    .int("Escribe un número entero")
    .min(1, "Debe ser al menos 1")
    .max(600, "No puede pasar de 600"),
  plazoUnidad: z.enum(["SEMANA", "MES"]),
  direccionInstitucional: z.string().min(1, "La entidad contratante es obligatoria").max(200),
  subdireccionInstitucional: z.string().max(200).optional(),
});

export interface RangosValidacion {
  hmMax: number;
  ciMax: number;
  ivaMax: number;
}

const RANGOS_DEFAULT: RangosValidacion = {
  hmMax: 20,
  ciMax: 100,
  ivaMax: 30,
};

export function crearParametrosSchema(r: RangosValidacion = RANGOS_DEFAULT) {
  return z
    .object({
      porcentajeHerramientaMenor: z
        .number()
        .min(0, "Mínimo 0 %")
        .max(r.hmMax, `Máximo ${r.hmMax} %`)
        .refine(cabeEnPorcentajeCalculo, MENSAJE_DECIMALES_PORCENTAJE_CALCULO),
      porcentajeIndirecto: z
        .number()
        .min(0, "Mínimo 0 %")
        .max(r.ciMax, `Máximo ${r.ciMax} %`)
        .nullable(),
      iva: z
        .number()
        .min(0, "Mínimo 0 %")
        .max(r.ivaMax, `Máximo ${r.ivaMax} %`)
        .refine(cabeEnPorcentajeGuardado, MENSAJE_DECIMALES_PORCENTAJE),
      moneda: z.string().min(1),
      mostrarSeccionesVacias: z.boolean(),
      sufijosSeccionActivos: z.boolean(),
      mostrarSubtotalesSeccion: z.boolean(),
      mostrarSubtotalesPie: z.boolean(),
      mostrarNombreProyectoHeader: z.boolean(),
      enumerarApus: z.boolean(),
      mensajeFooter: z.string().max(200, "Máximo 200 caracteres").optional(),
      modoCodigoRubro: z.enum(["AUTOGENERADO", "MANUAL"]),
    })
    .transform((v) => ({
      ...v,
      porcentajeHerramientaMenor: porcentajeAFraccion(v.porcentajeHerramientaMenor),
      porcentajeIndirecto:
        v.porcentajeIndirecto != null ? porcentajeAFraccion(v.porcentajeIndirecto) : null,
      iva: porcentajeAFraccion(v.iva),
    }));
}

// Backwards-compatible defaults
export const parametrosSchema = crearParametrosSchema();

export const firmanteSchema = z.object({
  nombre: z.string().min(1, "El nombre es obligatorio").max(200),
  cargo: z.string().min(1, "El cargo es obligatorio").max(200),
  rol: z.enum(["CONSOLIDADO", "APROBADO"]),
  orden: z.number().int().min(1),
});

export type ProyectoFormData = z.input<typeof proyectoSchema>;
export type ParametrosFormData = z.input<typeof parametrosSchema>;
export type FirmanteFormData = z.input<typeof firmanteSchema>;
