import type {
  CapituloCronogramaResponse,
  CapituloResponse,
  CronogramaVistasResponse,
  PresupuestoResponse,
  RubroCronogramaResponse,
  RubroResponse,
} from "@/api/contract";
import { asDecimal, type Decimal } from "@/lib/decimal";
import { CRONOGRAMA_ID, cronogramaFixture } from "./cronograma";
import { PRESUPUESTO_V2 } from "./presupuesto";

/**
 * Un presupuesto con cientos de rubros y su cronograma, para probar las listas
 * que solo pintan las filas cercanas. 800 rubros de 25,00 (0,125 % cada uno):
 * 10 en el capítulo 1 y 790 en el 2.1. Cada actividad dura dos meses seguidos.
 */
export const TOTAL_RUBROS = 800;
const EN_CAPITULO_1 = 10;

const uuid = (serie: string, n: number) =>
  `0198c1${serie}-0000-7000-8000-${String(n).padStart(12, "0")}`;

export const idRubroGrande = (n: number) => uuid("b1", n);
export const idActividadGrande = (n: number) => uuid("b2", n);

/** Uno de cada cien es de hormigón (lo que se busca) y uno de cada siete ocupa varias líneas. */
export function descripcionGrande(n: number): string {
  if (n % 100 === 0) return `Hormigón armado ${n}`;
  return n % 7 === 0
    ? `Rubro número ${n} con material de mejoramiento, transporte y compactación incluidos`
    : `Rubro número ${n}`;
}

const rubros: RubroResponse[] = Array.from({ length: TOTAL_RUBROS }, (_, i) => {
  const n = i + 1;
  return {
    id: idRubroGrande(n),
    item: n <= EN_CAPITULO_1 ? `1.${n}` : `2.1.${n - EN_CAPITULO_1}`,
    codigo: `COD-${n}`,
    descripcion: descripcionGrande(n),
    unidad: "m3",
    cantidad: asDecimal("5.000000"),
    precioUnitario: asDecimal("5.000000"),
    precioTotal: asDecimal("25.000000"),
    apuId: uuid("b3", n),
  };
});

const capitulos: CapituloResponse[] = [
  {
    id: uuid("b0", 1),
    item: "1",
    descripcion: "Obras preliminares",
    orden: 1,
    total: asDecimal("250.000000"),
    subcapitulos: [],
    rubros: rubros.slice(0, EN_CAPITULO_1),
  },
  {
    id: uuid("b0", 2),
    item: "2",
    descripcion: "Obra civil",
    orden: 2,
    total: asDecimal("19750.000000"),
    rubros: [],
    subcapitulos: [
      {
        id: uuid("b0", 21),
        item: "2.1",
        descripcion: "Bloque de aulas",
        orden: 1,
        total: asDecimal("19750.000000"),
        subcapitulos: [],
        rubros: rubros.slice(EN_CAPITULO_1),
      },
    ],
  },
];

export const presupuestoGrandeFixture: PresupuestoResponse = {
  presupuestoId: PRESUPUESTO_V2,
  version: 2,
  esVigente: true,
  totalGeneral: asDecimal("20000.000000"),
  capitulos,
};

function rubroCronograma(rubro: RubroResponse, n: number): RubroCronogramaResponse {
  const inicio = (n % 3) + 1;
  const enSusMeses = (valor: string): Record<string, Decimal> => ({
    [inicio]: asDecimal(valor),
    [inicio + 1]: asDecimal(valor),
  });
  const { id, item, codigo, descripcion, unidad, cantidad, precioUnitario, precioTotal } = rubro;
  const comun = { item, codigo, descripcion, unidad, cantidad, precioUnitario, precioTotal };
  return {
    id,
    ...comun,
    montoPorPeriodo: enSusMeses("12.500000"),
    montoTotal: precioTotal,
    actividad: {
      id: idActividadGrande(n),
      rubroId: id,
      ...comun,
      pesoPonderado: asDecimal("0.12500000"),
      avancePorPeriodo: enSusMeses("0.06250000"),
      segmentos: [{ inicio, fin: inicio + 1 }],
      desviacion: asDecimal("0.00000000"),
    },
  };
}

const porRubro = new Map(rubros.map((rubro, i) => [rubro.id, rubroCronograma(rubro, i + 1)]));

const capituloCronograma = (capitulo: CapituloResponse): CapituloCronogramaResponse => ({
  id: capitulo.id,
  item: capitulo.item,
  descripcion: capitulo.descripcion,
  subcapitulos: capitulo.subcapitulos.map(capituloCronograma),
  rubros: capitulo.rubros.map((rubro) => porRubro.get(rubro.id)!),
});

const capitulosCronograma = capitulos.map(capituloCronograma);
const periodos = [
  ["16.62500000", "16.62500000", "3325.000000", "3325.000000"],
  ["33.31250000", "49.93750000", "6662.500000", "9987.500000"],
  ["33.37500000", "83.31250000", "6675.000000", "16662.500000"],
  ["16.68750000", "100.00000000", "3337.500000", "20000.000000"],
].map(([parcial, acumulado, montoParcial, montoAcumulado], i) => ({
  periodo: i + 1,
  porcentajeParcial: asDecimal(parcial!),
  porcentajeAcumulado: asDecimal(acumulado!),
  montoParcial: asDecimal(montoParcial!),
  montoAcumulado: asDecimal(montoAcumulado!),
}));

export const cronogramaVistasGrandeFixture: CronogramaVistasResponse = {
  cronogramaId: CRONOGRAMA_ID,
  gantt: {
    cronograma: {
      ...cronogramaFixture,
      actividades: [...porRubro.values()].map((rubro) => rubro.actividad!),
      avancePorPeriodo: periodos.map((periodo) => periodo.porcentajeParcial),
      avanceAcumulado: periodos.map((periodo) => periodo.porcentajeAcumulado),
    },
    capitulos: capitulosCronograma,
  },
  valorizado: {
    periodos,
    capitulos: capitulosCronograma,
    totales: {
      avanceFinalPorcentaje: asDecimal("100.00000000"),
      montoTotalGeneral: asDecimal("20000.000000"),
      porcentajeCierre: asDecimal("100.00000000"),
    },
  },
  curvaS: { puntos: periodos },
};
