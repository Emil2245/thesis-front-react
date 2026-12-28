import { z } from "zod";
import { ApiError } from "./problem";
import type {
  AgregarPlantillasResponse,
  ApuManualCompletoResponse,
  CapituloResponse,
  CopiaBaseResultadoResponse,
  CopiaProyectoResponse,
  ComparacionVersionesResponse,
  CronogramaResponse,
  DocumentoPreflightResponse,
  CronogramaVistasResponse,
  CapituloCronogramaResponse,
  RubroCronogramaResponse,
  PeriodoValorizadoResponse,
  TotalesCronogramaResponse,
  PuntoCurvaSResponse,
  PresupuestoResponse,
  PresupuestoVersionResponse,
  RubroResponse,
  ResumenComponentesResponse,
  ProyectoEjemploResponse,
  SnapshotPlantillaApu,
  ValidacionPresupuestoResponse,
} from "./contract";
import { asDecimal, type Decimal } from "@/lib/decimal";

/**
 * Esquemas de las respuestas que la UI *lee*. Complementan `contract.ts`, que
 * sigue siendo la fuente de tipos: aquí sólo están los DTO que se validan en
 * runtime con `getValidado`, y sus campos se copian de allí sin relajarlos.
 *
 * Los importes van como los manda el backend (plan 061, eje de transporte):
 * APU e insumo serializan `BigDecimal` como número JSON, así que `z.number()`.
 * Presupuesto y cronograma mandan strings decimales y se transforman al tipo
 * `Decimal` en los esquemas correspondientes; APU, insumo y parámetros se
 * validan como números JSON.
 */

/**
 * Envoltura de página del contrato (`Page<T>`). Valida la *forma*: un listado
 * que devuelva otra cosa falla aquí con un mensaje legible en vez de reventar
 * tres capas más arriba con `Cannot read properties of undefined`.
 *
 * Los cinco campos son obligatorios porque `Page<T>` los declara obligatorios y
 * las tablas los desreferencian sin guarda (`data.totalPaginas > 1`).
 */
export const paginaDe = <T extends z.ZodTypeAny>(item: T) =>
  z
    .object({
      contenido: z.array(item),
      page: z.number(),
      size: z.number(),
      totalElementos: z.number(),
      totalPaginas: z.number(),
    })
    .strict();

export const perfilSchema = z
  .object({
    id: z.number(),
    nombre: z.string(),
    email: z.string(),
    rol: z.enum(["USUARIO", "SUPER_ADMIN"]),
    fechaCreacion: z.string(),
  })
  .strict();

export const usuarioSchema = z
  .object({
    id: z.number(),
    nombre: z.string(),
    email: z.string(),
    rol: z.enum(["USUARIO", "SUPER_ADMIN"]),
    emailVerificado: z.boolean(),
  })
  .strict();

/**
 * `GET/POST/PUT /admin/usuarios` (`UsuarioAdminResponse`, plan 077). Id UUID,
 * a diferencia de `usuarioSchema` (el perfil de sesión, `id: number`) — no es
 * el mismo DTO aunque comparta forma parcial.
 */
export const usuarioAdminSchema = z
  .object({
    id: z.string(),
    nombre: z.string(),
    email: z.string(),
    rol: z.enum(["USUARIO", "SUPER_ADMIN"]),
    activo: z.boolean(),
    emailVerificado: z.boolean(),
    fechaCreacion: z.string(),
  })
  .strict();

export const tokenSchema = z
  .object({
    accessToken: z.string(),
    expiraEnSegundos: z.number(),
    refreshToken: z.string().optional(),
    usuario: usuarioSchema,
  })
  .strict();

export const proyectoSchema = z
  .object({
    id: z.string(),
    nombreProyecto: z.string(),
    codigo: z
      .string()
      .nullable()
      .transform((codigo) => codigo ?? ""),
    estado: z.enum(["BORRADOR", "EN_PROCESO", "FINALIZADO"]),
    // El backend serializa estos campos nullable como `null`, no los omite.
    // Se normalizan a `undefined` para conservar el contrato que consume la UI.
    descripcion: z
      .string()
      .nullable()
      .optional()
      .transform((valor) => valor ?? undefined),
    direccionInstitucional: z
      .string()
      .nullable()
      .optional()
      .transform((valor) => valor ?? undefined),
    subdireccionInstitucional: z
      .string()
      .nullable()
      .optional()
      .transform((valor) => valor ?? undefined),
    anio: z
      .number()
      .nullable()
      .optional()
      .transform((valor) => valor ?? undefined),
    fechaInicio: z
      .string()
      .nullable()
      .optional()
      .transform((valor) => valor ?? undefined),
    plazoEjecucion: z
      .number()
      .nullable()
      .optional()
      .transform((valor) => valor ?? undefined),
    plazoUnidad: z
      .string()
      .nullable()
      .optional()
      .transform((valor) => valor ?? undefined),
    tieneLogo: z.boolean().optional(),
    disponibleParaCopiar: z.boolean().optional(),
    updatedAt: z
      .string()
      .nullable()
      .optional()
      .transform((valor) => valor ?? undefined),
  })
  .strict();

export const insumoSchema = z
  .object({
    id: z.string(),
    codigo: z.string(),
    tipo: z.enum(["EQUIPO", "MANO_OBRA", "MATERIAL", "TRANSPORTE"]),
    descripcion: z.string(),
    unidad: z.string(),
    precioUnitario: z.number(),
    fechaActualizacion: z.string(),
    desactualizado: z.boolean(),
  })
  .strict();

/**
 * `GET /admin/bases-centrales` — lista pelada, no `Page<T>`. Se valida porque
 * el defecto que traía era exactamente de forma: el hook la tipaba como página
 * y `data.contenido.map` reventaba al montar. `totalInsumos` es un `long`.
 */
export const baseCentralSchema = z
  .object({
    id: z.string(),
    nombre: z.string(),
    tipo: z.literal("CENTRAL"),
    archivada: z.boolean(),
    totalInsumos: z.number(),
  })
  .strict();

/** `GET /bases-personales` — lista pelada de las bases PERSONALES del caller. */
export const basePersonalSchema = z
  .object({
    id: z.string(),
    nombre: z.string(),
    archivada: z.boolean(),
    totalInsumos: z.number(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .strict();

export const apuResumenSchema = z
  .object({
    id: z.string(),
    codigo: z.string(),
    descripcion: z.string(),
    unidad: z.string(),
    costoDirecto: z.number(),
    costoTotal: z.number(),
    precioUnitario: z.number(),
    vinculado: z.boolean(),
  })
  .strict();

const origenPlantillaSchema = z
  .object({ proyecto: z.string(), proceso: z.string(), apu: z.string() })
  .strict();

// El DTO del bug del plan 020: el LISTADO no trae el snapshot; el detalle sí.
export const plantillaApuResumenSchema = z
  .object({
    id: z.string(),
    nombre: z.string(),
    tipo: z.enum(["SISTEMA", "PERSONAL"]),
    descripcionRubro: z.string().optional(),
    unidad: z.string().optional(),
    origen: origenPlantillaSchema.optional(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .strict();

const snapshotDecimalSchema = z.union([z.string().transform(asDecimal), z.number()]);
const snapshotPlantillaLineaSchema = z.object({
  esHerramientaMenor: z.boolean().optional(),
  insumoCodigo: z.string().optional(),
  insumoDescripcion: z.string().optional(),
  insumoUnidad: z.string().optional(),
  cantidad: snapshotDecimalSchema.optional(),
  rendimiento: snapshotDecimalSchema.optional(),
});
export const snapshotPlantillaApuSchema: z.ZodType<SnapshotPlantillaApu, unknown> = z.object({
  secciones: z.array(
    z.object({
      tipo: z.enum(["EQUIPO", "MANO_OBRA", "MATERIAL", "TRANSPORTE"]),
      lineas: z.array(snapshotPlantillaLineaSchema),
    }),
  ),
});

/**
 * `PlantillaApuAdminResponse` (plan 078). `usuarioId` llega siempre `null`
 * explícito (`PlantillaApuAdminResponse.from()` lo pasa a pelo), no ausente:
 * `.nullable()`, no `.optional()`. Igual para `descripcionRubro`, que el
 * backend no exige en el alta.
 */
export const plantillaApuAdminSchema = z
  .object({
    id: z.string(),
    nombre: z.string(),
    tipo: z.literal("SISTEMA"),
    usuarioId: z.number().nullable(),
    descripcionRubro: z.string().nullable(),
    origen: origenPlantillaSchema.optional(),
    fechaCreacion: z.string(),
  })
  .strict();

export const plantillaProyectoAdminSchema = z
  .object({
    id: z.string(),
    nombre: z.string(),
    tipo: z.literal("SISTEMA"),
    descripcion: z.string().nullable(),
    fechaCreacion: z.string(),
  })
  .strict();

/**
 * `ValorReferenciaAdminResponse` (plan 079). `valor` es `z.string()`, no
 * `z.number()`: a diferencia de APU/insumo/parámetros, este campo es un
 * decimal de sólo lectura que viaja y se muestra como string (ADR 9).
 * `actualizado` es una fecha (`Instant`), no un importe.
 */
export const valorReferenciaSchema = z
  .object({
    clave: z.string(),
    valor: z.string(),
    descripcion: z.string(),
    fuente: z.string(),
    actualizado: z.string(),
  })
  .strict();

/**
 * `LogActividadResponse` (plan 080). `usuarioId`, `usuarioNombre` y
 * `entidadId` llegan `null` explícito, no ausentes (Patrón C invertido): van
 * `.nullable()`, no `.optional()`. `detalle` es JSON libre que el backend
 * garantiza sin PII (`LogActividadDetalleValidator`): se valida como
 * `Record<string, unknown>` y no se interpreta.
 */
export const logActividadSchema = z
  .object({
    id: z.string(),
    usuarioId: z.string().nullable(),
    usuarioNombre: z.string().nullable(),
    evento: z.string(),
    entidad: z.string(),
    entidadId: z.string().nullable(),
    detalle: z.record(z.string(), z.unknown()),
    fecha: z.string(),
  })
  .strict();

export const parametrosProyectoCiSchema = z
  .object({
    proyectoId: z.string(),
    porcentajeIndirecto: z.number().nullable(),
    ciIndividualHabilitado: z.boolean(),
    cantidadOverrides: z.number().int().nonnegative(),
  })
  .strict();

const decimalesRedondeoSchema = z.number().int().min(2).max(5);
export const reglaRedondeoSchema = z
  .object({
    costoHora: decimalesRedondeoSchema.nullable(),
    costoFila: decimalesRedondeoSchema.nullable(),
    subtotales: decimalesRedondeoSchema.nullable(),
    costoDirecto: decimalesRedondeoSchema.nullable(),
    costoIndirecto: decimalesRedondeoSchema.nullable(),
    precioUnitario: decimalesRedondeoSchema,
    renglon: decimalesRedondeoSchema.nullable(),
    empates: z.enum(["HALF_UP", "HALF_EVEN"]),
  })
  .strict();
const codigosPerfilRedondeo = [
  "CADA_COSTO_A_2",
  "COSTO_HORA_Y_CADA_COSTO_A_2",
  "FILAS_A_4",
  "SOLO_PRECIO_FINAL",
  "ESCALONADO_4_3_2",
  "PRECIO_A_5",
] as const;
export const perfilRedondeoSchema = z
  .object({
    codigo: z.enum(codigosPerfilRedondeo),
    nombre: z.string(),
    porDefecto: z.boolean(),
    reglaRedondeo: reglaRedondeoSchema,
  })
  .strict();
export const parametrosProyectoSchema = z
  .object({
    proyectoId: z.string(),
    porcentajeHerramientaMenor: z.number(),
    porcentajeIndirecto: z.number().nullable(),
    iva: z.number(),
    moneda: z.string(),
    mostrarSeccionesVacias: z.boolean(),
    sufijosSeccionActivos: z.boolean(),
    mostrarSubtotalesSeccion: z.boolean(),
    mostrarSubtotalesPie: z.boolean(),
    mostrarNombreProyectoHeader: z.boolean(),
    enumerarApus: z.boolean(),
    mensajeFooter: z.string(),
    modoCodigoRubro: z.enum(["AUTOGENERADO", "MANUAL"]),
    reglaRedondeo: reglaRedondeoSchema,
    perfilRedondeo: z.enum([...codigosPerfilRedondeo, "PERSONALIZADO"]),
  })
  .strict();
export const firmanteSchema = z
  .object({
    id: z.string(),
    nombre: z.string(),
    cargo: z.string(),
    rol: z.enum(["CONSOLIDADO", "APROBADO"]),
    orden: z.number(),
  })
  .strict();
export const importResultadoSchema = z
  .object({
    creados: z.number(),
    actualizados: z.number(),
    sinCambios: z.number(),
    errores: z.array(
      z.object({ fila: z.number(), campo: z.string().optional(), mensaje: z.string() }).strict(),
    ),
  })
  .strict();
export const displayConfigSchema = z
  .object({ precisionDinero: z.number(), precisionPorcentaje: z.number() })
  .strict();
const insumoConOtroCodigoSchema = z
  .object({ codigoBase: z.string(), codigoProyecto: z.string(), descripcion: z.string() })
  .strict();
export const copiaBaseResultadoSchema: z.ZodType<CopiaBaseResultadoResponse, unknown> = z
  .object({
    copiados: z.number(),
    omitidos: z.array(z.string()),
    copiadosConOtroCodigo: z.array(insumoConOtroCodigoSchema),
    omitidosConOtroCodigo: z.array(insumoConOtroCodigoSchema),
  })
  .strict();
export const validacionPresupuestoSchema = z
  .object({
    exportable: z.boolean(),
    itemsPuCero: z.array(
      z
        .object({ id: z.string(), item: z.string(), codigo: z.string(), descripcion: z.string() })
        .strict(),
    ),
    itemsCantidadCero: z.array(
      z
        .object({ id: z.string(), item: z.string(), codigo: z.string(), descripcion: z.string() })
        .strict(),
    ),
    itemsSinActividad: z.array(
      z
        .object({ id: z.string(), item: z.string(), codigo: z.string(), descripcion: z.string() })
        .strict(),
    ),
    itemsConFilasPendientes: z
      .array(
        z
          .object({ id: z.string(), item: z.string(), codigo: z.string(), descripcion: z.string() })
          .strict(),
      )
      .default([]),
  })
  .strict();

/**
 * `GET /documentos/cronograma/{id}/preflight` — el único DTO de la exportación
 * del cronograma que se valida en runtime, porque la pantalla desreferencia
 * `data.bloqueos.map(...)` y `data.warnings.map(...)` sin guarda, que es
 * exactamente la clase de fallo que documenta este archivo.
 *
 * Los cinco campos son obligatorios porque `CronogramaExportPreflightResponse`
 * los declara obligatorios y `@JsonInclude(ALWAYS)` garantiza que viajan;
 * `actividadId` viaja como `null`, no ausente. No los relajes con `.optional()`.
 */
export const cronogramaExportPreflightSchema = z.object({
  exportable: z.boolean(),
  formato: z.enum(["xlsx", "pdf", "mspdi"]),
  bloqueos: z.array(
    z.object({ codigo: z.string(), actividadId: z.string().nullable(), detalle: z.string() }),
  ),
  warnings: z.array(z.object({ codigo: z.string(), detalle: z.string() })),
});

/**
 * El cuerpo de error del backend (`record ErrorPayload(String codigo, String
 * mensaje)`). El plan 028 validó las respuestas *correctas* y dejó fuera esta
 * mitad del seam —que es justo donde se escondió el defecto del plan 063
 * durante toda la vida del repo—, así que aquí se cierra.
 *
 * `passthrough()` es obligatorio, no laxitud: el 409 de configurar cronograma
 * manda `CronogramaConflictoPayload(codigo, mensaje, perdidas)` y `strip` —el
 * defecto de `z.object`— se comería `perdidas`, que `useCronograma` necesita.
 */
const seccionTipoSchema = z.enum(["EQUIPO", "MANO_OBRA", "MATERIAL", "TRANSPORTE"]);
const advertenciaPlantillaSchema = z
  .object({
    insumoCodigo: z.string(),
    motivo: z.string(),
    mensaje: z.string(),
    insumoDescripcion: z.string().optional(),
    insumoUnidad: z.string().optional(),
    codigoProyecto: z.string().optional(),
    precioProyecto: z.number().optional(),
    precioReferencia: z.number().optional(),
  })
  .strict();
export const apuDetalleSchema = z
  .object({
    id: z.string(),
    orden: z.number(),
    descripcion: z.string(),
    esHerramientaMenor: z.boolean(),
    insumoId: z.string().nullable().optional(),
    cantidad: z.number().nullable().optional(),
    rendimiento: z.number().nullable().optional(),
    unidad: z.string().nullable().optional(),
    precioEfectivo: z.number().nullable(),
    precioHeredado: z.boolean(),
    costoHora: z.number().nullable().optional(),
    costo: z.number(),
  })
  .strict();
export const apuSchema = z
  .object({
    id: z.string(),
    codigo: z.string(),
    descripcion: z.string(),
    unidad: z.string(),
    costoDirecto: z.number(),
    costoTotal: z.number(),
    precioUnitario: z.number(),
    porcentajeIndirecto: z.number().optional(),
    porcentajeIndirectoEfectivo: z.number().optional(),
    porcentajeHerramientaMenor: z.number().optional(),
    porcentajeHerramientaMenorEfectivo: z.number().optional(),
    costoIndirecto: z.number(),
    secciones: z.array(
      z
        .object({
          tipo: seccionTipoSchema,
          orden: z.number(),
          subtotal: z.number(),
          detalles: z.array(apuDetalleSchema),
        })
        .strict(),
    ),
    advertencias: z.array(advertenciaPlantillaSchema).optional(),
  })
  .strict();
export const apuCalculoSchema = z
  .object({
    apuId: z.string(),
    codigo: z.string(),
    parametros: z
      .object({ hm: z.number(), ciDefault: z.number().nullable(), ciAplicado: z.number() })
      .strict(),
    secciones: z.array(
      z
        .object({
          tipo: seccionTipoSchema,
          subtotal: z.number(),
          operacion: z.string(),
          resultado: z.number(),
          lineas: z.array(
            z
              .object({
                detalleId: z.string(),
                orden: z.number(),
                seccion: seccionTipoSchema,
                esHerramientaMenor: z.boolean(),
                insumoId: z.string().nullable(),
                descripcion: z.string(),
                cantidad: z.number().nullable(),
                rendimiento: z.number().nullable(),
                precioEfectivo: z.number().nullable(),
                costoHora: z.number().nullable(),
                operacion: z.string(),
                resultado: z.number(),
              })
              .strict(),
          ),
        })
        .strict(),
    ),
    resumen: z.object({ cd: z.number(), ci: z.number(), ct: z.number(), pu: z.number() }).strict(),
  })
  .strict();
export const especificacionTecnicaSchema = z
  .object({ apuId: z.string(), contenido: z.string().nullable() })
  .strict();
export const plantillaApuDetalleSchema = z
  .object({
    id: z.string(),
    nombre: z.string(),
    tipo: z.enum(["SISTEMA", "PERSONAL"]),
    descripcionRubro: z.string().optional(),
    unidad: z.string().optional(),
    origen: origenPlantillaSchema.optional(),
    createdAt: z.string(),
    updatedAt: z.string(),
    snapshotSecciones: snapshotPlantillaApuSchema,
    advertencias: z.array(advertenciaPlantillaSchema).optional(),
  })
  .strict();
export const insumoBusquedaSchema = z
  .object({
    id: z.string(),
    codigo: z.string(),
    descripcion: z.string(),
    tipo: seccionTipoSchema,
    unidad: z.string(),
    precioUnitario: z.number(),
    fechaActualizacion: z.string(),
    desactualizado: z.boolean(),
    fuente: z.enum(["CENTRAL", "PROYECTO"]),
    baseNombre: z.string().nullable(),
    enProyecto: z.object({ precioUnitario: z.number(), unidad: z.string() }).strict().optional(),
  })
  .strict();
export const insumoUsoSchema = z
  .object({
    apuId: z.string(),
    codigo: z.string(),
    descripcion: z.string(),
    bloque: z.string(),
    override: z.boolean(),
  })
  .strict();

const decimalSchema: z.ZodType<Decimal, unknown> = z.string().transform(asDecimal);
const rubroRefSchema = z
  .object({ id: z.string(), item: z.string(), codigo: z.string(), descripcion: z.string() })
  .strict();
export const plantillaProyectoSchema = z
  .object({
    id: z.string(),
    nombre: z.string(),
    tipo: z.enum(["SISTEMA", "PERSONAL"]),
    descripcion: z.string().optional(),
    snapshotEstructura: z.unknown(),
    fechaCreacion: z.string(),
  })
  .strict();
// El LISTADO no trae el contenido; se admite por si responde un backend anterior.
export const plantillaProyectoResumenSchema = plantillaProyectoSchema.extend({
  snapshotEstructura: z.unknown().optional(),
});
export const proyectoEjemploSchema: z.ZodType<ProyectoEjemploResponse, unknown> = z
  .object({
    id: z.string(),
    nombreProyecto: z.string(),
    codigo: z.string().nullable(),
    descripcion: z.string().nullable(),
    totalGeneral: decimalSchema,
    numeroApus: z.number(),
    numeroVersiones: z.number(),
    duracion: z.number().nullable(),
    duracionUnidad: z.enum(["SEMANA", "MES"]).nullable(),
  })
  .strict();
export const copiaProyectoSchema: z.ZodType<CopiaProyectoResponse, unknown> = z
  .object({
    proyecto: proyectoSchema,
    preciosActualizados: z.number(),
    insumosSinBaseCentral: z.number(),
  })
  .strict();
export const proyectoDesdePlantillaSchema = z
  .object({
    proyecto: proyectoSchema,
    advertencias: z.array(advertenciaPlantillaSchema).optional(),
  })
  .strict();
export const parametrosSistemaSchema = z
  .object({
    id: z.number(),
    porcentajeHerramientaMenor: z.number(),
    porcentajeIndirecto: z.number().nullable(),
    iva: z.number(),
    moneda: z.string(),
    rangoHmMin: z.number(),
    rangoHmMax: z.number(),
    rangoCiMin: z.number(),
    rangoCiMax: z.number(),
    rangoDescuentoMin: z.number(),
    rangoDescuentoMax: z.number(),
    rangoIvaMin: z.number(),
    rangoIvaMax: z.number(),
    mostrarSeccionesVacias: z.boolean(),
    sufijosSeccionActivos: z.boolean(),
    mostrarSubtotalesSeccion: z.boolean(),
    mostrarSubtotalesPie: z.boolean(),
    mostrarNombreProyectoHeader: z.boolean(),
    enumerarApus: z.boolean(),
    mensajeFooter: z.string().nullable(),
    modoCodigoRubro: z.enum(["AUTOGENERADO", "MANUAL"]),
    updatedAt: z.string(),
  })
  .strict();
const rubroSchema: z.ZodType<RubroResponse, unknown> = z
  .object({
    id: z.string(),
    item: z.string(),
    codigo: z.string(),
    descripcion: z.string(),
    unidad: z.string(),
    cantidad: decimalSchema,
    precioUnitario: decimalSchema,
    precioTotal: decimalSchema,
    apuId: z.string(),
  })
  .strict();
const capituloSchema: z.ZodType<CapituloResponse, unknown> = z.lazy(() =>
  z
    .object({
      id: z.string(),
      item: z.string(),
      descripcion: z.string(),
      orden: z.number(),
      total: decimalSchema,
      subcapitulos: z.array(capituloSchema),
      rubros: z.array(rubroSchema),
    })
    .strict(),
);
export const presupuestoSchema: z.ZodType<PresupuestoResponse, unknown> = z
  .object({
    presupuestoId: z.string(),
    version: z.number(),
    esVigente: z.boolean(),
    totalGeneral: decimalSchema,
    capitulos: z.array(capituloSchema),
  })
  .strict();
export const agregarPlantillasResponseSchema: z.ZodType<AgregarPlantillasResponse, unknown> = z
  .object({
    presupuesto: presupuestoSchema,
    resultados: z.array(
      z
        .object({
          plantillaId: z.string(),
          plantillaNombre: z.string(),
          apuId: z.string(),
          codigo: z.string(),
          advertencias: z.array(advertenciaPlantillaSchema),
        })
        .strict(),
    ),
  })
  .strict();
export const apuManualCompletoResponseSchema: z.ZodType<ApuManualCompletoResponse, unknown> = z
  .object({ apu: apuSchema, presupuesto: presupuestoSchema })
  .strict();
export const versionSchema: z.ZodType<PresupuestoVersionResponse, unknown> = z
  .object({
    presupuestoId: z.string(),
    version: z.number(),
    esVigente: z.boolean(),
    origenId: z.string().nullable().optional(),
    notas: z.string().optional(),
    fechaCreacion: z.string(),
    totalGeneral: decimalSchema,
  })
  .strict();
export const resumenComponentesSchema: z.ZodType<ResumenComponentesResponse, unknown> = z
  .object({
    porComponente: z.record(z.string(), decimalSchema),
    costoIndirecto: decimalSchema,
    totalGeneral: decimalSchema,
    ivaReferencial: decimalSchema,
    totalConIva: decimalSchema,
  })
  .strict();
const comparacionItemSchema = z
  .object({ item: z.string(), descripcion: z.string(), total: decimalSchema })
  .strict();
export const comparacionVersionesSchema: z.ZodType<ComparacionVersionesResponse, unknown> = z
  .object({
    versiones: z.array(
      z
        .object({
          presupuestoId: z.string(),
          version: z.number(),
          totalGeneral: decimalSchema,
          porCapituloRaiz: z.array(comparacionItemSchema),
        })
        .strict(),
    ),
  })
  .strict();
export const validacionPresupuestoCompletaSchema: z.ZodType<
  ValidacionPresupuestoResponse,
  unknown
> = z
  .object({
    exportable: z.boolean(),
    itemsPuCero: z.array(rubroRefSchema),
    itemsCantidadCero: z.array(rubroRefSchema),
    itemsSinActividad: z.array(rubroRefSchema),
    // Un backend anterior a H-4.2 no lo envía.
    itemsConFilasPendientes: z.array(rubroRefSchema).default([]),
  })
  .strict();
const actividadSchema = z
  .object({
    id: z.string(),
    rubroId: z.string(),
    item: z.string(),
    codigo: z.string(),
    descripcion: z.string(),
    unidad: z.string(),
    cantidad: decimalSchema,
    precioUnitario: decimalSchema,
    precioTotal: decimalSchema,
    pesoPonderado: decimalSchema,
    avancePorPeriodo: z.record(z.string(), decimalSchema),
    segmentos: z.array(z.object({ inicio: z.number(), fin: z.number() }).strict()),
    desviacion: decimalSchema,
  })
  .strict();
export const cronogramaSchema: z.ZodType<CronogramaResponse, unknown> = z
  .object({
    id: z.string(),
    presupuestoId: z.string(),
    unidadTiempo: z.enum(["SEMANA", "MES"]),
    numeroPeriodos: z.number(),
    totalGeneral: decimalSchema,
    totalGeneralRevisado: decimalSchema.nullable(),
    fechaRevision: z.string().nullable(),
    estadoDistribucion: z.enum(["COMPLETO", "BORRADOR"]),
    desactualizado: z.boolean(),
    avanceFinal: decimalSchema,
    actividades: z.array(actividadSchema),
    avancePorPeriodo: z.array(decimalSchema),
    avanceAcumulado: z.array(decimalSchema),
  })
  .strict();
const actividadVistasSchema = actividadSchema;

const rubroCronogramaSchema: z.ZodType<RubroCronogramaResponse, unknown> = z
  .object({
    id: z.string(),
    item: z.string(),
    codigo: z.string(),
    descripcion: z.string(),
    unidad: z.string(),
    cantidad: decimalSchema,
    precioUnitario: decimalSchema,
    precioTotal: decimalSchema,
    montoPorPeriodo: z.record(z.string(), decimalSchema).nullable(),
    montoTotal: decimalSchema.nullable(),
    actividad: actividadVistasSchema.nullable(),
  })
  .strict();

const capituloCronogramaSchema: z.ZodType<CapituloCronogramaResponse, unknown> = z.lazy(() =>
  z
    .object({
      id: z.string(),
      item: z.string(),
      descripcion: z.string(),
      subcapitulos: z.array(capituloCronogramaSchema),
      rubros: z.array(rubroCronogramaSchema),
    })
    .strict(),
);

const periodoValorizadoSchema: z.ZodType<PeriodoValorizadoResponse, unknown> = z
  .object({
    periodo: z.number(),
    porcentajeParcial: decimalSchema,
    porcentajeAcumulado: decimalSchema,
    montoParcial: decimalSchema,
    montoAcumulado: decimalSchema,
  })
  .strict();

const totalesCronogramaSchema: z.ZodType<TotalesCronogramaResponse, unknown> = z
  .object({
    avanceFinalPorcentaje: decimalSchema,
    montoTotalGeneral: decimalSchema,
    porcentajeCierre: decimalSchema,
    montoPresupuesto: decimalSchema.optional(),
    montoSinProgramar: decimalSchema.optional(),
    actividadesSinAsignar: z.number().optional(),
  })
  .strict();

const puntoCurvaSSchema: z.ZodType<PuntoCurvaSResponse, unknown> = z
  .object({
    periodo: z.number(),
    porcentajeParcial: decimalSchema,
    porcentajeAcumulado: decimalSchema,
    montoParcial: decimalSchema,
    montoAcumulado: decimalSchema,
  })
  .strict();

export const cronogramaVistasSchema: z.ZodType<CronogramaVistasResponse, unknown> = z
  .object({
    cronogramaId: z.string(),
    gantt: z
      .object({
        cronograma: cronogramaSchema,
        capitulos: z.array(capituloCronogramaSchema),
      })
      .strict(),
    valorizado: z
      .object({
        periodos: z.array(periodoValorizadoSchema),
        capitulos: z.array(capituloCronogramaSchema),
        totales: totalesCronogramaSchema,
      })
      .strict(),
    curvaS: z.object({ puntos: z.array(puntoCurvaSSchema) }).strict(),
  })
  .strict();

const documentoRubroRefSchema = z
  .object({ id: z.uuid(), item: z.string(), codigo: z.string(), descripcion: z.string() })
  .strict();
const documentoDetalleSchema = z
  .object({ codigo: z.string(), mensaje: z.string(), rubros: z.array(documentoRubroRefSchema) })
  .strict();
const documentoPreflightCampos = {
  presupuestoId: z.uuid(),
  version: z.number().int(),
  exportable: z.boolean(),
  bloqueos: z.array(documentoDetalleSchema),
  warnings: z.array(documentoDetalleSchema),
};

/** Opciones cerradas de OpcionesDocumento, sin coerción ni pérdida de detalles. */
export const documentoPreflightSchema: z.ZodType<DocumentoPreflightResponse, unknown> = z.union([
  z
    .object({
      ...documentoPreflightCampos,
      documento: z.literal("presupuesto"),
      formato: z.literal("pdf"),
      opciones: z.object({ orientacion: z.enum(["vertical", "horizontal"]) }).strict(),
    })
    .strict(),
  z
    .object({
      ...documentoPreflightCampos,
      documento: z.literal("apus"),
      formato: z.literal("xlsx"),
      opciones: z.object({ layout: z.enum(["pestanas", "apilado"]) }).strict(),
    })
    .strict(),
  z
    .object({
      ...documentoPreflightCampos,
      documento: z.literal("presupuesto"),
      formato: z.literal("xlsx"),
      opciones: z.object({}).strict(),
    })
    .strict(),
  z
    .object({
      ...documentoPreflightCampos,
      documento: z.literal("apus"),
      formato: z.literal("pdf"),
      opciones: z.object({}).strict(),
    })
    .strict(),
]);

export const errorPayloadSchema = z
  .object({
    codigo: z.string(),
    mensaje: z.string(),
  })
  .passthrough();

/**
 * Un fallo de validación es un problema del *cliente*, no un código del
 * contrato: por eso `respuesta-invalida` no sale de `PROBLEM_TYPES`. Se
 * envuelve en `ApiError` para que el manejo de errores existente lo trate como
 * cualquier otro fallo de red.
 */
export function errorDeRespuesta(url: string, error: z.ZodError): ApiError {
  const detalle = error.issues
    .slice(0, 3)
    .map((i) => `${i.path.join(".") || "(raíz)"}: ${i.message}`)
    .join("; ");
  return new ApiError(
    {
      codigo: "respuesta-invalida",
      mensaje: `El servidor devolvió una respuesta inesperada: ${url} — ${detalle}`,
    },
    500,
  );
}
