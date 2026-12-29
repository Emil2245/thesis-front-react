import type {
  AdvertenciaPlantillaResponse,
  PlantillaApuDetalleResponse,
  PlantillaApuResumenResponse,
} from "@/api/contract";

// Copiadas de `semillas/catalogo/04-plantillas-apu.sql` del backend (plan 062): sin
// `descripcionRubro` y con `origen`. «Desalojo de escombros» está dos veces, de dos obras.
const FECHAS = { createdAt: "2026-12-28T15:15:00Z", updatedAt: "2026-12-28T15:15:00Z" };
const TULCAN = { proyecto: "Centro Médico Tulcán", proceso: "COTO-CSB-TU-2025-001" };

export const desalojoTulcan: PlantillaApuResumenResponse = {
  id: "0192f6c4-7c8a-7abc-8201-a3dc0e5defef",
  nombre: "Desalojo de escombros",
  tipo: "SISTEMA",
  unidad: "m3",
  origen: { ...TULCAN, apu: "501B64" },
  ...FECHAS,
};

export const desalojoEstancia: PlantillaApuResumenResponse = {
  id: "0192f6c4-7c8a-7abc-8203-ef2d127de37b",
  nombre: "Desalojo de escombros",
  tipo: "SISTEMA",
  unidad: "m3",
  origen: { proyecto: "Estancia académica UPEC", proceso: "RE-CEP-UPEC-2025-014", apu: "5" },
  ...FECHAS,
};

export const picadoCubiertas: PlantillaApuResumenResponse = {
  id: "0192f6c4-7c8a-7abc-8202-d4735e3a265e",
  nombre: "Picado y retiro de gres",
  tipo: "SISTEMA",
  unidad: "m2",
  origen: { proyecto: "Cubiertas UPEC", proceso: "LICO-UPEC-2026-004", apu: "2" },
  ...FECHAS,
};

/** Su nombre tiene 206 caracteres; en la biblioteca hay 14 de más de 200. */
export const muebleTulcan: PlantillaApuResumenResponse = {
  id: "0192f6c4-7c8a-7abc-8201-a0781c08ceba",
  nombre:
    "Mueble en tablero de fibra de densidad media RH para estación de trabajo en laboratorios incluye: " +
    "módulo de cajoneras, módulo de repisa, área de trabajo y premesón de madera para mesón de material sintético",
  tipo: "SISTEMA",
  unidad: "m",
  origen: { ...TULCAN, apu: "501D00" },
  ...FECHAS,
};

export const bibliotecaFixture = [desalojoTulcan, desalojoEstancia, picadoCubiertas, muebleTulcan];

export const picadoCubiertasDetalle: PlantillaApuDetalleResponse = {
  ...picadoCubiertas,
  snapshotSecciones: {
    secciones: [
      {
        tipo: "EQUIPO",
        lineas: [
          { esHerramientaMenor: true },
          {
            insumoCodigo: "EQ-0001",
            insumoDescripcion: "Martillo neumático",
            insumoUnidad: "h",
            cantidad: 1,
            rendimiento: 0.4,
          },
        ],
      },
      {
        tipo: "MANO_OBRA",
        lineas: [
          {
            insumoCodigo: "MO-0001",
            insumoDescripcion: "Peón en general (Estr. Oc. E2)",
            insumoUnidad: "h",
            cantidad: 1,
            rendimiento: 0.4,
          },
        ],
      },
      { tipo: "MATERIAL", lineas: [] },
      { tipo: "TRANSPORTE", lineas: [] },
    ],
  },
};

/** El ejemplo de «Otro precio» del plan 062. */
export const avisoMartillo: AdvertenciaPlantillaResponse = {
  insumoCodigo: "EQ-0001",
  motivo: "insumo-con-otro-precio",
  mensaje:
    "En tu proyecto, «Martillo neumático» (h) cuesta 6.125 y se usa ese precio. En la base de insumos cuesta 4.85",
  insumoDescripcion: "Martillo neumático",
  insumoUnidad: "h",
  codigoProyecto: "MARTILLO",
  precioProyecto: 6.125,
  precioReferencia: 4.85,
};
