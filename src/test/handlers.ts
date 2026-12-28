import { asDecimal } from "@/lib/decimal";
import { http, HttpResponse } from "msw";
import type {
  FormatoExportCronograma,
  CopiaProyectoResponse,
  ProyectoResponse,
  PresupuestoVersionResponse,
  PlantillaProyectoResponse,
  ProyectoDesdePlantillaResponse,
} from "@/api/contract";
import type { Problem } from "@/api/problem";
import { tokenFixture, usuarioFixture, perfilFixture } from "./fixtures/auth";
import { reglaRedondeoSchema } from "@/api/schemas";
import {
  proyectosFixture,
  proyectoDetalleFixture,
  proyectosEjemploFixture,
  parametrosFixture,
  perfilesRedondeoFixture,
  parametrosCiFixture,
  firmantesFixture,
} from "./fixtures/proyectos";
import {
  insumosFixture,
  basesCentralesFixture,
  insumosBusquedaFixture,
  copiaBaseResultadoFixture,
  importResultadoFixture,
  insumoUsoFixture,
  basesPersonalesFixture,
} from "./fixtures/insumos";
import {
  apuResumenFixture,
  apuDetalleFixture,
  apuConHmFixture,
  apuCalculoFixture,
  plantillaDetalleFixture,
  PLANTILLA_LOTE_ERROR,
} from "./fixtures/apu";
import {
  presupuestoFixture,
  validacionFixture,
  resumenComponentesFixture,
  comparacionFixture,
  PRESUPUESTO_V1,
  PRESUPUESTO_V2,
  PRESUPUESTO_V3,
} from "./fixtures/presupuesto";
import {
  cronogramaFixture,
  cronogramaVistasFixture,
  perdidasFixture,
  preflightBloqueadoFixture,
  preflightExportableFixture,
} from "./fixtures/cronograma";
import {
  parametrosSistemaFixture,
  basesCentralesFixtureAdmin,
  plantillasProyectoAdminFixture,
  usuariosAdminFixture,
  plantillasAdminFixture,
  valoresReferenciaFixture,
  logsActividadFixture,
} from "./fixtures/admin";

const API = "*/api/v1";

// Los ids de la fila de Herramienta Menor y del proyecto creado desde plantilla
// eran numéricos y ningún test podía ver que el seam los manda como UUID.
export const DETALLE_HM = "018f8a50-0000-7000-8000-000000000200";
// Estas dos ramas de 409 comparaban `Number(params.id)` contra 99 y 2: con
// UUIDs eso es NaN y nunca entraban. Eran handlers de error inalcanzables.
export const INSUMO_EN_USO = "018f8a20-0000-7000-8000-000000000099";
export const APU_REFERENCIADO = "018f8a40-0000-7000-8000-000000000099";
// `DELETE /admin/usuarios/{id}` con este id simula el 409 real
// `usuario-con-proyectos-impedido` (`TC-12-P38-03-delete-con-proyectos.bru`),
// que no se pudo provocar por curl sin ensuciar datos del backend real.
export const USUARIO_CON_PROYECTOS = "018f8a40-0000-7000-8000-000000000199";
// Editar, desactivar o eliminar este usuario simula el 409 `ultimo-administrador`
// (`UsuarioAdminService.exigirOtroAdministrador`).
export const ULTIMO_ADMINISTRADOR = "018f8a40-0000-7000-8000-000000000198";
// Verificar con este token simula confirmar un cambio a un correo ya ocupado.
export const TOKEN_CORREO_OCUPADO = "tok-correo-ocupado";
// `DELETE /admin/valores-referencia/{clave}` con esta clave simula el 404 real
// comprobado por curl el 2026-09-10: "borrar lo ya borrado".
export const VALOR_INEXISTENTE = "ZZZ_NO_EXISTE";
// Los dos presupuestos con los que la exportación del cronograma se sale del
// camino feliz: uno ajeno (404) y uno con bloqueos (preflight `exportable:
// false` y 409 en la descarga).
export const PRESUPUESTO_AJENO = "018f8a60-0000-7000-8000-000000000404";
export const PRESUPUESTO_BLOQUEADO = "018f8a60-0000-7000-8000-000000000409";
export const PROYECTO_COPIADO = "018f8a10-0000-7000-8000-000000000098";
export const PROYECTO_DESDE_PLANTILLA = "018f8a10-0000-7000-8000-000000000099";

const plantillasProyecto: PlantillaProyectoResponse[] = [
  // Plan 044 del backend: el listado trae SISTEMA + PERSONALES del caller.
  {
    id: "018f8a60-0000-7000-8000-000000000003",
    nombre: "Edificio tipo",
    tipo: "SISTEMA",
    descripcion: "Plantilla del sistema",
    snapshotEstructura: {
      cabecera: { codigo: "ED-01", plazoEjecucion: 6, plazoUnidad: "MES" },
      parametros: { porcentajeIndirecto: 0.18, iva: 0.15, moneda: "USD" },
      capitulos: [
        {
          item: "1",
          descripcion: "Obras preliminares",
          hijos: [],
          rubros: [
            {
              item: "1.1",
              codigo: "R-001",
              descripcion: "Replanteo y nivelación",
              unidad: "m2",
              apu: { codigo: "R-001", filas: [{ seccionTipo: "MANO_OBRA" }] },
            },
          ],
        },
      ],
    },
    fechaCreacion: "2026-01-01T00:00:00Z",
  },
  {
    id: "018f8a60-0000-7000-8000-000000000001",
    nombre: "Plantilla proyecto",
    tipo: "PERSONAL",
    descripcion: "Plantilla de prueba",
    snapshotEstructura: { capitulos: [{ item: "1", descripcion: "Preliminares" }] },
    fechaCreacion: "2026-01-01T00:00:00Z",
  },
];

const esRegistro = (valor: unknown): valor is Record<string, unknown> =>
  valor !== null && typeof valor === "object" && !Array.isArray(valor);

const camposExactos = (valor: Record<string, unknown>, permitidos: readonly string[]) =>
  Object.keys(valor).every((campo) => permitidos.includes(campo));

const esDecimalPositivo = (valor: unknown) =>
  (typeof valor === "number" || typeof valor === "string") &&
  Number.isFinite(Number(valor)) &&
  Number(valor) > 0;

const esUuidV7 = (valor: unknown): valor is string =>
  typeof valor === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(valor);

const CAMPOS_PROYECTO = [
  "nombreProyecto",
  "codigo",
  "descripcion",
  "anio",
  "fechaInicio",
  "plazoEjecucion",
  "plazoUnidad",
  "direccionInstitucional",
  "subdireccionInstitucional",
] as const;

const CAMPOS_FIRMANTE = ["nombre", "cargo", "rol", "orden"] as const;

/**
 * El cuerpo de error tal cual lo manda el backend: `ErrorPayload(codigo,
 * mensaje)` y `Content-Type: application/json`.
 *
 * Fabricaba RFC 7807 —otro Content-Type y otros campos—, un protocolo que el
 * backend no ha hablado nunca. Con 9 llamadas aquí dentro, la suite entera
 * validaba el frontend contra un servidor imaginario: verde en el gate y
 * muerto en producción. Mientras esto mienta, el gate vuelve a dar verde sobre
 * ese servidor, así que es el paso que hace permanente el arreglo del plan 063.
 */
export const problema = (
  status: number,
  codigo: string,
  mensaje: string,
  extra: Partial<Problem> = {},
) => HttpResponse.json<Problem>({ codigo, mensaje, ...extra }, { status });

// Los handlers aceptaban cualquier body, así que el seam no podía ver un campo
// de más ni uno mal nombrado: así pasaron `porcentajeIndirecto` en
// PATCH /apus/{id} y `descripcion` en PUT /plantillas-apu/{id} (plan 054), los
// dos descartados en silencio por Jackson con un 200 de vuelta. El arreglo de
// fondo es la validación Zod del plan 028; esto cierra los agujeros conocidos.
// ponytail: lista blanca por endpoint, sirve hasta que el 028 valide el seam entero.
const soloCampos = async (request: Request, ...permitidos: string[]) => {
  const cuerpo = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const sobran = Object.keys(cuerpo).filter((k) => !permitidos.includes(k));
  return sobran.length === 0
    ? null
    : problema(400, "campo-desconocido", `El backend no acepta: ${sobran.join(", ")}`);
};

// Era una copia de `problema()` que ya emitía `{codigo, mensaje}` porque el
// cronograma no podía fingir 7807: sus tres 409 se distinguen por `codigo`, y
// el de configuración añade `perdidas[]`. Ahora que `problema()` dice la
// verdad, las dos son la misma función.
const errorCronograma = problema;

/** `ArchivoGenerado` + el `switch` de `CronogramaDescargaService.generar`. */
const ARCHIVO_CRONOGRAMA: Record<
  FormatoExportCronograma,
  { mediaType: string; extension: string }
> = {
  xlsx: {
    mediaType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    extension: "xlsx",
  },
  pdf: { mediaType: "application/pdf", extension: "pdf" },
  // MSPDI sale como XML, no como `.mspdi` ni `.mpp`.
  mspdi: { mediaType: "application/xml", extension: "xml" },
};

const FORMATO_NO_SOPORTADO = "Formato no soportado (permitidos: xlsx | pdf | mspdi)";

/** `null` cuando falta, está vacío o no es uno de los tres: el backend da 400. */
const leerFormatoCronograma = (request: Request): FormatoExportCronograma | null => {
  const formato = new URL(request.url).searchParams.get("formato");
  // `hasOwn` y no `in`: `in` casa además las heredadas (`?formato=constructor`
  // pasaría la guarda y luego reventaría al desestructurar).
  return formato !== null && Object.hasOwn(ARCHIVO_CRONOGRAMA, formato)
    ? (formato as FormatoExportCronograma)
    : null;
};

const leerCuerpo = async (request: Request) =>
  (await request
    .clone()
    .json()
    .catch(() => ({}))) as Record<string, unknown>;

const MAX_PERIODOS: Record<string, number> = { SEMANA: 520, MES: 120 };

/** `unidadTiempo` y `numeroPeriodos` son obligatorios en el POST y en el PUT. */
const validarConfiguracion = (cuerpo: Record<string, unknown>) => {
  const { unidadTiempo, numeroPeriodos } = cuerpo;
  if (typeof unidadTiempo !== "string" || !(unidadTiempo in MAX_PERIODOS)) {
    return errorCronograma(400, "validacion", "unidadTiempo solo admite SEMANA o MES");
  }
  if (!Number.isInteger(numeroPeriodos)) {
    return errorCronograma(400, "validacion", "numeroPeriodos es obligatorio y debe ser un entero");
  }
  const max = MAX_PERIODOS[unidadTiempo];
  return Number(numeroPeriodos) >= 1 && Number(numeroPeriodos) <= max
    ? null
    : errorCronograma(
        400,
        "validacion",
        `numeroPeriodos fuera del límite canónico para ${unidadTiempo}: 1..${max}`,
      );
};

/** Los arrays de avance son densos y de largo `numeroPeriodos`. */
const reconfigurado = (cuerpo: Record<string, unknown>, status: number) => {
  const n = Number(cuerpo.numeroPeriodos);
  const denso = (valores: readonly string[]) =>
    Array.from({ length: n }, (_, i) => valores[i] ?? "0.0000");
  return HttpResponse.json(
    {
      ...cronogramaFixture,
      unidadTiempo: cuerpo.unidadTiempo,
      numeroPeriodos: n,
      avancePorPeriodo: denso(cronogramaFixture.avancePorPeriodo),
      avanceAcumulado: denso(cronogramaFixture.avanceAcumulado),
    },
    { status },
  );
};

// El PATCH de actividad es una unión discriminada por `operacion` y el parser
// rechaza cualquier propiedad fuera de la lista de la suya.
const CAMPOS_OPERACION: Record<string, string[]> = {
  REEMPLAZAR_AVANCES: ["avancePorPeriodo"],
  DISTRIBUIR_UNIFORME: ["periodos"],
  MOVER_SEGMENTO: ["inicio", "fin", "delta"],
  REDIMENSIONAR_SEGMENTO: ["inicio", "fin", "nuevoInicio", "nuevoFin"],
};

const validarProgramacion = (cuerpo: Record<string, unknown>, actividadId: string) => {
  const n = cronogramaFixture.numeroPeriodos;
  const enRango = (p: unknown) => Number.isInteger(p) && Number(p) >= 1 && Number(p) <= n;

  if (cuerpo.operacion === "REEMPLAZAR_AVANCES") {
    const avances = cuerpo.avancePorPeriodo;
    if (typeof avances !== "object" || avances === null || Array.isArray(avances)) {
      return errorCronograma(400, "validacion", "avancePorPeriodo debe ser un objeto JSON");
    }
    for (const [clave, valor] of Object.entries(avances)) {
      if (!/^[0-9]+$/.test(clave) || !enRango(Number(clave))) {
        return errorCronograma(400, "validacion", `Clave de período fuera del rango 1..${n}`);
      }
      // Un número JSON aquí es un 400: el avance viaja como decimal string.
      if (typeof valor !== "string") {
        return errorCronograma(400, "validacion", "Valor de avance debe ser un decimal string");
      }
      if ((valor.split(".")[1] ?? "").length > 4) {
        return errorCronograma(400, "validacion", `Avance con escala mayor que 4: ${valor}`);
      }
      if (Number(valor) < 0) {
        return errorCronograma(
          400,
          "validacion",
          `Los avances no pueden ser negativos; clave=${clave}`,
        );
      }
    }
  }

  if (cuerpo.operacion === "DISTRIBUIR_UNIFORME") {
    const periodos = cuerpo.periodos;
    if (!Array.isArray(periodos) || periodos.length === 0) {
      return errorCronograma(400, "validacion", "periodos no puede ser vacío");
    }
    if (!periodos.every(enRango)) {
      return errorCronograma(400, "validacion", `Período fuera del rango 1..${n}`);
    }
    if (new Set(periodos).size !== periodos.length) {
      return errorCronograma(400, "validacion", "Períodos duplicados");
    }
  }

  if (cuerpo.operacion === "MOVER_SEGMENTO" || cuerpo.operacion === "REDIMENSIONAR_SEGMENTO") {
    const { inicio, fin } = cuerpo;
    if (!enRango(inicio) || !enRango(fin) || Number(fin) < Number(inicio)) {
      return errorCronograma(400, "validacion", "fin debe ser >= inicio y estar en rango");
    }
    const mover = cuerpo.operacion === "MOVER_SEGMENTO";
    if (mover && (!Number.isInteger(cuerpo.delta) || cuerpo.delta === 0)) {
      return errorCronograma(400, "validacion", "delta no puede ser cero");
    }
    const delta = Number(cuerpo.delta);
    const destinoIni = mover ? Number(inicio) + delta : Number(cuerpo.nuevoInicio);
    const destinoFin = mover ? Number(fin) + delta : Number(cuerpo.nuevoFin);
    if (!enRango(destinoIni) || !enRango(destinoFin) || destinoFin < destinoIni) {
      return errorCronograma(400, "validacion", `El destino sale del rango 1..${n}`);
    }
    // 409 sólo si el destino pisa OTRO segmento de la misma actividad.
    const segmentos = cronogramaFixture.actividades.find((a) => a.id === actividadId)?.segmentos;
    const ajenos = (segmentos ?? []).filter(
      (s) => s.inicio !== Number(inicio) || s.fin !== Number(fin),
    );
    if (ajenos.some((s) => destinoIni <= s.fin && destinoFin >= s.inicio)) {
      return errorCronograma(
        409,
        "segmento-solapado",
        "El destino colisiona con claves fuera del segmento fuente",
      );
    }
  }

  return HttpResponse.json(cronogramaFixture);
};

export const pagina = <T>(items: T[]) => ({
  items,
  page: 0,
  size: 25,
  total: items.length,
  totalPaginas: 1,
});

const versionesStub: PresupuestoVersionResponse[] = [
  {
    presupuestoId: PRESUPUESTO_V1,
    version: 1,
    esVigente: false,
    notas: "Primera versión",
    totalGeneral: asDecimal("1000.000000"),
    fechaCreacion: "2026-02-01T00:00:00Z",
  },
  {
    presupuestoId: PRESUPUESTO_V2,
    version: 2,
    esVigente: true,
    origenId: PRESUPUESTO_V1,
    notas: "Segunda versión",
    totalGeneral: asDecimal("1200.000000"),
    fechaCreacion: "2026-03-01T00:00:00Z",
  },
];

const ultimoAdministrador = (id: unknown) =>
  id === ULTIMO_ADMINISTRADOR
    ? problema(
        409,
        "ultimo-administrador",
        "Es el último administrador activo: nombre a otro administrador antes de hacer este cambio",
      )
    : undefined;

/** Como `ReglaRedondeoRequest`: si va la regla, los ocho campos son obligatorios. */
const reglaRedondeoIncompleta = async (request: Request) => {
  const { reglaRedondeo } = (await request.clone().json()) as { reglaRedondeo?: unknown };
  return reglaRedondeo === undefined || reglaRedondeoSchema.safeParse(reglaRedondeo).success
    ? undefined
    : problema(400, "validacion", "reglaRedondeo: falta un campo o no es válido");
};

/** Las dos rutas de copia aceptan el mismo cuerpo y responden igual: aquí, sin precios cambiados. */
async function responderCopia(
  request: Request,
  original: { nombreProyecto: string; codigo?: string | null } | undefined,
  noEncontrado: string,
) {
  const cuerpo: unknown = await request.json().catch(() => null);
  if (!esRegistro(cuerpo) || !camposExactos(cuerpo, ["nombre", "contenido"]))
    return problema(400, "validacion", "Cuerpo de copia inválido");
  const { nombre, contenido } = cuerpo;
  if (nombre !== undefined && (typeof nombre !== "string" || nombre.length > 200))
    return problema(400, "validacion", "nombre: máximo 200 caracteres");
  if (contenido !== undefined && contenido !== "TODO" && contenido !== "ESTRUCTURA")
    return problema(400, "validacion", "contenido: valor no permitido");
  if (!original) return problema(404, "no-encontrado", noEncontrado);
  return HttpResponse.json<CopiaProyectoResponse>(
    {
      proyecto: {
        ...proyectoDetalleFixture,
        id: PROYECTO_COPIADO,
        nombreProyecto: nombre?.trim() || original.nombreProyecto,
        codigo: original.codigo ?? "",
        estado: "BORRADOR",
        disponibleParaCopiar: false,
      },
      preciosActualizados: 0,
      insumosSinBaseCentral: 0,
    },
    { status: 201 },
  );
}

export const handlers = [
  // El backend expone lectura y escritura en /proyectos/parametros-sistema,
  // fuera de /admin: la lectura sin rol, el PUT como SUPER_ADMIN.
  //
  // Va ANTES que `/proyectos/:id`: MSW casa por orden, así que la ruta con
  // parámetro se tragaba ésta y devolvía el 404 de «proyecto no encontrado».
  // La página caía a sus valores por defecto y el test la veía «funcionando».
  http.get(`${API}/proyectos/parametros-sistema`, () =>
    HttpResponse.json(parametrosSistemaFixture),
  ),
  http.put(
    `${API}/proyectos/parametros-sistema`,
    async ({ request }) =>
      (await soloCampos(
        request,
        "porcentajeHerramientaMenor",
        "porcentajeIndirecto",
        "iva",
        "rangoHmMin",
        "rangoHmMax",
        "rangoCiMin",
        "rangoCiMax",
        "rangoDescuentoMin",
        "rangoDescuentoMax",
        "rangoIvaMin",
        "rangoIvaMax",
        "moneda",
      )) ?? HttpResponse.json(parametrosSistemaFixture),
  ),

  // ———— Proyectos ————
  http.get(`${API}/proyectos`, ({ request }) => {
    const url = new URL(request.url);
    const q = url.searchParams.get("q")?.toLowerCase() ?? "";
    const estado = url.searchParams.get("estado") ?? "";
    const filtrados = proyectosFixture.filter(
      (p) =>
        (!q || p.nombreProyecto.toLowerCase().includes(q) || p.codigo.toLowerCase().includes(q)) &&
        (!estado || p.estado === estado),
    );
    return HttpResponse.json(pagina<ProyectoResponse>(filtrados));
  }),
  http.get(`${API}/proyectos/:id`, ({ params }) => {
    const p = proyectosFixture.find((x) => x.id === params.id);
    if (!p) return HttpResponse.json(null, { status: 404 });
    return HttpResponse.json({ ...proyectoDetalleFixture, ...p });
  }),
  http.post(
    `${API}/proyectos`,
    async ({ request }) =>
      (await soloCampos(request, ...CAMPOS_PROYECTO)) ??
      HttpResponse.json(proyectoDetalleFixture, { status: 201 }),
  ),
  http.put(
    `${API}/proyectos/:id`,
    async ({ request }) =>
      (await soloCampos(request, ...CAMPOS_PROYECTO)) ?? HttpResponse.json(proyectoDetalleFixture),
  ),
  http.put(`${API}/proyectos/:id/disponible-para-copiar`, async ({ request, params }) => {
    const cuerpo: unknown = await request.json().catch(() => null);
    if (
      !esRegistro(cuerpo) ||
      !camposExactos(cuerpo, ["disponible"]) ||
      typeof cuerpo.disponible !== "boolean"
    )
      return problema(400, "validacion", "disponible es obligatorio");
    const proyecto = proyectosFixture.find((p) => p.id === params.id);
    if (!proyecto) return problema(404, "no-encontrado", "Proyecto no encontrado");
    return HttpResponse.json({ ...proyecto, disponibleParaCopiar: cuerpo.disponible });
  }),
  http.delete(`${API}/proyectos/:id`, () => new HttpResponse(null, { status: 204 })),

  // ———— Copias de un ejemplo y de un proyecto propio ————
  http.get(`${API}/proyectos-ejemplo`, () => HttpResponse.json(proyectosEjemploFixture)),
  http.post<{ id: string }, never, CopiaProyectoResponse | Problem>(
    `${API}/proyectos-ejemplo/:id/copias`,
    ({ request, params }) =>
      responderCopia(
        request,
        proyectosEjemploFixture.find((e) => e.id === params.id),
        "Proyecto de ejemplo no encontrado",
      ),
  ),
  http.post<{ id: string }, never, CopiaProyectoResponse | Problem>(
    `${API}/proyectos/:id/copias`,
    ({ request, params }) =>
      responderCopia(
        request,
        proyectosFixture.find((p) => p.id === params.id),
        "Proyecto no encontrado",
      ),
  ),

  // ———— Plantillas de proyecto (plan 049) ————
  // La lista va sin `snapshotEstructura`; solo lo trae el detalle.
  http.get(`${API}/plantillas-proyecto`, () =>
    HttpResponse.json(plantillasProyecto.map((p) => ({ ...p, snapshotEstructura: undefined }))),
  ),
  http.get(`${API}/plantillas-proyecto/:id`, ({ params }) => {
    const plantilla = plantillasProyecto.find((p) => p.id === params.id);
    return plantilla
      ? HttpResponse.json(plantilla)
      : problema(404, "no-encontrado", "Plantilla no encontrada");
  }),
  // El snapshot lo construye el backend: `proyectoId` va en la ruta y el cuerpo
  // solo lleva `nombre` y `descripcion?` (PlantillaProyectoGuardarResource).
  http.post(
    `${API}/proyectos/:proyectoId/guardar-plantilla`,
    async ({ request }) =>
      (await soloCampos(request, "nombre", "descripcion")) ??
      HttpResponse.json(
        {
          id: "018f8a60-0000-7000-8000-000000000002",
          nombre: "Nueva plantilla",
          tipo: "PERSONAL",
          snapshotEstructura: { capitulos: [] },
          fechaCreacion: "2026-01-02T00:00:00Z",
        } satisfies PlantillaProyectoResponse,
        { status: 201 },
      ),
  ),
  http.delete(`${API}/plantillas-proyecto/:id`, () => new HttpResponse(null, { status: 204 })),
  // 201 sin advertencias / 200 con ellas, y siempre el envoltorio
  // `ProyectoDesdePlantillaResponse{proyecto, advertencias?}`, no el proyecto a secas.
  http.post(
    `${API}/proyectos/desde-plantilla/:id`,
    async ({ request }) =>
      (await soloCampos(request, "nombre")) ??
      HttpResponse.json(
        {
          proyecto: {
            ...proyectoDetalleFixture,
            id: PROYECTO_DESDE_PLANTILLA,
            nombreProyecto: "Nuevo desde plantilla",
          },
        } satisfies ProyectoDesdePlantillaResponse,
        { status: 201 },
      ),
  ),

  http.get(`${API}/proyectos/:id/firmantes`, () => HttpResponse.json(firmantesFixture)),
  http.post(
    `${API}/proyectos/:id/firmantes`,
    async ({ request }) =>
      (await soloCampos(request, ...CAMPOS_FIRMANTE)) ??
      HttpResponse.json(firmantesFixture[0], { status: 201 }),
  ),
  http.put(
    `${API}/proyectos/:id/firmantes/:fid`,
    async ({ request }) =>
      (await soloCampos(request, ...CAMPOS_FIRMANTE)) ?? HttpResponse.json(firmantesFixture[0]),
  ),
  http.delete(`${API}/proyectos/:id/firmantes/:fid`, () => new HttpResponse(null, { status: 204 })),

  http.get(`${API}/proyectos/:id/ci`, () => HttpResponse.json(parametrosCiFixture)),
  http.put(`${API}/proyectos/:id/ci`, async ({ request, params }) => {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (
      !body ||
      !camposExactos(body, [
        "porcentajeIndirecto",
        "ciIndividualHabilitado",
        "politicaOverrides",
      ]) ||
      !(
        body.porcentajeIndirecto === null ||
        (typeof body.porcentajeIndirecto === "number" &&
          Number.isFinite(body.porcentajeIndirecto) &&
          body.porcentajeIndirecto >= 0 &&
          body.porcentajeIndirecto <= 1)
      ) ||
      typeof body.ciIndividualHabilitado !== "boolean" ||
      (body.politicaOverrides !== undefined &&
        body.politicaOverrides !== "PRESERVAR" &&
        body.politicaOverrides !== "RESTABLECER")
    ) {
      return problema(400, "validacion", "El cuerpo no cumple ParametrosProyectoCiRequest");
    }
    if (parametrosCiFixture.cantidadOverrides > 0 && body.politicaOverrides === undefined) {
      return problema(400, "validacion", "politicaOverrides es obligatoria si hay overrides");
    }
    return HttpResponse.json({
      proyectoId: String(params.id),
      porcentajeIndirecto: body.porcentajeIndirecto,
      ciIndividualHabilitado: body.ciIndividualHabilitado,
      cantidadOverrides:
        body.ciIndividualHabilitado === false || body.politicaOverrides === "RESTABLECER"
          ? 0
          : parametrosCiFixture.cantidadOverrides,
    });
  }),
  http.get(`${API}/proyectos/:id/parametros`, () => HttpResponse.json(parametrosFixture)),
  http.put(
    `${API}/proyectos/:id/parametros`,
    async ({ request }) =>
      (await reglaRedondeoIncompleta(request)) ??
      (await soloCampos(
        request,
        "porcentajeHerramientaMenor",
        "porcentajeIndirecto",
        "iva",
        "moneda",
        "mostrarSeccionesVacias",
        "sufijosSeccionActivos",
        "mostrarSubtotalesSeccion",
        "mostrarSubtotalesPie",
        "mostrarNombreProyectoHeader",
        "enumerarApus",
        "mensajeFooter",
        "modoCodigoRubro",
        "reglaRedondeo",
      )) ??
      HttpResponse.json(parametrosFixture),
  ),

  http.get(`${API}/proyectos/:id/presupuestos`, () => HttpResponse.json(versionesStub)),

  // ———— Auth ————
  http.post(
    `${API}/auth/login`,
    async ({ request }) =>
      (await soloCampos(request, "email", "password", "recordarSesion")) ??
      HttpResponse.json(tokenFixture),
  ),
  http.post(
    `${API}/auth/refresh`,
    async ({ request }) =>
      (await soloCampos(request, "refreshToken")) ?? HttpResponse.json(tokenFixture),
  ),
  http.post(
    `${API}/auth/registro`,
    async ({ request }) =>
      (await soloCampos(
        request,
        "nombre",
        "email",
        "password",
        "passwordConfirmacion",
        "aceptaPolitica",
      )) ??
      // El backend real devuelve 201 con el usuario creado
      // (`{id,nombre,email,rol,emailVerificado}`), no un cuerpo vacío, y
      // `usuarioSchema` lo valida. Devolver `null` hacía fallar el registro
      // entero en cuanto el plan 076 metió validación en el seam.
      HttpResponse.json({ ...usuarioFixture, emailVerificado: false }, { status: 201 }),
  ),
  http.post(`${API}/auth/verificar-email`, async ({ request }) => {
    const { token } = (await request.clone().json()) as { token?: string };
    if (token === TOKEN_CORREO_OCUPADO) {
      return problema(
        409,
        "email-ya-registrado",
        "El correo ya está en uso por otra cuenta; su correo actual no cambia",
      );
    }
    return (await soloCampos(request, "token")) ?? new HttpResponse(null, { status: 204 });
  }),
  http.post(
    `${API}/auth/reenviar-verificacion`,
    async ({ request }) =>
      (await soloCampos(request, "email")) ?? HttpResponse.json(null, { status: 202 }),
  ),
  http.post(
    `${API}/auth/recuperar`,
    async ({ request }) =>
      (await soloCampos(request, "email")) ?? HttpResponse.json(null, { status: 202 }),
  ),
  http.post(
    `${API}/auth/restablecer`,
    async ({ request }) =>
      (await soloCampos(request, "token", "password", "passwordConfirmacion")) ??
      new HttpResponse(null, { status: 204 }),
  ),
  http.post(
    `${API}/auth/aceptar-invitacion`,
    async ({ request }) =>
      (await soloCampos(request, "token", "password", "passwordConfirmacion", "aceptaPolitica")) ??
      new HttpResponse(null, { status: 204 }),
  ),
  // Público: la credencial es el propio refresh token, así que no exige Bearer.
  http.post(
    `${API}/auth/logout`,
    async ({ request }) =>
      (await soloCampos(request, "refreshToken")) ?? new HttpResponse(null, { status: 204 }),
  ),
  http.get(`${API}/perfil`, () => HttpResponse.json(perfilFixture)),
  http.put(
    `${API}/perfil`,
    // El nombre cambia ya; el correo, sólo cuando se confirme el nuevo.
    async ({ request }) =>
      (await soloCampos(request.clone(), "nombre", "email")) ??
      HttpResponse.json({
        ...perfilFixture,
        nombre: ((await request.json()) as { nombre: string }).nombre,
      }),
  ),
  http.put(
    `${API}/perfil/password`,
    async ({ request }) =>
      (await soloCampos(request, "passwordActual", "passwordNueva", "passwordConfirmacion")) ??
      new HttpResponse(null, { status: 204 }),
  ),

  // ———— Insumos (Plan 008) ————
  http.get(`${API}/proyectos/:id/insumos`, () => HttpResponse.json(pagina(insumosFixture))),
  http.post(
    `${API}/proyectos/:id/insumos`,
    async ({ request }) =>
      (await soloCampos(request, "codigo", "tipo", "descripcion", "unidad", "precioUnitario")) ??
      HttpResponse.json(insumosFixture[0], { status: 201 }),
  ),
  http.put(
    `${API}/proyectos/:id/insumos/:iid`,
    async ({ request }) =>
      (await soloCampos(request, "descripcion", "unidad", "precioUnitario")) ??
      HttpResponse.json(insumosFixture[0]),
  ),
  http.delete(`${API}/proyectos/:id/insumos/:iid`, ({ params }) => {
    if (params.iid === INSUMO_EN_USO) {
      // `InsumoCrudService.eliminar`: 409 con el conteo dentro del mensaje.
      return problema(
        409,
        "insumo-en-uso",
        "No se puede eliminar el insumo: está referenciado en 2 parte(s) de APU",
      );
    }
    return new HttpResponse(null, { status: 204 });
  }),
  // La ruta del backend es `/usos` en plural; el frontend pedía `/uso`.
  http.get(`${API}/proyectos/:id/insumos/:iid/usos`, () => HttpResponse.json(insumoUsoFixture)),
  http.post(`${API}/proyectos/:id/insumos/importar`, () =>
    HttpResponse.json(importResultadoFixture),
  ),
  http.post(
    `${API}/proyectos/:id/insumos/copiar`,
    async ({ request }) =>
      (await soloCampos(request, "fuenteTipo", "baseId", "proyectoId")) ??
      HttpResponse.json(copiaBaseResultadoFixture),
  ),
  // Como `InsumoCatalogoService`: `soloCentrales` deja la base central,
  // `soloLocales` la del proyecto, y los dos a la vez son un 400.
  http.get(`${API}/proyectos/:id/insumos/selector`, ({ request }) => {
    const params = new URL(request.url).searchParams;
    const soloCentrales = params.get("soloCentrales") === "true";
    const soloLocales = params.get("soloLocales") === "true";
    if (soloCentrales && soloLocales) {
      return problema(400, "validacion", "soloCentrales y soloLocales no pueden usarse a la vez");
    }
    const filtrados = insumosBusquedaFixture.filter((i) =>
      soloCentrales ? i.fuente === "CENTRAL" : soloLocales ? i.fuente === "PROYECTO" : true,
    );
    return HttpResponse.json(pagina(filtrados));
  }),
  http.get(`${API}/bases-centrales`, () => HttpResponse.json(basesCentralesFixture)),
  // Plan 044 del backend: lectura de una base central para cualquier usuario.
  http.get(`${API}/bases-centrales/:id/insumos`, () => HttpResponse.json(pagina(insumosFixture))),

  // ———— Bases personales (plan 044 del backend) ————
  // `BasesPersonalesResource`: la base y, desde el plan 044, sus insumos con el
  // mismo CRUD que la base del proyecto. `/importar`, como el proyecto.
  http.get(`${API}/bases-personales`, () => HttpResponse.json(basesPersonalesFixture)),
  http.post(
    `${API}/bases-personales`,
    async ({ request }) =>
      (await soloCampos(request, "nombre")) ??
      HttpResponse.json(basesPersonalesFixture[0], { status: 201 }),
  ),
  http.delete(`${API}/bases-personales/:id`, () => new HttpResponse(null, { status: 204 })),
  http.get(`${API}/bases-personales/:id/insumos`, () => HttpResponse.json(pagina(insumosFixture))),
  http.post(
    `${API}/bases-personales/:id/insumos`,
    async ({ request }) =>
      (await soloCampos(request, "codigo", "tipo", "descripcion", "unidad", "precioUnitario")) ??
      HttpResponse.json(insumosFixture[0], { status: 201 }),
  ),
  http.put(
    `${API}/bases-personales/:id/insumos/:iid`,
    async ({ request }) =>
      (await soloCampos(request, "descripcion", "unidad", "precioUnitario")) ??
      HttpResponse.json(insumosFixture[0]),
  ),
  http.delete(
    `${API}/bases-personales/:id/insumos/:iid`,
    () => new HttpResponse(null, { status: 204 }),
  ),
  http.post(`${API}/bases-personales/:id/insumos/importar`, () =>
    HttpResponse.json(importResultadoFixture),
  ),

  // ———— APU editor (Plan 009) ————
  http.post(
    `${API}/presupuestos/:id/apus`,
    async ({ request }) =>
      (await soloCampos(request, "codigo", "descripcion", "unidad", "plantillaId")) ??
      HttpResponse.json(apuDetalleFixture, { status: 201 }),
  ),
  http.get(`${API}/apus/:id`, () => HttpResponse.json(apuConHmFixture)),
  // ApuPatchRequest del backend es (codigo, descripcion, unidad) y nada más.
  http.patch(
    `${API}/apus/:id`,
    async ({ request }) =>
      (await soloCampos(request, "codigo", "descripcion", "unidad")) ??
      HttpResponse.json(apuConHmFixture),
  ),
  // El %CI tiene endpoint propio y recibe un BigDecimal crudo, no un objeto.
  // El body es el decimal desnudo. Mandar `{ porcentajeIndirecto: … }` era el
  // bug del plan 054: Jackson lo rechaza, no lo desenvuelve.
  http.patch(`${API}/apus/:id/porcentaje-indirecto`, async ({ request }) => {
    const cuerpo = await request.json().catch(() => null);
    if (cuerpo !== null && typeof cuerpo === "object") {
      return problema(400, "cuerpo-invalido", "Se espera un decimal, no un objeto");
    }
    return HttpResponse.json(apuConHmFixture);
  }),
  http.patch(`${API}/apus/:id/porcentaje-herramienta-menor`, async ({ request }) => {
    const cuerpo = await request.json().catch(() => null);
    if (cuerpo !== null && typeof cuerpo === "object") {
      return problema(400, "cuerpo-invalido", "Se espera un decimal, no un objeto");
    }
    return HttpResponse.json(apuConHmFixture);
  }),
  // La ET tiene su propio GET; no viaja dentro de ApuResponse.
  http.get(`${API}/apus/:id/especificacion-tecnica`, ({ params }) =>
    HttpResponse.json({ apuId: params.id, contenido: null }),
  ),
  http.put(
    `${API}/apus/:id/especificacion-tecnica`,
    async ({ request }) =>
      (await soloCampos(request, "texto")) ?? HttpResponse.json(apuDetalleFixture),
  ),
  http.delete(`${API}/apus/:id`, ({ params }) => {
    if (params.id === APU_REFERENCIADO) {
      return problema(409, "apu-referenciado", "El APU está referenciado por otros elementos");
    }
    return new HttpResponse(null, { status: 204 });
  }),
  http.post(
    `${API}/apus/:id/duplicar`,
    async ({ request }) =>
      (await soloCampos(request, "copiarET")) ??
      HttpResponse.json(apuDetalleFixture, { status: 201 }),
  ),
  // ApuDetalleCrearRequest: seccionTipo, insumoId y cantidad son @NotNull. Sin
  // ellos el backend devuelve 400, que es lo que pasaba al añadir una línea.
  http.post(`${API}/apus/:id/detalles`, async ({ request }) => {
    const cuerpo = (await request
      .clone()
      .json()
      .catch(() => ({}))) as Record<string, unknown>;
    const faltan = ["seccionTipo", "insumoId", "cantidad"].filter((c) => cuerpo[c] == null);
    return (
      (await soloCampos(
        request,
        "seccionTipo",
        "insumoId",
        "cantidad",
        "rendimiento",
        "usarPrecio",
      )) ??
      (faltan.length
        ? problema(400, "campo-requerido", `Campos obligatorios: ${faltan.join(", ")}`)
        : HttpResponse.json(apuConHmFixture, { status: 201 }))
    );
  }),
  http.patch(`${API}/apus/:id/detalles/:did`, async ({ params, request }) => {
    const sobra = await soloCampos(request, "cantidad", "rendimiento", "precioOverride", "orden");
    if (sobra) return sobra;
    if (params.did === DETALLE_HM) {
      return problema(
        409,
        "fila-protegida",
        "La fila de Herramienta Menor se calcula automáticamente",
      );
    }
    return HttpResponse.json(apuConHmFixture);
  }),
  http.delete(`${API}/apus/:id/detalles/:did`, ({ params }) => {
    if (params.did === DETALLE_HM) {
      return problema(
        409,
        "fila-protegida",
        "La fila de Herramienta Menor se calcula automáticamente",
      );
    }
    return HttpResponse.json(apuConHmFixture);
  }),
  // ———— APU cálculo (Plan 010) ————
  http.get(`${API}/apus/:id/calculo`, () => HttpResponse.json(apuCalculoFixture)),
  http.post(
    `${API}/apus/:id/guardar-plantilla`,
    async ({ request }) =>
      (await soloCampos(request, "nombre", "descripcionRubro")) ??
      HttpResponse.json(
        {
          id: "018f8a1e-0000-7000-8000-000000000099",
          nombre: "Mi plantilla",
          tipo: "PERSONAL",
          createdAt: "2026-07-23T00:00:00Z",
          updatedAt: "2026-07-23T00:00:00Z",
        },
        { status: 201 },
      ),
  ),
  // ———— Plantillas ————
  http.get(`${API}/plantillas-apu/busqueda`, ({ request }) => {
    const params = new URL(request.url).searchParams;
    const permitidos = ["q", "tipo", "page", "size"];
    const sobran = [...params.keys()].filter((campo) => !permitidos.includes(campo));
    const tipos = params.getAll("tipo");
    const page = Number(params.get("page"));
    const size = Number(params.get("size"));
    if (
      sobran.length > 0 ||
      tipos.length === 0 ||
      tipos.some((tipo) => tipo !== "SISTEMA" && tipo !== "PERSONAL") ||
      !Number.isInteger(page) ||
      page < 0 ||
      !Number.isInteger(size) ||
      size < 1 ||
      size > 200
    ) {
      return problema(400, "validacion", "Parámetros de búsqueda inválidos");
    }
    const items = [
      {
        id: plantillaDetalleFixture.id,
        nombre: plantillaDetalleFixture.nombre,
        descripcionRubro: plantillaDetalleFixture.descripcionRubro,
        unidad: plantillaDetalleFixture.unidad,
        tipo: plantillaDetalleFixture.tipo,
        createdAt: "2026-07-01T00:00:00Z",
        updatedAt: "2026-07-01T00:00:00Z",
      },
      {
        id: "018f8a1e-0000-7000-8000-000000000002",
        nombre: "Replanteo personal",
        descripcionRubro: "Plantilla personal de replanteo",
        unidad: "m2",
        tipo: "PERSONAL" as const,
        createdAt: "2026-07-20T00:00:00Z",
        updatedAt: "2026-07-20T00:00:00Z",
      },
    ].filter((plantilla) => tipos.includes(plantilla.tipo));
    return HttpResponse.json({
      items: items.slice(page * size, (page + 1) * size),
      total: items.length,
      page,
      size,
      totalPaginas: items.length === 0 ? 0 : Math.ceil(items.length / size),
    });
  }),
  http.get(`${API}/plantillas-apu`, ({ request }) => {
    const url = new URL(request.url);
    const tipo = url.searchParams.get("tipo");
    if (tipo === "PERSONAL") {
      return HttpResponse.json([
        {
          id: "018f8a1e-0000-7000-8000-000000000002",
          nombre: "Mi plantilla",
          descripcionRubro: "Plantilla personal",
          tipo: "PERSONAL",
          createdAt: "2026-07-20T00:00:00Z",
          updatedAt: "2026-07-20T00:00:00Z",
        },
      ]);
    }
    return HttpResponse.json([
      {
        id: plantillaDetalleFixture.id,
        nombre: plantillaDetalleFixture.nombre,
        descripcionRubro: plantillaDetalleFixture.descripcionRubro,
        unidad: plantillaDetalleFixture.unidad,
        tipo: plantillaDetalleFixture.tipo,
        createdAt: "2026-07-01T00:00:00Z",
        updatedAt: "2026-07-01T00:00:00Z",
      },
    ]);
  }),
  http.get(`${API}/plantillas-apu/:id`, ({ params }) =>
    HttpResponse.json({
      ...plantillaDetalleFixture,
      ...(params.id === "018f8a1e-0000-7000-8000-000000000002"
        ? {
            id: "018f8a1e-0000-7000-8000-000000000002",
            nombre: "Replanteo personal",
            descripcionRubro: "Plantilla personal de replanteo",
            tipo: "PERSONAL" as const,
            unidad: "m2",
          }
        : {}),
      snapshotSecciones: {
        versionLegacy: 1,
        secciones: [
          {
            tipo: "MATERIAL",
            subtotalLegacy: "99.000000",
            lineas: [
              {
                insumoCodigo: "MAT-001",
                cantidad: "1.000000",
                precioOverride: "99.000000",
              },
            ],
          },
        ],
      },
    }),
  ),
  http.put(
    `${API}/plantillas-apu/:id`,
    async ({ request }) =>
      (await soloCampos(request, "nombre", "descripcionRubro")) ??
      HttpResponse.json({
        id: "018f8a1e-0000-7000-8000-000000000002",
        nombre: "Renombrada",
        tipo: "PERSONAL",
        createdAt: "2026-07-20T00:00:00Z",
        updatedAt: "2026-07-20T00:00:00Z",
      }),
  ),
  http.delete(`${API}/plantillas-apu/:id`, () => new HttpResponse(null, { status: 204 })),

  // ———— Presupuesto (Plan 011) ————
  http.post(
    `${API}/proyectos/:id/presupuestos`,
    async ({ request }) =>
      (await soloCampos(request, "origenId", "notas")) ??
      HttpResponse.json(
        {
          presupuestoId: PRESUPUESTO_V3,
          version: 3,
          esVigente: false,
          origenId: PRESUPUESTO_V2,
          notas: "Nueva versión",
          totalGeneral: asDecimal("18500.000000"),
          fechaCreacion: "2026-07-23T00:00:00Z",
        },
        { status: 201 },
      ),
  ),
  http.post(`${API}/presupuestos/:id/vigente`, () =>
    HttpResponse.json({
      presupuestoId: PRESUPUESTO_V2,
      version: 2,
      esVigente: true,
      origenId: PRESUPUESTO_V1,
      notas: "Corrección APU hormigón",
      totalGeneral: asDecimal("18500.000000"),
      fechaCreacion: "2026-07-01T00:00:00Z",
    }),
  ),
  http.delete(`${API}/presupuestos/:id`, ({ params }) => {
    if (params.id === PRESUPUESTO_V2) {
      return problema(409, "version-vigente-protegida", "No se puede eliminar la versión vigente");
    }
    return new HttpResponse(null, { status: 204 });
  }),
  http.get(`${API}/presupuestos/:id/apus`, ({ params, request }) => {
    if (params.id !== PRESUPUESTO_V1 && params.id !== PRESUPUESTO_V2) {
      return HttpResponse.json({ title: "No encontrado" }, { status: 404 });
    }
    const q = new URL(request.url).searchParams.get("q")?.toLowerCase();
    const lista = q
      ? apuResumenFixture.filter(
          (a) => a.codigo.toLowerCase().includes(q) || a.descripcion.toLowerCase().includes(q),
        )
      : apuResumenFixture;
    // Este handler devolvía un array pelado al buscar y `{contenido, total,
    // pagina, tamano}` sin buscar: dos formas, y ninguna era `Page<T>`. La
    // primera reproducía tal cual el bug del plan 021 (`data.contenido` es
    // undefined) y ningún test podía verlo. La validación Zod del 028 lo cazó.
    return HttpResponse.json(pagina(lista));
  }),
  http.get(`${API}/presupuestos/:id`, () => HttpResponse.json(presupuestoFixture)),
  http.get(`${API}/presupuestos/:id/resumen`, () => HttpResponse.json(resumenComponentesFixture)),
  http.get(`${API}/presupuestos/:id/comparar`, () => HttpResponse.json(comparacionFixture)),
  http.get(`${API}/presupuestos/:id/validacion`, () => HttpResponse.json(validacionFixture)),
  http.post(
    `${API}/presupuestos/:id/capitulos`,
    async ({ request }) =>
      (await soloCampos(request, "descripcion", "parentId", "orden")) ??
      HttpResponse.json(presupuestoFixture, { status: 201 }),
  ),
  http.put(
    `${API}/presupuestos/:id/capitulos/:cid`,
    async ({ request }) =>
      (await soloCampos(request, "descripcion")) ?? HttpResponse.json(presupuestoFixture),
  ),
  http.patch(
    `${API}/presupuestos/:id/capitulos/:cid/mover`,
    async ({ request }) =>
      (await soloCampos(request, "parentId", "orden")) ?? HttpResponse.json(presupuestoFixture),
  ),
  http.delete(`${API}/presupuestos/:id/capitulos/:cid`, () =>
    HttpResponse.json(presupuestoFixture),
  ),
  http.post(
    `${API}/presupuestos/:id/capitulos/:cid/rubros`,
    async ({ request }) =>
      (await soloCampos(request, "apuId", "cantidad")) ??
      HttpResponse.json(presupuestoFixture, { status: 201 }),
  ),
  http.patch(
    `${API}/presupuestos/:id/capitulos/:cid/rubros/:rid`,
    async ({ request }) =>
      (await soloCampos(request, "cantidad")) ?? HttpResponse.json(presupuestoFixture),
  ),
  http.delete(`${API}/presupuestos/:id/capitulos/:cid/rubros/:rid`, () =>
    HttpResponse.json(presupuestoFixture),
  ),
  http.post(`${API}/presupuestos/:id/rubros/desde-plantillas`, async ({ request }) => {
    const cuerpo: unknown = await request.json().catch(() => null);
    if (
      !esRegistro(cuerpo) ||
      !camposExactos(cuerpo, ["capituloId", "plantillaIds"]) ||
      !Array.isArray(cuerpo.plantillaIds) ||
      cuerpo.plantillaIds.length < 1 ||
      cuerpo.plantillaIds.length > 20 ||
      cuerpo.plantillaIds.some((id) => !esUuidV7(id)) ||
      new Set(cuerpo.plantillaIds).size !== cuerpo.plantillaIds.length ||
      ("capituloId" in cuerpo && !esUuidV7(cuerpo.capituloId))
    ) {
      return problema(400, "validacion", "Body de lote inválido");
    }
    if (cuerpo.plantillaIds.includes(PLANTILLA_LOTE_ERROR)) {
      return problema(404, "no-encontrado", "Plantilla no encontrada", {
        detalles: { indice: 0, plantillaId: PLANTILLA_LOTE_ERROR },
      });
    }
    return HttpResponse.json(
      {
        presupuesto: presupuestoFixture,
        resultados: cuerpo.plantillaIds.map((plantillaId, indice) => ({
          plantillaId,
          plantillaNombre: `Plantilla ${indice + 1}`,
          apuId: `018f8a40-0000-7000-8000-00000000000${indice + 1}`,
          codigo: `APU-${indice + 1}`,
          advertencias: [],
        })),
      },
      { status: 201 },
    );
  }),
  http.post(`${API}/presupuestos/:id/apus/completo`, async ({ request }) => {
    const cuerpo: unknown = await request.json().catch(() => null);
    if (
      !esRegistro(cuerpo) ||
      !camposExactos(cuerpo, [
        "codigo",
        "descripcion",
        "unidad",
        "porcentajeIndirecto",
        "capituloId",
        "detalles",
      ]) ||
      ("codigo" in cuerpo && (typeof cuerpo.codigo !== "string" || cuerpo.codigo.length > 20)) ||
      typeof cuerpo.descripcion !== "string" ||
      cuerpo.descripcion.trim().length === 0 ||
      cuerpo.descripcion.length > 255 ||
      typeof cuerpo.unidad !== "string" ||
      cuerpo.unidad.trim().length === 0 ||
      cuerpo.unidad.length > 10 ||
      ("porcentajeIndirecto" in cuerpo &&
        (typeof cuerpo.porcentajeIndirecto !== "number" ||
          cuerpo.porcentajeIndirecto < 0 ||
          cuerpo.porcentajeIndirecto > 1)) ||
      ("capituloId" in cuerpo && !esUuidV7(cuerpo.capituloId)) ||
      !Array.isArray(cuerpo.detalles) ||
      cuerpo.detalles.length < 1 ||
      cuerpo.detalles.length > 200 ||
      cuerpo.detalles.some(
        (detalle) =>
          !esRegistro(detalle) ||
          !camposExactos(detalle, [
            "seccionTipo",
            "insumoId",
            "cantidad",
            "rendimiento",
            "usarPrecio",
          ]) ||
          !["EQUIPO", "MANO_OBRA", "MATERIAL", "TRANSPORTE"].includes(
            String(detalle.seccionTipo),
          ) ||
          !esUuidV7(detalle.insumoId) ||
          !esDecimalPositivo(detalle.cantidad) ||
          ("rendimiento" in detalle && !esDecimalPositivo(detalle.rendimiento)),
      )
    ) {
      return problema(400, "validacion", "Body de APU manual inválido");
    }
    return HttpResponse.json(
      { apu: apuDetalleFixture, presupuesto: presupuestoFixture },
      { status: 201 },
    );
  }),

  // ———— Display config ————
  http.get(`${API}/config/perfiles-redondeo`, () => HttpResponse.json(perfilesRedondeoFixture)),
  http.get(`${API}/config/display`, () =>
    HttpResponse.json({ precisionDinero: 2, precisionPorcentaje: 4 }),
  ),

  // ———— Cronograma (plan 055, contrato de `origin/main` c337950) ————

  http.get(`${API}/cronogramas/:id/vistas`, ({ params }) =>
    params.id === cronogramaVistasFixture.cronogramaId
      ? HttpResponse.json(cronogramaVistasFixture)
      : errorCronograma(404, "no-encontrado", "No existe"),
  ),
  http.get(`${API}/presupuestos/:id/cronograma`, ({ params }) =>
    params.id === cronogramaFixture.presupuestoId
      ? HttpResponse.json(cronogramaFixture)
      : errorCronograma(404, "no-encontrado", "El presupuesto no tiene cronograma"),
  ),
  http.post(`${API}/presupuestos/:id/cronograma`, async ({ request }) => {
    const cuerpo = await leerCuerpo(request);
    const sobra = await soloCampos(request, "unidadTiempo", "numeroPeriodos");
    return sobra ?? validarConfiguracion(cuerpo) ?? reconfigurado(cuerpo, 201);
  }),
  http.put(`${API}/cronogramas/:id/configuracion`, async ({ request }) => {
    const cuerpo = await leerCuerpo(request);
    const sobra = await soloCampos(request, "unidadTiempo", "numeroPeriodos", "confirmarPerdida");
    if (sobra) return sobra;
    const invalido = validarConfiguracion(cuerpo);
    if (invalido) return invalido;
    // Reducir períodos o cambiar la unidad borra avances: el backend exige
    // confirmación explícita y devuelve la lista de lo que se va a perder.
    const pierde =
      Number(cuerpo.numeroPeriodos) < cronogramaFixture.numeroPeriodos ||
      cuerpo.unidadTiempo !== cronogramaFixture.unidadTiempo;
    if (pierde && cuerpo.confirmarPerdida !== true) {
      return errorCronograma(
        409,
        "configuracion-cronograma-requiere-confirmacion",
        "La reconfiguración requiere confirmación explícita antes de perder datos o cambiar la unidad de tiempo",
        { perdidas: perdidasFixture },
      );
    }
    return reconfigurado(cuerpo, 200);
  }),
  http.patch(`${API}/cronogramas/:id/actividades/:actId`, async ({ request, params }) => {
    const cuerpo = await leerCuerpo(request);
    const campos = CAMPOS_OPERACION[String(cuerpo.operacion)];
    if (!campos) {
      return errorCronograma(
        400,
        "validacion",
        `operacion debe ser una de: ${Object.keys(CAMPOS_OPERACION).join(", ")}`,
      );
    }
    const sobra = await soloCampos(request, "operacion", ...campos);
    return sobra ?? validarProgramacion(cuerpo, String(params.actId));
  }),
  http.post(`${API}/cronogramas/:id/revisado`, () =>
    HttpResponse.json({
      ...cronogramaFixture,
      totalGeneralRevisado: cronogramaFixture.totalGeneral,
      fechaRevision: "2026-09-06T12:00:00Z",
    }),
  ),

  // ———— Exportación del cronograma (plan 031 del backend, @ 5673615) ————
  // `formato` es OBLIGATORIO y solo admite `xlsx|pdf|mspdi`: el backend
  // responde 400 `validacion` a cualquier otra cosa, así que estos handlers lo
  // rechazan también. Un mock permisivo es un test que no prueba nada.
  http.get(`${API}/documentos/cronograma/:id/preflight`, ({ request, params }) => {
    const formato = leerFormatoCronograma(request);
    if (formato === null) return problema(400, "validacion", FORMATO_NO_SOPORTADO);
    if (params.id === PRESUPUESTO_AJENO)
      return problema(404, "no-encontrado", "Presupuesto no encontrado");
    const base =
      params.id === PRESUPUESTO_BLOQUEADO ? preflightBloqueadoFixture : preflightExportableFixture;
    // El backend devuelve el formato PEDIDO (`formato.token()`), no uno fijo.
    return HttpResponse.json({ ...base, formato });
  }),

  http.post(`${API}/documentos/cronograma/:id/exportaciones`, async ({ request, params }) => {
    const body = await leerCuerpo(request);
    const formato = body.formato;
    if (
      typeof formato !== "string" ||
      !Object.hasOwn(ARCHIVO_CRONOGRAMA, formato) ||
      !camposExactos(body, ["formato", ...(formato === "pdf" ? ["papel"] : [])]) ||
      (body.papel !== undefined && body.papel !== "a3" && body.papel !== "a4") ||
      !esUuidV7(request.headers.get("Idempotency-Key")) ||
      !esUuidV7(params.id)
    )
      return problema(400, "validacion", FORMATO_NO_SOPORTADO);
    if (
      ![PRESUPUESTO_V1, PRESUPUESTO_V2, PRESUPUESTO_V3, PRESUPUESTO_BLOQUEADO].includes(
        String(params.id),
      )
    )
      return problema(404, "no-encontrado", "Presupuesto no encontrado");
    if (params.id === PRESUPUESTO_BLOQUEADO)
      return HttpResponse.json(
        {
          presupuestoId: String(params.id),
          formato,
          codigo: "export-bloqueado",
          mensaje: `Exportación bloqueada: ${preflightBloqueadoFixture.bloqueos.length} bloqueo(s)`,
          bloqueos: preflightBloqueadoFixture.bloqueos,
          warnings: preflightBloqueadoFixture.warnings,
        },
        { status: 409 },
      );
    const archivo = ARCHIVO_CRONOGRAMA[formato as FormatoExportCronograma];
    return HttpResponse.json({
      operationId: PRESUPUESTO_V1,
      downloadUrl: `/api/v1/documentos/descargas/${"a".repeat(43)}`,
      expiresAt: "2026-01-01T00:05:00Z",
      objectExpiresAt: "2026-01-02T00:00:00Z",
      filename: `cronograma.${archivo.extension}`,
      mediaType: archivo.mediaType,
      sizeBytes: 8,
      sha256: `${"a".repeat(43)}=`,
      warnings: [],
    });
  }),

  // ———— Admin (Plan 014) ————
  // El mock reproduce la Page del backend. El interceptor es el único lugar que
  // traduce `items/total` a `contenido/totalElementos`.
  http.get(`${API}/admin/bases-centrales`, ({ request }) => {
    const params = new URL(request.url).searchParams;
    const incluirArchivadas = params.get("incluirArchivadas") === "true";
    const page = Number(params.get("page") ?? 0);
    const size = Number(params.get("size") ?? 25);
    const todos = incluirArchivadas
      ? basesCentralesFixtureAdmin
      : basesCentralesFixtureAdmin.filter((b) => !b.archivada);
    const items = todos.slice(page * size, (page + 1) * size);
    return HttpResponse.json({
      items,
      total: todos.length,
      page,
      size,
      totalPaginas: todos.length === 0 ? 0 : Math.ceil(todos.length / size),
    });
  }),

  http.post(
    `${API}/admin/bases-centrales`,
    async ({ request }) =>
      (await soloCampos(request, "nombre")) ??
      HttpResponse.json(basesCentralesFixtureAdmin[0], { status: 201 }),
  ),
  http.put(
    `${API}/admin/bases-centrales/:id`,
    async ({ request }) =>
      (await soloCampos(request, "nombre")) ?? HttpResponse.json(basesCentralesFixtureAdmin[0]),
  ),
  http.delete(`${API}/admin/bases-centrales/:id`, () => new HttpResponse(null, { status: 204 })),
  // Insumos bajo la base central: mismos DTOs que el catálogo de proyecto.
  // Ojo a `/import` (admin) frente a `/importar` (proyecto).
  http.post(
    `${API}/admin/bases-centrales/:id/insumos`,
    async ({ request }) =>
      (await soloCampos(request, "codigo", "tipo", "descripcion", "unidad", "precioUnitario")) ??
      HttpResponse.json(insumosFixture[0], { status: 201 }),
  ),
  http.put(
    `${API}/admin/bases-centrales/:id/insumos/:iid`,
    async ({ request }) =>
      (await soloCampos(request, "descripcion", "unidad", "precioUnitario")) ??
      HttpResponse.json(insumosFixture[0]),
  ),
  http.delete(
    `${API}/admin/bases-centrales/:id/insumos/:iid`,
    () => new HttpResponse(null, { status: 204 }),
  ),
  http.post(`${API}/admin/bases-centrales/:id/insumos/import`, () =>
    HttpResponse.json(importResultadoFixture),
  ),
  http.post(`${API}/admin/bases-centrales/:id/archivar`, ({ params }) =>
    HttpResponse.json({
      ...basesCentralesFixtureAdmin[0],
      id: String(params.id),
      archivada: true,
    }),
  ),

  // ———— Admin: usuarios (Plan 077) ————
  // `UsuarioAdminResource`. El gate `admin-usuarios` sigue cerrado
  // (`MODULOS_SIN_BACKEND`), pero el contrato ya existe y se prueba aquí sin
  // esperar al 081. Sin `*` final: MSW ya ignora el query string al casar el
  // pathname, igual que `/admin/bases-centrales` un poco más arriba.
  http.get(`${API}/admin/usuarios`, ({ request }) => {
    const params = new URL(request.url).searchParams;
    const q = params.get("q")?.toLowerCase();
    const activo = params.get("activo");
    const page = Number(params.get("page") ?? 0);
    const size = Number(params.get("size") ?? 25);
    let items = usuariosAdminFixture;
    if (q) {
      items = items.filter(
        (u) => u.nombre.toLowerCase().includes(q) || u.email.toLowerCase().includes(q),
      );
    }
    if (activo != null) items = items.filter((u) => String(u.activo) === activo);
    return HttpResponse.json({
      items: items.slice(page * size, (page + 1) * size),
      total: items.length,
      page,
      size,
      totalPaginas: items.length === 0 ? 0 : Math.ceil(items.length / size),
    });
  }),
  http.post(
    `${API}/admin/usuarios`,
    async ({ request }) =>
      (await soloCampos(request, "nombre", "email", "rol")) ??
      HttpResponse.json(
        { ...usuariosAdminFixture[1], id: "018f8a40-0000-7000-8000-000000000104" },
        { status: 201 },
      ),
  ),
  http.put(
    `${API}/admin/usuarios/:id`,
    async ({ request, params }) =>
      (await soloCampos(request, "nombre", "rol", "activo")) ??
      ultimoAdministrador(params.id) ??
      HttpResponse.json({
        ...usuariosAdminFixture[1],
        id: String(params.id),
      }),
  ),
  http.post(
    `${API}/admin/usuarios/:id/desactivar`,
    ({ params }) =>
      ultimoAdministrador(params.id) ??
      HttpResponse.json({ ...usuariosAdminFixture[1], id: String(params.id), activo: false }),
  ),
  http.post(`${API}/admin/usuarios/:id/reactivar`, ({ params }) =>
    HttpResponse.json({ ...usuariosAdminFixture[2], id: String(params.id), activo: true }),
  ),
  http.delete(
    `${API}/admin/usuarios/:id`,
    ({ params }) =>
      ultimoAdministrador(params.id) ??
      (params.id === USUARIO_CON_PROYECTOS
        ? problema(
            409,
            "usuario-con-proyectos-impedido",
            "No se puede eliminar: el usuario tiene proyectos propios",
          )
        : new HttpResponse(null, { status: 204 })),
  ),

  // ———— Admin: plantillas APU de sistema (Plan 078) ————
  // `PlantillaApuAdminResource`. El gate `admin-plantillas` sigue cerrado
  // (`MODULOS_SIN_BACKEND`), pero el contrato ya se prueba aquí, igual que
  // usuarios (plan 077). Sin `*` final: MSW ignora el query string al casar
  // el pathname.
  http.get(`${API}/admin/plantillas-apu`, ({ request }) => {
    const params = new URL(request.url).searchParams;
    const q = params.get("q")?.toLowerCase();
    const page = Number(params.get("page") ?? 0);
    const size = Number(params.get("size") ?? 25);
    let items = plantillasAdminFixture;
    if (q) items = items.filter((p) => p.nombre.toLowerCase().includes(q));
    return HttpResponse.json({
      items: items.slice(page * size, (page + 1) * size),
      total: items.length,
      page,
      size,
      totalPaginas: items.length === 0 ? 0 : Math.ceil(items.length / size),
    });
  }),
  http.post(
    `${API}/admin/plantillas-apu`,
    async ({ request }) =>
      (await soloCampos(request, "desdeApuId", "nombre", "descripcionRubro")) ??
      HttpResponse.json(
        { ...plantillasAdminFixture[0], id: "0192f6c4-7c8a-7abc-8000-000000002099" },
        { status: 201 },
      ),
  ),
  http.put(`${API}/admin/plantillas-apu/:id`, async ({ request, params }) => {
    // `soloCampos` ya consume el body con `request.json()`; un `clone()`
    // posterior sobre la misma request revienta con "unusable" (undici). Se
    // lee una sola vez y se reutiliza el objeto ya parseado.
    const cuerpo = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const permitidos = ["nombre", "descripcionRubro"];
    const sobran = Object.keys(cuerpo).filter((k) => !permitidos.includes(k));
    if (sobran.length > 0) {
      return problema(400, "campo-desconocido", `El backend no acepta: ${sobran.join(", ")}`);
    }
    // El backend real preserva lo que no viene en el cuerpo (`JsonNullable`);
    // el mock hace lo mismo en vez de rellenar con el fixture entero, para que
    // un test que asegure la ausencia de una clave no se cuele por aquí.
    return HttpResponse.json({
      ...plantillasAdminFixture[0],
      id: String(params.id),
      ...cuerpo,
    });
  }),
  http.delete(`${API}/admin/plantillas-apu/:id`, () => new HttpResponse(null, { status: 204 })),

  // ———— Admin: plantillas de proyecto de sistema (plan 044 del backend) ————
  http.get(`${API}/admin/plantillas-proyecto`, ({ request }) => {
    const params = new URL(request.url).searchParams;
    const q = params.get("q")?.toLowerCase();
    const page = Number(params.get("page") ?? 0);
    const size = Number(params.get("size") ?? 25);
    let items = plantillasProyectoAdminFixture;
    if (q) items = items.filter((p) => p.nombre.toLowerCase().includes(q));
    return HttpResponse.json({
      items: items.slice(page * size, (page + 1) * size),
      total: items.length,
      page,
      size,
      totalPaginas: items.length === 0 ? 0 : Math.ceil(items.length / size),
    });
  }),
  http.post(
    `${API}/admin/plantillas-proyecto`,
    async ({ request }) =>
      (await soloCampos(request, "desdeProyectoId", "nombre", "descripcion")) ??
      HttpResponse.json(
        { ...plantillasProyectoAdminFixture[0], id: "0192f6c4-7c8a-7abc-8000-000000003099" },
        { status: 201 },
      ),
  ),
  http.put(`${API}/admin/plantillas-proyecto/:id`, async ({ request, params }) => {
    const cuerpo = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const sobran = Object.keys(cuerpo).filter((k) => !["nombre", "descripcion"].includes(k));
    if (sobran.length > 0) {
      return problema(400, "campo-desconocido", `El backend no acepta: ${sobran.join(", ")}`);
    }
    return HttpResponse.json({
      ...plantillasProyectoAdminFixture[0],
      id: String(params.id),
      ...cuerpo,
    });
  }),
  http.delete(
    `${API}/admin/plantillas-proyecto/:id`,
    () => new HttpResponse(null, { status: 204 }),
  ),

  // ———— Admin: valores de referencia (Plan 079) ————
  // `ValorReferenciaAdminResource`. El gate `admin-valores` sigue cerrado
  // (`MODULOS_SIN_BACKEND`, plan 081), pero el contrato ya se prueba aquí,
  // igual que usuarios y plantillas. Sin `q`: el recurso real sólo admite
  // `page`/`size` — no inventar un filtro que no existe.
  http.get(`${API}/admin/valores-referencia`, ({ request }) => {
    const params = new URL(request.url).searchParams;
    const page = Number(params.get("page") ?? 0);
    const size = Number(params.get("size") ?? 25);
    const items = valoresReferenciaFixture;
    return HttpResponse.json({
      items: items.slice(page * size, (page + 1) * size),
      total: items.length,
      page,
      size,
      totalPaginas: items.length === 0 ? 0 : Math.ceil(items.length / size),
    });
  }),
  // El upsert distingue creación de actualización sólo por el status (§9bis):
  // 201 si la clave del path no está entre las sembradas, 200 si ya existe.
  // No hay estado mutable aquí a propósito — cada test elige una clave nueva
  // o una existente según qué status quiere provocar.
  http.put(`${API}/admin/valores-referencia/:clave`, async ({ request, params }) => {
    const cuerpo = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const permitidos = ["valor", "descripcion", "fuente"];
    const sobran = Object.keys(cuerpo).filter((k) => !permitidos.includes(k));
    if (sobran.length > 0) {
      return problema(400, "campo-desconocido", `El backend no acepta: ${sobran.join(", ")}`);
    }
    const faltantes = permitidos.filter((k) => !cuerpo[k]);
    if (faltantes.length > 0) {
      return problema(400, "validacion", `${faltantes[0]}-requerido`);
    }
    const clave = decodeURIComponent(String(params.clave));
    const existe = valoresReferenciaFixture.some((v) => v.clave === clave);
    return HttpResponse.json(
      { clave, ...cuerpo, actualizado: "2026-09-10T08:10:27.733539777Z" },
      { status: existe ? 200 : 201 },
    );
  }),
  http.delete(`${API}/admin/valores-referencia/:clave`, ({ params }) =>
    decodeURIComponent(String(params.clave)) === VALOR_INEXISTENTE
      ? problema(404, "no-encontrado", "Valor de referencia no encontrado")
      : new HttpResponse(null, { status: 204 }),
  ),

  // ———— Admin: logs de actividad (Plan 080) ————
  // `LogActividadResource`, sólo GET. El gate `admin-logs` sigue cerrado
  // (`MODULOS_SIN_BACKEND`, plan 081). Forma confirmada por `curl` el
  // 2026-09-10 (§05 del plan): sólo `usuarioId`, `evento`, `desde`, `hasta`,
  // `page`, `size` — un parámetro fuera de esa lista es un 400, igual que en
  // el backend real un campo mal escrito.
  http.get(`${API}/admin/logs`, ({ request }) => {
    const params = new URL(request.url).searchParams;
    const permitidos = ["usuarioId", "evento", "desde", "hasta", "page", "size"];
    const sobran = [...params.keys()].filter((k) => !permitidos.includes(k));
    if (sobran.length > 0) {
      return problema(400, "parametro-invalido", `Parámetro no soportado: ${sobran.join(", ")}`);
    }

    const evento = params.get("evento");
    if (evento) {
      if (!/^[a-z0-9._-]+$/.test(evento)) {
        return problema(400, "validacion", "evento-formato-invalido");
      }
      if (evento.length > 60) {
        return problema(400, "validacion", "evento-largo");
      }
    }

    const desde = params.get("desde");
    const hasta = params.get("hasta");
    if (desde && hasta && desde > hasta) {
      return problema(400, "validacion", "rango-fechas-invalido");
    }

    const usuarioId = params.get("usuarioId");
    let items = logsActividadFixture;
    if (usuarioId) items = items.filter((l) => l.usuarioId === usuarioId);
    if (evento) items = items.filter((l) => l.evento === evento);
    if (desde) items = items.filter((l) => l.fecha >= desde);
    if (hasta) items = items.filter((l) => l.fecha <= hasta);

    const page = Number(params.get("page") ?? 0);
    const size = Number(params.get("size") ?? 25);
    return HttpResponse.json({
      items: items.slice(page * size, (page + 1) * size),
      total: items.length,
      page,
      size,
      totalPaginas: items.length === 0 ? 0 : Math.ceil(items.length / size),
    });
  }),
];
