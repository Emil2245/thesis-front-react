import type { Decimal } from "@/lib/decimal";

// ————— Common —————
export interface Page<T> {
  contenido: T[];
  page: number;
  size: number;
  totalElementos: number;
  totalPaginas: number;
}

// ————— Autenticación y cuenta (§11) —————
export type Rol = "USUARIO" | "SUPER_ADMIN";

export interface UsuarioResponse {
  id: number;
  nombre: string;
  email: string;
  rol: Rol;
  emailVerificado: boolean;
}

export interface LoginRequest {
  email: string;
  password: string;
  recordarSesion: boolean;
}

export interface TokenResponse {
  accessToken: string;
  expiraEnSegundos: number;
  refreshToken?: string;
  usuario: UsuarioResponse;
}

export interface RefreshRequest {
  refreshToken: string;
}

export interface VerificarEmailRequest {
  token: string;
}

export interface ReenviarVerificacionRequest {
  email: string;
}

export interface RecuperarPasswordRequest {
  email: string;
}

export interface RestablecerPasswordRequest {
  token: string;
  password: string;
  passwordConfirmacion: string;
}

export interface RegistroRequest {
  nombre: string;
  email: string;
  password: string;
  passwordConfirmacion: string;
  aceptaPolitica: boolean;
}

export interface AceptarInvitacionRequest {
  token: string;
  password: string;
  passwordConfirmacion: string;
  aceptaPolitica: boolean;
}

export interface PerfilResponse {
  id: number;
  nombre: string;
  email: string;
  rol: Rol;
  fechaCreacion: string;
}

export interface PerfilActualizarRequest {
  nombre: string;
  email: string;
}

export interface PasswordCambiarRequest {
  passwordActual: string;
  passwordNueva: string;
  passwordConfirmacion: string;
}

// ————— Proyectos, firmantes y parámetros (§11) —————
export interface ProyectoResponse {
  id: string;
  nombreProyecto: string;
  codigo: string;
  estado: "BORRADOR" | "EN_PROCESO" | "FINALIZADO";
  descripcion?: string;
  direccionInstitucional?: string;
  subdireccionInstitucional?: string;
  anio?: number;
  fechaInicio?: string;
  plazoEjecucion?: number;
  plazoUnidad?: string;
  tieneLogo?: boolean;
  /** Ejemplo que cualquiera puede copiar; solo lo marca un SUPER_ADMIN en un proyecto suyo. */
  disponibleParaCopiar?: boolean;
  updatedAt?: string;
}

/** `GET /proyectos-ejemplo`: la ficha es lo único del original que ve quien no es su dueño. */
export interface ProyectoEjemploResponse {
  id: string;
  nombreProyecto: string;
  codigo: string | null;
  descripcion: string | null;
  totalGeneral: Decimal;
  numeroApus: number;
  numeroVersiones: number;
  duracion: number | null;
  duracionUnidad: "SEMANA" | "MES" | null;
}

/** `ESTRUCTURA`: la versión vigente, con las cantidades de obra en cero y sin cronograma. */
export type ContenidoCopia = "TODO" | "ESTRUCTURA";

/**
 * Cuerpo de `POST /proyectos-ejemplo/{id}/copias` y `POST /proyectos/{id}/copias`: va siempre. Sin
 * `nombre`, la copia lleva el del original; sin `contenido`, es `TODO`.
 */
export interface CopiarProyectoRequest {
  nombre?: string;
  contenido?: ContenidoCopia;
}

/** Los dos números hablan de la base central: al duplicar un proyecto propio son 0. */
export interface CopiaProyectoResponse {
  proyecto: ProyectoResponse;
  preciosActualizados: number;
  /** Insumos que conservan el precio del ejemplo porque no están en la base central. */
  insumosSinBaseCentral: number;
}

// Asimetría real del backend, no error del frontend: `plazoUnidad` es `String`
// en los requests y el enum `PlazoUnidad` en la respuesta. Se tipa como viaja.
export interface ProyectoCrearRequest {
  nombreProyecto: string;
  codigo?: string;
  descripcion?: string;
  anio: number;
  fechaInicio?: string;
  plazoEjecucion: number;
  plazoUnidad: string;
  direccionInstitucional: string;
  subdireccionInstitucional?: string;
}

export interface ProyectoEditarRequest {
  nombreProyecto: string;
  codigo?: string;
  descripcion?: string;
  anio?: number;
  fechaInicio?: string;
  plazoEjecucion?: number;
  plazoUnidad?: string;
  direccionInstitucional: string;
  subdireccionInstitucional?: string;
}

export type TipoPlantilla = "SISTEMA" | "PERSONAL";

/** `GET /plantillas-proyecto`: sin el contenido, que solo da el detalle. */
export type PlantillaProyectoResumenResponse = Omit<
  PlantillaProyectoResponse,
  "snapshotEstructura"
>;

/** `GET /plantillas-proyecto/{id}` y la respuesta al guardar una plantilla. */
export interface PlantillaProyectoResponse {
  id: string;
  nombre: string;
  // Plan 044 del backend (V013): SISTEMA la gestiona SUPER_ADMIN y el usuario
  // sólo la lee y la aplica; PERSONAL es del dueño.
  tipo: TipoPlantilla;
  descripcion?: string;
  // JsonNode opaco: el backend no fija su forma, así que aquí es `unknown` y lo
  // estrecha quien lo consuma. Inventarle una interfaz sería un contrato imaginario.
  snapshotEstructura: unknown;
  fechaCreacion: string;
}

/** Cuerpo de POST /proyectos/{proyectoId}/guardar-plantilla. `proyectoId` va en
 *  la ruta, nunca en el cuerpo, y el snapshot lo construye el backend. */
export interface PlantillaProyectoCrearRequest {
  nombre: string;
  descripcion?: string;
}

export interface ProyectoDesdePlantillaRequest {
  nombre: string;
}

/** POST /proyectos/desde-plantilla/{plantillaId}: 201 sin advertencias, 200 con
 *  ellas, y en ambos casos el proyecto viene envuelto. */
export interface ProyectoDesdePlantillaResponse {
  proyecto: ProyectoResponse;
  advertencias?: AdvertenciaPlantillaResponse[];
}

export interface FirmanteResponse {
  id: string;
  nombre: string;
  cargo: string;
  rol: "CONSOLIDADO" | "APROBADO";
  orden: number;
}

export interface FirmanteCrearRequest {
  nombre: string;
  cargo: string;
  rol: "CONSOLIDADO" | "APROBADO";
  orden: number;
}

/** Decimales de cada paso del cálculo; `null` = sin redondear, si no de 2 a 5. */
export interface ReglaRedondeo {
  costoHora: number | null;
  costoFila: number | null;
  subtotales: number | null;
  costoDirecto: number | null;
  costoIndirecto: number | null;
  /** El único paso que siempre se redondea. */
  precioUnitario: number;
  renglon: number | null;
  /** Un 5 exacto al final: hacia arriba o al par. */
  empates: "HALF_UP" | "HALF_EVEN";
}

export type CodigoPerfilRedondeo =
  | "CADA_COSTO_A_2"
  | "COSTO_HORA_Y_CADA_COSTO_A_2"
  | "FILAS_A_4"
  | "SOLO_PRECIO_FINAL"
  | "ESCALONADO_4_3_2"
  | "PRECIO_A_5";

/** GET /config/perfiles-redondeo */
export interface PerfilRedondeoResponse {
  codigo: CodigoPerfilRedondeo;
  nombre: string;
  porDefecto: boolean;
  reglaRedondeo: ReglaRedondeo;
}

export interface ParametrosProyectoResponse {
  proyectoId?: string;
  porcentajeHerramientaMenor: number;
  porcentajeIndirecto?: number | null;
  iva: number;
  moneda: string;
  mostrarSeccionesVacias: boolean;
  sufijosSeccionActivos: boolean;
  mostrarSubtotalesSeccion: boolean;
  mostrarSubtotalesPie: boolean;
  mostrarNombreProyectoHeader: boolean;
  enumerarApus: boolean;
  mensajeFooter?: string | null;
  modoCodigoRubro: "AUTOGENERADO" | "MANUAL";
  reglaRedondeo: ReglaRedondeo;
  /** Solo lectura: el backend lo deduce de la regla. */
  perfilRedondeo: CodigoPerfilRedondeo | "PERSONALIZADO";
}

export interface ParametrosProyectoEditarRequest {
  porcentajeHerramientaMenor: number;
  porcentajeIndirecto?: number | null;
  iva: number;
  moneda?: string;
  /** Plan 039: presentación y codificación; si se omiten, el back conserva lo guardado. */
  mostrarSeccionesVacias?: boolean;
  sufijosSeccionActivos?: boolean;
  mostrarSubtotalesSeccion?: boolean;
  mostrarSubtotalesPie?: boolean;
  mostrarNombreProyectoHeader?: boolean;
  enumerarApus?: boolean;
  mensajeFooter?: string;
  modoCodigoRubro?: "AUTOGENERADO" | "MANUAL";
  /** Si se omite, el backend conserva la guardada; si se envía, van los ocho campos. */
  reglaRedondeo?: ReglaRedondeo;
}

export type PoliticaOverridesCi = "PRESERVAR" | "RESTABLECER";

export interface ParametrosProyectoCiResponse {
  proyectoId: string;
  porcentajeIndirecto: number | null;
  ciIndividualHabilitado: boolean;
  cantidadOverrides: number;
}

export interface ParametrosProyectoCiRequest {
  porcentajeIndirecto: number | null;
  ciIndividualHabilitado: boolean;
  politicaOverrides?: PoliticaOverridesCi;
}

// ————— Insumos y bases (§11) —————
export type TipoInsumo = "EQUIPO" | "MANO_OBRA" | "MATERIAL" | "TRANSPORTE";

// `fuente` y `baseNombre` no están aquí: son de InsumoBusquedaResponse, el DTO
// del selector multi-fuente. Los listados de insumos del proyecto no los traen.
/** @deprecated Use ParametrosProyectoEditarRequest. */
export type ParametrosProyectoActualizarRequest = Partial<ParametrosProyectoEditarRequest> & {
  mostrarSeccionesVacias?: boolean;
  sufijosSeccionActivos?: boolean;
  mostrarSubtotalesSeccion?: boolean;
  mostrarSubtotalesPie?: boolean;
  mostrarNombreProyectoHeader?: boolean;
  enumerarApus?: boolean;
  mensajeFooter?: string | null;
  modoCodigoRubro?: "AUTOGENERADO" | "MANUAL";
};

export interface InsumoResponse {
  id: string;
  codigo: string;
  tipo: TipoInsumo;
  descripcion: string;
  unidad: string;
  precioUnitario: number;
  /** Desde cuándo rige el precio: solo cambia si cambia el precio. */
  fechaActualizacion: string;
  /** Precio de hace más de 90 días (RNF-08): lo calcula el backend, no se deriva aquí. */
  desactualizado: boolean;
}

export interface InsumoCrearRequest {
  codigo: string;
  tipo: TipoInsumo;
  descripcion: string;
  unidad: string;
  precioUnitario: number;
}

export interface InsumoEditarRequest {
  descripcion: string;
  unidad: string;
  precioUnitario: number;
}

// GET /proyectos/{id}/insumos/{insumoId}/usos — `usos` en plural.
export interface InsumoUsoResponse {
  apuId: string;
  codigo: string;
  descripcion: string;
  /** Bloque M/N/O/P donde aparece el insumo. */
  bloque: string;
  /** El APU tiene un precio manual para este insumo: explica el bloqueo de borrado (S-19). */
  override: boolean;
}

// InsumoResponse + fuente, para el selector multi-fuente (P-16/P-21).
export interface InsumoBusquedaResponse {
  id: string;
  codigo: string;
  descripcion: string;
  tipo: TipoInsumo;
  unidad: string;
  precioUnitario: number;
  fechaActualizacion: string;
  desactualizado: boolean;
  // El backend emite "PROYECTO", no "LOCAL": el filtro de la UI sí usa LOCAL,
  // pero eso es un parámetro de búsqueda, no el valor que vuelve.
  fuente: "CENTRAL" | "PROYECTO";
  baseNombre: string | null;
  /** Solo en insumos centrales, si el proyecto ya tiene ese mismo insumo (tipo, descripción y unidad). */
  enProyecto?: { precioUnitario: number; unidad: string };
}

export interface ImportResultadoResponse {
  creados: number;
  actualizados: number;
  sinCambios: number;
  errores: Array<{ fila: number; campo?: string; mensaje: string }>;
}

export interface CopiarBaseRequest {
  // `PERSONAL` desde el plan 044 del backend: base personal del caller,
  // owner-scoped (ajena → 404).
  fuenteTipo: "CENTRAL" | "PERSONAL" | "PROYECTO";
  baseId: string;
}

export interface CopiaBaseResultadoResponse {
  copiados: number;
  /** Códigos, en la base, de los que el proyecto ya tenía. */
  omitidos: string[];
  /** Los que entraron con otro código, porque el suyo es de otro insumo del proyecto. */
  copiadosConOtroCodigo: InsumoConOtroCodigo[];
  /** Los omitidos que el proyecto tiene con otro código. */
  omitidosConOtroCodigo: InsumoConOtroCodigo[];
}

export interface InsumoConOtroCodigo {
  codigoBase: string;
  codigoProyecto: string;
  descripcion: string;
}

export interface BaseInsumosResponse {
  id: string;
  nombre: string;
  tipo: "CENTRAL";
  archivada: boolean;
  totalInsumos: number;
}

export interface BaseInsumosCrearRequest {
  nombre: string;
}

/**
 * `GET/POST /bases-personales` (`BasePersonalResponse`). Sin `tipo`: el recurso
 * sólo devuelve PERSONALES del caller. Sus insumos viven en
 * `/bases-personales/{id}/insumos` (plan 044 del backend).
 */
export interface BasePersonalResponse {
  id: string;
  nombre: string;
  archivada: boolean;
  totalInsumos: number;
  createdAt: string;
  updatedAt: string;
}

// ————— APU y plantillas (§11) —————
export type SeccionTipo = "EQUIPO" | "MANO_OBRA" | "MATERIAL" | "TRANSPORTE";

export interface ApuDetalleResponse {
  id: string;
  orden: number;
  descripcion: string;
  esHerramientaMenor: boolean;
  insumoId?: string | null;
  cantidad?: number | null;
  rendimiento?: number | null;
  unidad?: string | null;
  precioEfectivo: number | null;
  precioHeredado: boolean;
  costoHora?: number | null;
  costo: number;
}

// @JsonInclude(NON_NULL): los campos nulos no vienen en el JSON, así que todo
// opcional es `?` y no `| null`. No lleva `porcentajeDescuento` (retirado el
// 2026-08-31) ni `especificacionTecnica`: la ET se lee con su propio GET.
export interface ApuResponse {
  id: string;
  codigo: string;
  descripcion: string;
  unidad: string;
  costoDirecto: number;
  costoTotal: number;
  /** Costo total con los decimales de la regla de redondeo del proyecto. */
  precioUnitario: number;
  /** Override del APU; ausente cuando hereda del proyecto. */
  porcentajeIndirecto?: number;
  /** Ausente cuando ni el APU ni el proyecto tienen un %CI configurado. */
  porcentajeIndirectoEfectivo?: number;
  /** % de herramienta menor propio del APU; ausente cuando hereda el del proyecto. */
  porcentajeHerramientaMenor?: number;
  porcentajeHerramientaMenorEfectivo?: number;
  costoIndirecto: number;
  secciones: Array<{
    tipo: SeccionTipo;
    orden: number;
    subtotal: number;
    detalles: ApuDetalleResponse[];
  }>;
  advertencias?: AdvertenciaPlantillaResponse[];
}

export interface EspecificacionTecnicaRequest {
  texto: string;
}

/** GET /apus/{apuId}/especificacion-tecnica. `contenido` es null si no hay ET. */
export interface EspecificacionTecnicaResponse {
  apuId: string;
  contenido: string | null;
}

/** Body ausente o `copiarET: null` → no copiar la ET del APU origen. */
export interface ApuDuplicarRequest {
  copiarET?: boolean;
}

export interface ApuResumenResponse {
  id: string;
  codigo: string;
  descripcion: string;
  unidad: string;
  costoDirecto: number;
  costoTotal: number;
  /** Costo total con los decimales de la regla de redondeo del proyecto. */
  precioUnitario: number;
  vinculado: boolean;
}

export interface ApuCrearRequest {
  codigo: string;
  descripcion: string;
  unidad: string;
  plantillaId?: string;
}

// El record del backend es ApuPatchRequest(codigo, descripcion, unidad): no
// añadir campos aquí. El %CI se edita con PATCH /apus/{id}/porcentaje-indirecto
// y el de herramienta menor con PATCH /apus/{id}/porcentaje-herramienta-menor, los dos con un
// decimal crudo como body (plan 054 §2).
export interface ApuPatchRequest {
  codigo?: string;
  descripcion?: string;
  unidad?: string;
}

// Los tres primeros son @NotNull en main: sin `seccionTipo` el POST es un 400.
// `cantidad` y `rendimiento` son @DecimalMin("0.000001"): mandar 0 también es
// un 400, así que `rendimiento` se omite en vez de enviarse a cero.
export interface ApuDetalleCrearRequest {
  seccionTipo: SeccionTipo;
  insumoId: string;
  cantidad: Decimal;
  rendimiento?: Decimal;
  usarPrecio?: UsarPrecio;
}

/** Qué precio usa la fila si el proyecto ya tiene ese insumo con otro; sin él, el backend responde 409. */
export type UsarPrecio = "PROYECTO" | "ELEGIDO";

export interface ApuDetallePatchRequest {
  cantidad?: Decimal;
  rendimiento?: Decimal;
  precioOverride?: Decimal | null;
  orden?: number;
}

// El desglose de cálculo (P-27) es dinero como `number`, no `Decimal` string:
// ésa es la partición del §2 del handoff. `operacion` es la fórmula en texto que
// el backend ya compone ("4.690900 × 0.180000"); la UI la muestra, no la arma.
// ApuCalculoResponse no lleva @JsonInclude(NON_NULL): los nulos sí viajan.
export interface ApuCalculoLinea {
  detalleId: string;
  orden: number;
  seccion: SeccionTipo;
  esHerramientaMenor: boolean;
  // La fila de Herramienta Menor no tiene insumo.
  insumoId: string | null;
  descripcion: string;
  cantidad: number | null;
  rendimiento: number | null;
  precioEfectivo: number | null;
  costoHora: number | null;
  operacion: string;
  resultado: number;
}

export interface ApuCalculoSeccion {
  tipo: SeccionTipo;
  subtotal: number;
  operacion: string;
  resultado: number;
  lineas: ApuCalculoLinea[];
}

export interface ApuCalculoResponse {
  apuId: string;
  codigo: string;
  // ciAplicado = COALESCE(apu.porcentajeIndirecto, proyecto.porcentajeIndirecto, 0).
  // No existe `descuento`: la cadena activa del motor es CD → CI → CT.
  parametros: { hm: number; ciDefault: number | null; ciAplicado: number };
  secciones: ApuCalculoSeccion[];
  // No existe `cdAjustado`: un contract test del backend lo custodia.
  resumen: { cd: number; ci: number; ct: number; pu: number };
}

/** De qué documento publicado sale una plantilla del sistema (plan 062 del backend). Las demás no lo traen. */
export interface OrigenPlantilla {
  proyecto: string;
  proceso: string;
  apu: string;
}

export interface PlantillaApuResumenResponse {
  id: string;
  nombre: string;
  tipo: "SISTEMA" | "PERSONAL";
  descripcionRubro?: string;
  unidad?: string;
  origen?: OrigenPlantilla;
  createdAt: string;
  updatedAt: string;
}

export interface AdvertenciaPlantillaResponse {
  insumoCodigo: string;
  /**
   * Sin precio: `no-existe-en-base-proyecto` y `codigo-de-otro-insumo`. Con precio:
   * `insumo-con-codigo-derivado` e `insumo-con-otro-precio`.
   */
  motivo: string;
  mensaje: string;
  // Solo con `insumo-con-otro-precio`: el proyecto ya tenía el insumo y conserva su precio.
  insumoDescripcion?: string;
  insumoUnidad?: string;
  codigoProyecto?: string;
  precioProyecto?: number;
  precioReferencia?: number;
}

export interface PlantillaApuCrearRequest {
  nombre: string;
  descripcionRubro?: string;
}

export interface PlantillaApuEditarRequest {
  nombre?: string;
  descripcionRubro?: string;
}

export interface PlantillaApuDetalleResponse extends PlantillaApuResumenResponse {
  snapshotSecciones: SnapshotPlantillaApu;
  advertencias?: AdvertenciaPlantillaResponse[];
}

export interface SnapshotPlantillaApuLinea {
  esHerramientaMenor?: boolean;
  insumoCodigo?: string;
  /** Las plantillas guardadas antes del plan 053 del backend no los traen. */
  insumoDescripcion?: string;
  insumoUnidad?: string;
  cantidad?: Decimal | number;
  rendimiento?: Decimal | number;
}

export interface SnapshotPlantillaApu {
  secciones: Array<{
    tipo: SeccionTipo;
    lineas: SnapshotPlantillaApuLinea[];
  }>;
}

export interface BuscarPlantillasParams {
  q?: string;
  tipos: Array<"SISTEMA" | "PERSONAL">;
  page?: number;
  size?: number;
}

export interface AgregarPlantillasRequest {
  capituloId?: string;
  plantillaIds: string[];
}

export interface ResultadoPlantillaLote {
  plantillaId: string;
  plantillaNombre: string;
  apuId: string;
  codigo: string;
  advertencias: AdvertenciaPlantillaResponse[];
}

export interface AgregarPlantillasResponse {
  presupuesto: PresupuestoResponse;
  resultados: ResultadoPlantillaLote[];
}

export interface ApuManualCompletoRequest {
  codigo?: string;
  descripcion: string;
  unidad: string;
  porcentajeIndirecto?: number;
  capituloId?: string;
  detalles: ApuDetalleCrearRequest[];
}

export interface ApuManualCompletoResponse {
  apu: ApuResponse;
  presupuesto: PresupuestoResponse;
}

/**
 * `POST /admin/plantillas-apu` (plan 078). `descripcionRubro`, no
 * `descripcion`: la forma anterior de esta interfaz no coincidía con
 * `PlantillaSistemaCrearRequest` del backend (`@ 2803575`) y no la usaba nadie
 * todavía, así que se corrige aquí en vez de arrastrar el nombre equivocado.
 */
export interface PlantillaSistemaCrearRequest {
  desdeApuId: string;
  nombre: string;
  descripcionRubro?: string;
}

/**
 * `GET/POST/PUT /admin/plantillas-apu` (`PlantillaApuAdminResponse`, plan
 * 078). Distinto de `PlantillaApuResumenResponse`/`PlantillaApuDetalleResponse`
 * (recurso `/plantillas-apu` sin rol, personal + sistema): éste sólo lista
 * SISTEMA, trae `usuarioId` (siempre `null` aquí, explícito — no ausente) y
 * `fechaCreacion` en vez de `createdAt`/`updatedAt`.
 */
export interface PlantillaApuAdminResponse {
  id: string;
  nombre: string;
  tipo: "SISTEMA";
  usuarioId: number | null;
  descripcionRubro: string | null;
  origen?: OrigenPlantilla;
  fechaCreacion: string;
}

/**
 * `PUT /admin/plantillas-apu/{id}` — `JsonNullable<String>` en los dos campos:
 * el backend distingue «clave ausente» (no toca el campo) de «clave con
 * `null`» (lo borra). El frontend sólo manda las claves que cambian; nunca
 * manda el objeto entero.
 */
export interface PlantillaApuAdminEditarRequest {
  nombre?: string;
  descripcionRubro?: string;
}

/**
 * `/admin/plantillas-proyecto` (plan 044 del backend). Mismo molde que
 * `/admin/plantillas-apu`, con `desdeProyectoId` y `descripcion`. La respuesta
 * no trae snapshot: el detalle sale de `GET /plantillas-proyecto/{id}`.
 */
export interface PlantillaProyectoSistemaCrearRequest {
  desdeProyectoId: string;
  nombre: string;
  descripcion?: string;
}

export interface PlantillaProyectoAdminResponse {
  id: string;
  nombre: string;
  tipo: "SISTEMA";
  descripcion: string | null;
  fechaCreacion: string;
}

export interface PlantillaProyectoAdminEditarRequest {
  nombre?: string;
  descripcion?: string;
}

// ————— Presupuesto y versiones (§11) —————
export interface PresupuestoVersionResponse {
  presupuestoId: string;
  version: number;
  esVigente: boolean;
  // La versión inicial no nace de ninguna otra.
  origenId?: string | null;
  notas?: string;
  fechaCreacion: string;
  totalGeneral: Decimal;
}

export interface PresupuestoVersionCrearRequest {
  origenId: string;
  notas?: string;
}

export interface CapituloResponse {
  id: string;
  item: string;
  descripcion: string;
  orden: number;
  total: Decimal;
  subcapitulos: CapituloResponse[];
  rubros: RubroResponse[];
}

export interface RubroResponse {
  id: string;
  item: string;
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidad: Decimal;
  precioUnitario: Decimal;
  precioTotal: Decimal;
  apuId: string;
}

export interface PresupuestoResponse {
  presupuestoId: string;
  version: number;
  esVigente: boolean;
  totalGeneral: Decimal;
  capitulos: CapituloResponse[];
}

export interface CapituloCrearRequest {
  descripcion: string;
  parentId?: string;
  orden?: number;
}

export interface CapituloEditarRequest {
  descripcion?: string;
}

export interface CapituloMoverRequest {
  parentId?: string | null;
  orden: number;
}

export interface RubroCrearRequest {
  apuId: string;
  cantidad: Decimal;
}

export interface RubroPatchRequest {
  cantidad?: Decimal;
}

export interface ResumenComponentesResponse {
  /** Costo directo por componente (sin CI). */
  porComponente: Record<string, Decimal>;
  /** Costos indirectos: `Σ porComponente + costoIndirecto == totalGeneral`. */
  costoIndirecto: Decimal;
  totalGeneral: Decimal;
  ivaReferencial: Decimal;
  totalConIva: Decimal;
}

export interface CapituloComparacionItem {
  item: string;
  descripcion: string;
  total: Decimal;
}

export interface PresupuestoComparacionItem {
  presupuestoId: string;
  version: number;
  totalGeneral: Decimal;
  porCapituloRaiz: CapituloComparacionItem[];
}

export interface ComparacionVersionesResponse {
  versiones: PresupuestoComparacionItem[];
}

export interface RubroRefResponse {
  id: string;
  item: string;
  codigo: string;
  descripcion: string;
}

export interface ValidacionPresupuestoResponse {
  exportable: boolean;
  itemsPuCero: RubroRefResponse[];
  itemsCantidadCero: RubroRefResponse[];
  itemsSinActividad: RubroRefResponse[];
  /** Rubros cuyo APU tiene filas sin insumo y con precio 0. */
  itemsConFilasPendientes: RubroRefResponse[];
}

// ————— Cronograma (§11) —————
//
// Escrito contra el paquete `ec.uce.propuestas.cronograma` de `origin/main`
// (plan 055), no contra `07-api-contract.md` §7, que describe el contrato
// anterior a los planes de backend 026–030.
//
// Dos escalas conviven aquí: el dinero va a 6 decimales
// (`totalGeneral`, `precioTotal`, …) y todo lo que es porcentaje o avance a 8
// (`pesoPonderado`, `avancePorPeriodo`, `desviacion`, `avanceFinal`).
export type UnidadTiempo = "SEMANA" | "MES";

/** `COMPLETO` sólo si toda desviación es 0,0000 y `avanceFinal` es 100,0000. */
export type EstadoDistribucion = "COMPLETO" | "BORRADOR";

/** Corrida de períodos consecutivos, 1-based e inclusiva por los dos extremos. */
export interface SegmentoResponse {
  inicio: number;
  fin: number;
}

export interface ActividadCronogramaResponse {
  id: string;
  rubroId: string;
  item: string;
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidad: Decimal;
  precioUnitario: Decimal;
  precioTotal: Decimal;
  /** Puntos de porcentaje, escala 8: 75,6757 se manda como `"75.67570000"`, no como `0.756757`. */
  pesoPonderado: Decimal;
  /**
   * Disperso: sólo los períodos asignados, con la clave 1-based como string.
   * Ojo — el campo homónimo de `CronogramaResponse` es un array denso.
   */
  avancePorPeriodo: Record<string, Decimal>;
  segmentos: SegmentoResponse[];
  /** `pesoPonderado − Σ avancePorPeriodo`, escala 8. */
  desviacion: Decimal;
}

export interface CronogramaResponse {
  id: string;
  presupuestoId: string;
  unidadTiempo: UnidadTiempo;
  numeroPeriodos: number;
  totalGeneral: Decimal;
  totalGeneralRevisado: Decimal | null;
  fechaRevision: string | null;
  estadoDistribucion: EstadoDistribucion;
  desactualizado: boolean;
  /** Σ de todos los avances, escala 8. */
  avanceFinal: Decimal;
  actividades: ActividadCronogramaResponse[];
  /** Array **denso** de largo `numeroPeriodos`: la posición 0 es el período 1. */
  avancePorPeriodo: Decimal[];
  avanceAcumulado: Decimal[];
}

export interface GanttBloqueResponse {
  cronograma: CronogramaResponse;
  capitulos: CapituloCronogramaResponse[];
}
/** Read-only projection returned by GET /cronogramas/{id}/vistas. */
export interface CronogramaVistasResponse {
  cronogramaId: string;
  gantt: GanttBloqueResponse;
  valorizado: ValorizadoBloqueResponse;
  curvaS: CurvaSResponse;
}
/** Recursive chapter tree shared by the Gantt and valued projections. */
export interface CapituloCronogramaResponse {
  id: string;
  item: string;
  descripcion: string;
  subcapitulos: CapituloCronogramaResponse[];
  rubros: RubroCronogramaResponse[];
}
export interface RubroCronogramaResponse {
  id: string;
  item: string;
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidad: Decimal;
  precioUnitario: Decimal;
  precioTotal: Decimal;
  /** Null when the rubro has no activity in the cronograma. */
  montoPorPeriodo: Record<string, Decimal> | null;
  /** Null when the rubro has no activity in the cronograma. */
  montoTotal: Decimal | null;
  actividad: ActividadCronogramaResponse | null;
}
export interface PeriodoValorizadoResponse {
  periodo: number;
  porcentajeParcial: Decimal;
  porcentajeAcumulado: Decimal;
  montoParcial: Decimal;
  montoAcumulado: Decimal;
}
export interface TotalesCronogramaResponse {
  avanceFinalPorcentaje: Decimal;
  montoTotalGeneral: Decimal;
  porcentajeCierre: Decimal;
  /** Plan 039: total del presupuesto (opcional: un back anterior no lo envía). */
  montoPresupuesto?: Decimal;
  /** Plan 039: max(0, montoPresupuesto − montoTotalGeneral). */
  montoSinProgramar?: Decimal;
  /** Plan 039: actividades sin distribución por período. */
  actividadesSinAsignar?: number;
}
export interface ValorizadoBloqueResponse {
  periodos: PeriodoValorizadoResponse[];
  capitulos: CapituloCronogramaResponse[];
  totales: TotalesCronogramaResponse;
}
export interface PuntoCurvaSResponse {
  periodo: number;
  porcentajeParcial: Decimal;
  porcentajeAcumulado: Decimal;
  montoParcial: Decimal;
  montoAcumulado: Decimal;
}
export interface CurvaSResponse {
  puntos: PuntoCurvaSResponse[];
}

export interface CronogramaCrearRequest {
  unidadTiempo: UnidadTiempo;
  numeroPeriodos: number;
}

/** Los dos primeros son obligatorios también al reconfigurar. */
export interface CronogramaConfigurarRequest {
  unidadTiempo: UnidadTiempo;
  numeroPeriodos: number;
  confirmarPerdida?: boolean;
}

/**
 * El PATCH de actividad es una unión discriminada por `operacion`, y el parser
 * del backend rechaza cualquier propiedad fuera de la lista de su operación.
 */
export type ActividadProgramarRequest =
  | { operacion: "REEMPLAZAR_AVANCES"; avancePorPeriodo: Record<string, Decimal> }
  | { operacion: "DISTRIBUIR_UNIFORME"; periodos: number[] }
  | { operacion: "MOVER_SEGMENTO"; inicio: number; fin: number; delta: number }
  | {
      operacion: "REDIMENSIONAR_SEGMENTO";
      inicio: number;
      fin: number;
      nuevoInicio: number;
      nuevoFin: number;
    };

/** Un avance que la reconfiguración va a borrar. */
export interface PerdidaAvanceResponse {
  actividadId: string;
  periodo: number;
  valor: Decimal;
}

/**
 * Los 409 de configuración y de programación NO pasan por
 * `GlobalExceptionMapper`, así que no traen `type`/`title`/`status`: se
 * distinguen por `codigo`. El de creación sí es Problem+JSON normal.
 */
export interface ConflictoCronograma {
  codigo: string;
  mensaje: string;
  perdidas?: PerdidaAvanceResponse[];
}

// ————— Documentos: presupuesto y APUs —————
export interface DocumentoPreflightDetalle {
  codigo: string;
  mensaje: string;
  rubros: RubroRefResponse[];
}

/** PreflightDocumento: respuesta 200 y cuerpo directo del 409 de descarga. */
export type DocumentoPreflightResponse = {
  presupuestoId: string;
  version: number;
  exportable: boolean;
  bloqueos: DocumentoPreflightDetalle[];
  warnings: DocumentoPreflightDetalle[];
} & (
  | {
      documento: "presupuesto";
      formato: "pdf";
      opciones: { orientacion: "vertical" | "horizontal" };
    }
  | { documento: "apus"; formato: "xlsx"; opciones: { layout: "pestanas" | "apilado" } }
  | { documento: "presupuesto"; formato: "xlsx"; opciones: Record<string, never> }
  | { documento: "apus"; formato: "pdf"; opciones: Record<string, never> }
);

// ————— Documentos: exportación del cronograma (§11) —————
/**
 * Transcritos de `ec.uce.propuestas.cronograma.dto` en `origin/main @ 5673615`
 * (plan 031 del backend), que los sirve por
 * `GET /documentos/cronograma/{presupuestoId}/preflight?formato=xlsx|pdf|mspdi` y
 * el 409 de `POST /documentos/cronograma/{presupuestoId}/exportaciones` (el GET
 * de bytes se retiró en la etapa 05).
 *
 * Los cuatro `record` llevan `@JsonInclude(JsonInclude.Include.ALWAYS)` —lo
 * contrario del patrón C de `docs/bugs.md`—, así que ninguna clave se omite:
 * `actividadId` **llega como `null`** cuando el bloqueo no viene de una
 * actividad concreta. Por eso es `actividadId: string | null`, clave
 * obligatoria, y no `actividadId?: string`.
 *
 * `codigo` es `string` a propósito y no una unión cerrada de los siete
 * bloqueos que el backend emite hoy: la UI muestra `detalle` —que el servidor
 * ya redacta en español— y no ramifica por código, así que un bloqueo nuevo del
 * backend no debe romper el tipado. Si algún día hace falta ramificar, ese será
 * el momento de cerrar la unión, no antes.
 */
export type FormatoExportCronograma = "xlsx" | "pdf" | "mspdi";

export interface BloqueoExportResponse {
  codigo: string;
  actividadId: string | null;
  detalle: string;
}

export interface WarningExportResponse {
  codigo: string;
  detalle: string;
}

export interface CronogramaExportPreflightResponse {
  exportable: boolean;
  formato: FormatoExportCronograma;
  bloqueos: BloqueoExportResponse[];
  warnings: WarningExportResponse[];
}

/** Cuerpo del 409 `export-bloqueado`: un superconjunto de `ErrorPayload`. */
export interface BloqueoExportDetalle {
  presupuestoId: string;
  formato: FormatoExportCronograma;
  codigo: "export-bloqueado";
  mensaje: string;
  bloqueos: BloqueoExportResponse[];
  warnings: WarningExportResponse[];
}

// ————— Super-Admin (§11) —————
// Valores de referencia sí tiene backend real (plan 079):
// `ValorReferenciaAdminResource` (`@Path("/admin/valores-referencia")`,
// `@RolesAllowed("SUPER_ADMIN")`). Ver más abajo, junto a `UsuarioAdminResponse`.
//
// Usuarios sí tiene backend real (plan 077): `UsuarioAdminResource`
// (`@Path("/admin/usuarios")`, `@RolesAllowed("SUPER_ADMIN")`). El gate
// `admin-usuarios` sigue cerrado en `MODULOS_SIN_BACKEND` — este DTO ya
// funciona, pero la pantalla real aún no está enchufada al Set (plan 081).
export interface UsuarioAdminResponse {
  id: string;
  nombre: string;
  email: string;
  rol: Rol;
  activo: boolean;
  emailVerificado: boolean;
  fechaCreacion: string;
}

/** `POST /admin/usuarios` — los tres campos son `@NotNull`. */
export interface UsuarioInvitarRequest {
  nombre: string;
  email: string;
  rol: Rol;
}

/**
 * `PUT /admin/usuarios/{id}` — los tres campos son `@NotNull`. Sin `email`: el
 * correo no se edita por aquí (el backend lo ignora en silencio si se manda,
 * pero el frontend no lo manda nunca).
 */
export interface UsuarioAdminEditarRequest {
  nombre: string;
  rol: Rol;
  activo: boolean;
}

/**
 * `GET /proyectos/parametros-sistema` devuelve la **entidad cruda**
 * `ParametrosSistema`, no un DTO: además de los once números trae `id`, seis
 * booleanos de display, `mensajeFooter`, `modoCodigoRubro` y `updatedAt`.
 *
 * Antes esos diez campos **no estaban aquí** «porque la UI no los usa». Eso
 * dejó la interfaz mintiendo respecto a `parametrosSistemaSchema`, que sí los
 * exige y es `.strict()`: la fixture cumplía el tipo, fallaba el esquema, y
 * cinco tests se caían en cuanto el plan 076 metió validación en el seam. Un
 * DTO que describe menos de lo que llega no es más simple, es falso. Forma
 * comprobada por `curl` contra el backend real (`@ 2803575`).
 *
 * Son `BigDecimal` serializados como número JSON, y son editables: `number`
 * por los dos ejes de la política de dinero (plan 061). Todas las columnas son
 * `nullable = false` con default en la entidad salvo `porcentajeIndirecto`, así
 * que los ocho rangos llegan siempre y no hay que inventarles un valor.
 */
export interface ParametrosSistemaResponse {
  id: number;
  porcentajeHerramientaMenor: number;
  porcentajeIndirecto: number | null;
  iva: number;
  moneda: string;
  rangoHmMin: number;
  rangoHmMax: number;
  rangoCiMin: number;
  rangoCiMax: number;
  rangoDescuentoMin: number;
  rangoDescuentoMax: number;
  rangoIvaMin: number;
  rangoIvaMax: number;
  mostrarSeccionesVacias: boolean;
  sufijosSeccionActivos: boolean;
  mostrarSubtotalesSeccion: boolean;
  mostrarSubtotalesPie: boolean;
  mostrarNombreProyectoHeader: boolean;
  enumerarApus: boolean;
  mensajeFooter: string | null;
  modoCodigoRubro: "AUTOGENERADO" | "MANUAL";
  updatedAt: string;
}

/**
 * `ParametrosSistemaEditarRequest` — diez de los once campos numéricos son
 * `@NotNull` en el backend, así que un PUT parcial (la pantalla mandaba cuatro)
 * es un 400. Todos van en `[0, 1]`.
 */
export interface ParametrosSistemaEditarRequest {
  porcentajeHerramientaMenor: number;
  porcentajeIndirecto?: number | null;
  iva: number;
  rangoHmMin: number;
  rangoHmMax: number;
  rangoCiMin: number;
  rangoCiMax: number;
  rangoDescuentoMin: number;
  rangoDescuentoMax: number;
  rangoIvaMin: number;
  rangoIvaMax: number;
  moneda?: string;
}

/**
 * `ValorReferenciaAdminResponse` (plan 079). `valor` viaja como `string`: es un
 * decimal de sólo lectura (ADR 9, cero aritmética), se muestra tal cual y se
 * edita como texto — no `number`. `actualizado` es un `Instant` ISO-8601, una
 * fecha, no dinero: no pasa por ningún formateador de importes. La `clave` va
 * siempre en el path de la petición, nunca en el cuerpo.
 */
export interface ValorReferenciaResponse {
  clave: string;
  valor: string;
  descripcion: string;
  fuente: string;
  actualizado: string;
}

/**
 * `PUT /admin/valores-referencia/{clave}` — los tres campos son `@NotBlank`
 * (`valor` con `@Size(max=100)`, `fuente` con `@Size(max=200)`). Sin `clave`:
 * va codificada en el path, no en el cuerpo.
 */
export interface ValorReferenciaEditarRequest {
  valor: string;
  descripcion: string;
  fuente: string;
}

/**
 * `LogActividadResponse` (plan 080). `LogActividadResource`
 * (`@Path("/admin/logs")`, `@RolesAllowed("SUPER_ADMIN")`, sólo GET) — sin
 * mutaciones, sin exportación. Confirmado por `curl` contra el backend real el
 * 2026-09-10.
 *
 * `usuarioId` es el UUID del actor, no el BIGINT interno; `usuarioId` y
 * `usuarioNombre` llegan `null` explícito cuando el log no tiene actor
 * (`LogActividadResponse.from`). `entidadId` también llega `null` explícito —
 * se ve en la captura — así que aquí va `.nullable()`, no `.optional()`
 * (Patrón C invertido, ver plan 080 §05).
 *
 * `detalle` es JSON libre; el backend garantiza que no lleva PII
 * (`LogActividadDetalleValidator`, `LogActividadSinPiiTest`): la UI lo muestra
 * tal cual, sin interpretarlo.
 */
export interface LogActividadResponse {
  id: string;
  usuarioId: string | null;
  usuarioNombre: string | null;
  evento: string;
  entidad: string;
  entidadId: string | null;
  detalle: Record<string, unknown>;
  fecha: string;
}

// ————— Display config —————
export interface DisplayConfigResponse {
  precisionDinero: number;
  precisionPorcentaje: number;
}
