import type {
  ProyectoEjemploResponse,
  ProyectoResponse,
  ParametrosProyectoResponse,
  PerfilRedondeoResponse,
  ParametrosProyectoCiResponse,
  FirmanteResponse,
} from "@/api/contract";
import { asDecimal } from "@/lib/decimal";

// UUIDv7 públicos (backend Plan 07 — columna public_id).
export const PROYECTO_1 = "01927f4e-1a2b-7c3d-8e4f-000000000001";
export const PROYECTO_2 = "01927f4e-1a2b-7c3d-8e4f-000000000002";
export const PROYECTO_3 = "01927f4e-1a2b-7c3d-8e4f-000000000003";

export const proyectosFixture: ProyectoResponse[] = [
  {
    id: PROYECTO_1,
    nombreProyecto: "Puente Ambato",
    codigo: "AMB-001",
    estado: "EN_PROCESO",
    descripcion: "Construcción del puente Ambato",
    direccionInstitucional: "MTOP",
    subdireccionInstitucional: "Subdirección de Obra Pública",
    anio: 2026,
    fechaInicio: "2026-01-15",
    plazoEjecucion: 8,
    plazoUnidad: "MES",
    tieneLogo: false,
    disponibleParaCopiar: false,
    updatedAt: "2026-01-15T00:00:00Z",
  },
  {
    id: PROYECTO_2,
    nombreProyecto: "Vía Quito Sur",
    codigo: "UIO-002",
    estado: "BORRADOR",
    descripcion: "Mejoramiento de la vía Quito Sur",
    direccionInstitucional: "MTOP",
    subdireccionInstitucional: "Zona 3",
    anio: 2026,
    fechaInicio: "2026-03-20",
    plazoEjecucion: 12,
    plazoUnidad: "MES",
    tieneLogo: false,
    disponibleParaCopiar: false,
    updatedAt: "2026-03-20T00:00:00Z",
  },
  {
    id: PROYECTO_3,
    nombreProyecto: "Escuela Milagro",
    codigo: "MIL-003",
    estado: "FINALIZADO",
    descripcion: "Reconstrucción de la escuela Milagro",
    direccionInstitucional: "MinEduc",
    subdireccionInstitucional: "Coordinación Zonal 5",
    anio: 2026,
    fechaInicio: "2026-05-10",
    plazoEjecucion: 6,
    plazoUnidad: "MES",
    tieneLogo: false,
    disponibleParaCopiar: false,
    updatedAt: "2026-05-10T00:00:00Z",
  },
];

export const proyectoDetalleFixture: ProyectoResponse = {
  id: PROYECTO_1,
  nombreProyecto: "Puente Ambato",
  codigo: "AMB-001",
  estado: "EN_PROCESO",
  descripcion: "Construcción del puente Ambato",
  direccionInstitucional: "MTOP",
  subdireccionInstitucional: "Subdirección de Obra Pública",
  anio: 2026,
  fechaInicio: "2026-01-15",
  plazoEjecucion: 8,
  plazoUnidad: "MES",
  tieneLogo: false,
  disponibleParaCopiar: false,
  updatedAt: "2026-01-15T00:00:00Z",
};

export const EJEMPLO_1 = "01927f4e-1a2b-7c3d-8e4f-000000000101";
export const EJEMPLO_2 = "01927f4e-1a2b-7c3d-8e4f-000000000102";
export const EJEMPLO_3 = "01927f4e-1a2b-7c3d-8e4f-000000000103";

/** `GET /proyectos-ejemplo`: con dos versiones, con todo y sin los campos que pueden faltar. */
export const proyectosEjemploFixture: ProyectoEjemploResponse[] = [
  {
    id: EJEMPLO_1,
    nombreProyecto: "Cubiertas del campus universitario",
    codigo: "CUB-2026-004",
    descripcion: "Cambio de cubiertas en tres bloques de aulas.",
    totalGeneral: asDecimal("603591.860000"),
    numeroApus: 11,
    numeroVersiones: 2,
    duracion: 1,
    duracionUnidad: "MES",
  },
  {
    id: EJEMPLO_2,
    nombreProyecto: "Mercado municipal",
    codigo: "MER-2023",
    descripcion: "Construcción del mercado, con estructura metálica e instalaciones.",
    totalGeneral: asDecimal("395115.315500"),
    numeroApus: 298,
    numeroVersiones: 1,
    duracion: 12,
    duracionUnidad: "MES",
  },
  {
    id: EJEMPLO_3,
    nombreProyecto: "Vereda peatonal",
    codigo: null,
    descripcion: null,
    totalGeneral: asDecimal("0.000000"),
    numeroApus: 0,
    numeroVersiones: 1,
    duracion: null,
    duracionUnidad: null,
  },
];

export const parametrosCiFixture: ParametrosProyectoCiResponse = {
  proyectoId: PROYECTO_1,
  porcentajeIndirecto: 0.15,
  ciIndividualHabilitado: false,
  cantidadOverrides: 0,
};

/** Catálogo de `PerfilRedondeo` del backend (plan 048), en su orden. */
const perfil = (
  codigo: PerfilRedondeoResponse["codigo"],
  nombre: string,
  [costoHora, costoFila, subtotales, costoDirecto, costoIndirecto, precioUnitario, renglon]: [
    number | null,
    number | null,
    number | null,
    number | null,
    number | null,
    number,
    number | null,
  ],
): PerfilRedondeoResponse => ({
  codigo,
  nombre,
  porDefecto: codigo === "CADA_COSTO_A_2",
  reglaRedondeo: {
    costoHora,
    costoFila,
    subtotales,
    costoDirecto,
    costoIndirecto,
    precioUnitario,
    renglon,
    empates: "HALF_UP",
  },
});
export const perfilesRedondeoFixture: PerfilRedondeoResponse[] = [
  perfil("CADA_COSTO_A_2", "Cada costo a 2", [null, 2, null, null, 2, 2, null]),
  perfil("COSTO_HORA_Y_CADA_COSTO_A_2", "Costo hora y cada costo a 2", [2, 2, null, null, 2, 2, 2]),
  perfil("FILAS_A_4", "Filas a 4", [null, 4, null, 2, 2, 2, null]),
  perfil("SOLO_PRECIO_FINAL", "Solo el precio final", [null, null, null, null, null, 2, null]),
  perfil("ESCALONADO_4_3_2", "Escalonado 4-3-2", [null, null, 4, 3, 3, 2, null]),
  perfil("PRECIO_A_5", "Precio a 5 decimales", [null, 2, null, null, null, 5, null]),
];

export const parametrosFixture: ParametrosProyectoResponse = {
  // `proyectoId` lo manda el backend real y `parametrosProyectoSchema` lo exige
  // (es `.strict()`): sin él, `getValidado` rechaza la respuesta y la pantalla
  // no monta. Faltaba desde que el plan 076 metió validación en el seam.
  proyectoId: PROYECTO_1,
  porcentajeHerramientaMenor: 0.05,
  porcentajeIndirecto: 0.15,
  iva: 0.12,
  moneda: "USD",
  mostrarSeccionesVacias: false,
  sufijosSeccionActivos: true,
  mostrarSubtotalesSeccion: true,
  mostrarSubtotalesPie: false,
  mostrarNombreProyectoHeader: true,
  enumerarApus: false,
  mensajeFooter: "",
  modoCodigoRubro: "AUTOGENERADO",
  reglaRedondeo: perfilesRedondeoFixture[0].reglaRedondeo,
  perfilRedondeo: "CADA_COSTO_A_2",
};

export const FIRMANTE_1 = "01927f50-1a2b-7c3d-8e4f-000000000001";
export const FIRMANTE_2 = "01927f50-1a2b-7c3d-8e4f-000000000002";

export const firmantesFixture: FirmanteResponse[] = [
  {
    id: FIRMANTE_1,
    nombre: "Ing. Juan Pérez",
    cargo: "Director de Obra",
    rol: "CONSOLIDADO",
    orden: 1,
  },
  { id: FIRMANTE_2, nombre: "Arq. María López", cargo: "Supervisora", rol: "APROBADO", orden: 1 },
];
