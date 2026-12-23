import type {
  ActividadCronogramaResponse,
  CapituloCronogramaResponse,
  RubroCronogramaResponse,
  SegmentoResponse,
} from "@/api/contract";
import { cuantizar, ESCALA_AVANCE } from "@/lib/decimal";

export type Fila =
  | {
      tipo: "capitulo";
      clave: string;
      capitulo: CapituloCronogramaResponse;
      nivel: number;
      tieneHijos: boolean;
    }
  | {
      tipo: "rubro";
      clave: string;
      rubro: RubroCronogramaResponse;
      nivel: number;
    }
  | {
      tipo: "actividad";
      clave: string;
      actividad: ActividadCronogramaResponse;
      nivel: number;
    };

export function idsDeCapitulos(capitulos: CapituloCronogramaResponse[]): string[] {
  return capitulos.flatMap((capitulo) => [capitulo.id, ...idsDeCapitulos(capitulo.subcapitulos)]);
}

/** Capítulos que hay que abrir para que se vea la fila de la actividad. */
export function ancestrosDe(
  capitulos: CapituloCronogramaResponse[],
  actividadId: string,
): string[] {
  for (const capitulo of capitulos) {
    if (capitulo.rubros.some((rubro) => rubro.actividad?.id === actividadId)) return [capitulo.id];
    const dentro = ancestrosDe(capitulo.subcapitulos, actividadId);
    if (dentro.length > 0) return [capitulo.id, ...dentro];
  }
  return [];
}

/**
 * Peso de cada capítulo: la suma del peso ponderado de todas sus actividades
 * descendientes — cuánto representa ese grupo sobre el total del proyecto. Se
 * calcula en una sola pasada por el árbol, no una vez por fila.
 */
export function pesosDeCapitulos(capitulos: CapituloCronogramaResponse[]): Map<string, number> {
  const pesos = new Map<string, number>();
  const sumar = (capitulo: CapituloCronogramaResponse): number => {
    let suma = 0;
    for (const { actividad } of capitulo.rubros) suma += Number(actividad?.pesoPonderado ?? 0);
    for (const hijo of capitulo.subcapitulos) suma += sumar(hijo);
    pesos.set(capitulo.id, cuantizar(suma, ESCALA_AVANCE));
    return suma;
  };
  capitulos.forEach(sumar);
  return pesos;
}

/**
 * Barra resumen de cada capítulo: una sola barra desde el primer período con
 * actividad de sus descendientes hasta el último —como la tarea resumen de
 * MS Project—. Un mes en que ningún hijo trabaja no abre un hueco: el
 * capítulo sigue en ejecución entre su inicio y su fin. Un capítulo sin nada
 * programado no aparece en el mapa.
 *
 * `sinGuardar` da los períodos que el usuario ya movió y el servidor aún no
 * devolvió; sin ellos cuentan los segmentos de la actividad.
 */
export function rangosDeCapitulos(
  capitulos: CapituloCronogramaResponse[],
  sinGuardar: (actividad: ActividadCronogramaResponse) => number[] | undefined,
): Map<string, SegmentoResponse> {
  const rangos = new Map<string, SegmentoResponse>();
  const medir = (capitulo: CapituloCronogramaResponse): SegmentoResponse | undefined => {
    let inicio = Infinity;
    let fin = -Infinity;
    const incluir = (desde: number, hasta: number) => {
      inicio = Math.min(inicio, desde);
      fin = Math.max(fin, hasta);
    };
    for (const { actividad } of capitulo.rubros) {
      if (!actividad) continue;
      const periodos = sinGuardar(actividad);
      if (periodos) periodos.forEach((periodo) => incluir(periodo, periodo));
      else actividad.segmentos.forEach((segmento) => incluir(segmento.inicio, segmento.fin));
    }
    for (const hijo of capitulo.subcapitulos) {
      const rango = medir(hijo);
      if (rango) incluir(rango.inicio, rango.fin);
    }
    if (fin < inicio) return undefined;
    const rango = { inicio, fin };
    rangos.set(capitulo.id, rango);
    return rango;
  };
  capitulos.forEach(medir);
  return rangos;
}

export function filasDe(
  capitulos: CapituloCronogramaResponse[],
  expandidos: Set<string>,
  nivel = 0,
): Fila[] {
  return capitulos.flatMap((capitulo) => {
    const tieneHijos = capitulo.subcapitulos.length > 0 || capitulo.rubros.length > 0;
    const filas: Fila[] = [
      {
        tipo: "capitulo",
        clave: `capitulo-${capitulo.id}`,
        capitulo,
        nivel,
        tieneHijos,
      },
    ];
    if (!expandidos.has(capitulo.id)) return filas;

    const descendientes = filasDe(capitulo.subcapitulos, expandidos, nivel + 1);
    for (const rubro of capitulo.rubros) {
      // Un rubro con actividad se pinta como una sola fila (la de la actividad,
      // con su barra editable): mostrar además la fila de rubro sería un
      // duplicado idéntico sin la barra interactiva.
      filas.push(
        rubro.actividad
          ? {
              tipo: "actividad",
              clave: `actividad-${rubro.actividad.id}`,
              actividad: rubro.actividad,
              nivel: nivel + 1,
            }
          : { tipo: "rubro", clave: `rubro-${rubro.id}`, rubro, nivel: nivel + 1 },
      );
    }
    return [...filas, ...descendientes];
  });
}
