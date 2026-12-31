import { memo, useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import type {
  CapituloCronogramaResponse,
  PeriodoValorizadoResponse,
  ReglaRedondeo,
  RubroCronogramaResponse,
  UnidadTiempo,
  ValorizadoBloqueResponse,
} from "@/api/contract";
import { FilasVirtuales } from "@/components/comunes/FilasVirtuales";
import { Moneda } from "@/components/comunes/Moneda";
import { Numero } from "@/components/comunes/Numero";
import { useDisplayPrecision } from "@/hooks/useDisplayConfig";
import { atributosDeFila, useFilasVirtuales, type FilaMedible } from "@/hooks/useFilasVirtuales";
import {
  ESCALA_DINERO,
  formatearMoneda,
  formatearNumero,
  formatearPuntosPorcentaje,
  type Decimal,
} from "@/lib/decimal";
import { decimalesDe } from "@/lib/redondeo";
import { cn } from "@/lib/utils";
import { textoActividadesIncompletas } from "./actividadesIncompletas";
import { etiquetaPeriodo } from "./etiquetaPeriodo";

/** Hay monto sin programar (> 0); comparación sin aritmética flotante. */
function hayBrecha(monto: Decimal): boolean {
  return /[1-9]/.test(monto);
}

/** La cantidad completa, como en el presupuesto. */
const DECIMALES_CANTIDAD = { min: 2, max: ESCALA_DINERO };

const PERIOD_WIDTH = 96;
const IDENTITY_WIDTHS = {
  item: 88,
  descripcion: 280,
  unidad: 72,
  cantidad: 112,
  precioUnitario: 128,
  precioTotal: 128,
  montoValorizado: 128,
} as const;
const BASE_COLUMN_COUNT = Object.keys(IDENTITY_WIDTHS).length;
const TABLE_MIN_WIDTH = Object.values(IDENTITY_WIDTHS).reduce((total, width) => total + width, 0);

/**
 * La columna Ítem crece con los códigos largos («2.10.3.15»), así que Descripción se fija donde
 * esa columna termina de verdad. En pantallas estrechas solo se fija Ítem: las dos no dejarían
 * sitio para los períodos.
 */
const ESTILO_DESCRIPCION: CSSProperties = {
  left: `var(--ancho-item, ${IDENTITY_WIDTHS.item}px)`,
  width: IDENTITY_WIDTHS.descripcion,
};
const FONDO_CAPITULO = "bg-[color-mix(in_oklab,var(--muted)_20%,var(--background))]";

/** Ref de la cabecera Ítem: anota su ancho en la tabla, sin volver a pintar las filas. */
function medirItem(celda: HTMLTableCellElement | null) {
  const tabla = celda?.closest("table");
  if (!celda || !tabla) return;
  const medir = () =>
    tabla.style.setProperty("--ancho-item", `${Math.floor(celda.getBoundingClientRect().width)}px`);
  medir();
  const observador = new ResizeObserver(medir);
  observador.observe(celda);
  return () => observador.disconnect();
}

type CronogramaValorizadoProps = {
  regla?: ReglaRedondeo;
  valorizado: ValorizadoBloqueResponse;
  unidadTiempo: UnidadTiempo;
};

type Resumen = {
  clave: string;
  etiqueta: string;
  valor: (periodo: PeriodoValorizadoResponse) => ReactNode;
};

const RESUMENES: Resumen[] = [
  {
    clave: "porcentaje-parcial",
    etiqueta: "Porcentaje parcial",
    valor: (periodo) => formatearPuntosPorcentaje(periodo.porcentajeParcial, 2),
  },
  {
    clave: "porcentaje-acumulado",
    etiqueta: "Porcentaje acumulado",
    valor: (periodo) => formatearPuntosPorcentaje(periodo.porcentajeAcumulado, 2),
  },
  {
    clave: "monto-parcial",
    etiqueta: "Monto parcial",
    valor: (periodo) => <Moneda valor={periodo.montoParcial} />,
  },
  {
    clave: "monto-acumulado",
    etiqueta: "Monto acumulado",
    valor: (periodo) => <Moneda valor={periodo.montoAcumulado} />,
  },
];

function indentacion(nivel: number): CSSProperties {
  return { paddingLeft: `${12 + nivel * 16}px` };
}

function tieneRubros(capitulos: CapituloCronogramaResponse[]): boolean {
  return capitulos.some(
    (capitulo) => capitulo.rubros.length > 0 || tieneRubros(capitulo.subcapitulos),
  );
}

function montoDelPeriodo(rubro: RubroCronogramaResponse, periodo: number) {
  return <Moneda valor={rubro.montoPorPeriodo?.[String(periodo)]} />;
}

function celdasEstructurales(periodos: PeriodoValorizadoResponse[]) {
  return periodos.map((periodo) => (
    <td key={periodo.periodo} className="border-l px-2 py-2 text-right text-muted-foreground">
      —
    </td>
  ));
}

type FilaValorizada = { clave: string; nivel: number } & (
  | { tipo: "capitulo"; capitulo: CapituloCronogramaResponse }
  | { tipo: "rubro"; rubro: RubroCronogramaResponse }
);

function filasDeCapitulos(capitulos: CapituloCronogramaResponse[], nivel = 0): FilaValorizada[] {
  return capitulos.flatMap((capitulo) => [
    { clave: `capitulo-valorizado-${capitulo.id}`, nivel, tipo: "capitulo" as const, capitulo },
    ...filasDeCapitulos(capitulo.subcapitulos, nivel + 1),
    ...capitulo.rubros.map((rubro) => ({
      clave: `rubro-valorizado-${rubro.id}`,
      nivel: nivel + 1,
      tipo: "rubro" as const,
      rubro,
    })),
  ]);
}

/** Alto aproximado de una fila según las líneas de su descripción; luego se mide. */
function altoEstimado(fila: FilaValorizada | undefined): number {
  if (!fila) return 37;
  const texto =
    fila.tipo === "capitulo" ? fila.capitulo.descripcion : `${fila.rubro.descripcion} Actividad`;
  return Math.max(1, Math.ceil(texto.length / 30)) * 20 + 17;
}

const masLargo = (textos: string[]) =>
  textos.reduce((largo, texto) => (texto.length > largo.length ? texto : largo), "");

const palabrasDe = (texto: string) => texto.split(/\s+/);

/** Los `n` textos que más sitio piden, contando la sangría (unos dos caracteres por nivel). */
const masAnchos = (textos: { nivel: number; texto: string; negrita?: boolean }[], n: number) =>
  textos
    .toSorted((a, b) => b.texto.length + b.nivel * 2 - (a.texto.length + a.nivel * 2))
    .slice(0, n);

/**
 * La tabla reparte el ancho según lo que ocupa cada columna. Si solo mirara las
 * filas pintadas, las columnas cambiarían al desplazarse; esta fila sin alto
 * lleva siempre lo más ancho de cada una.
 */
const FilaAnchos = memo(function FilaAnchos({
  filas,
  periodos,
  regla,
}: {
  filas: FilaValorizada[];
  periodos: PeriodoValorizadoResponse[];
  regla?: ReglaRedondeo;
}) {
  const { precisionDinero } = useDisplayPrecision();
  const rubros = filas.flatMap((fila) => (fila.tipo === "rubro" ? [fila.rubro] : []));
  const items = filas.map((fila) => ({
    nivel: fila.nivel,
    texto: fila.tipo === "capitulo" ? fila.capitulo.item : fila.rubro.item,
  }));
  const palabras = filas.flatMap((fila) =>
    palabrasDe(fila.tipo === "capitulo" ? fila.capitulo.descripcion : fila.rubro.descripcion).map(
      (texto) => ({ nivel: fila.nivel, texto, negrita: fila.tipo === "capitulo" }),
    ),
  );
  const numeros = [
    rubros.map((rubro) => formatearNumero(rubro.cantidad, DECIMALES_CANTIDAD)),
    rubros.map((rubro) =>
      formatearMoneda(rubro.precioUnitario, decimalesDe(regla, "precioUnitario")),
    ),
    rubros.map((rubro) => formatearMoneda(rubro.precioTotal, decimalesDe(regla, "renglon"))),
    rubros.map((rubro) => formatearMoneda(rubro.montoTotal, precisionDinero)),
  ].map(masLargo);
  const montos = periodos.map(({ periodo }) =>
    masLargo(
      rubros.map((rubro) =>
        formatearMoneda(rubro.montoPorPeriodo?.[String(periodo)], precisionDinero),
      ),
    ),
  );
  return (
    <tr aria-hidden="true" className="invisible">
      <td className="border-r px-3">
        <div className="h-0 overflow-hidden">
          {masAnchos(items, 1).map(({ nivel, texto }) => (
            <div key={texto} style={indentacion(nivel)} className="font-mono text-xs">
              {texto}
            </div>
          ))}
        </div>
      </td>
      <td className="border-r px-3">
        <div className="h-0 overflow-hidden">
          {masAnchos(palabras, 12).map(({ nivel, texto, negrita }, i) => (
            <div key={i} style={indentacion(nivel)} className={negrita ? "font-semibold" : ""}>
              {texto}
            </div>
          ))}
        </div>
      </td>
      <td className="px-3">
        <div className="h-0 overflow-hidden">
          {masLargo(rubros.flatMap((rubro) => palabrasDe(rubro.unidad)))}
        </div>
      </td>
      {numeros.map((texto, i) => (
        <td key={i} className="px-3 font-mono text-xs">
          <div className="h-0 overflow-hidden">{texto}</div>
        </td>
      ))}
      {montos.map((texto, i) => (
        <td key={i} className="border-l px-2 font-mono text-xs">
          <div className="h-0 overflow-hidden">{texto}</div>
        </td>
      ))}
    </tr>
  );
});

const FilaCapitulo = memo(function FilaCapitulo({
  capitulo,
  periodos,
  nivel,
  ...medible
}: FilaMedible & {
  capitulo: CapituloCronogramaResponse;
  periodos: PeriodoValorizadoResponse[];
  nivel: number;
}) {
  return (
    <tr
      {...atributosDeFila(medible)}
      data-level={nivel}
      data-row-kind="capitulo"
      className="border-t bg-muted/20"
    >
      <th
        scope="row"
        className={cn(
          "sticky left-0 z-20 border-r px-3 py-2 text-left font-semibold",
          FONDO_CAPITULO,
        )}
        style={{ width: IDENTITY_WIDTHS.item }}
      >
        <span
          style={indentacion(nivel)}
          className="inline-block font-mono text-xs text-muted-foreground"
        >
          {capitulo.item}
        </span>
      </th>
      <td
        className={cn("sticky z-20 border-r px-3 py-2 font-semibold max-lg:static", FONDO_CAPITULO)}
        style={ESTILO_DESCRIPCION}
      >
        <span style={indentacion(nivel)} className="inline-block">
          {capitulo.descripcion}
        </span>
      </td>
      <td colSpan={BASE_COLUMN_COUNT - 2} className="px-3 py-2 text-muted-foreground">
        —
      </td>
      {celdasEstructurales(periodos)}
    </tr>
  );
});

const FilaRubro = memo(function FilaRubro({
  rubro,
  periodos,
  nivel,
  regla,
  ...medible
}: FilaMedible & {
  rubro: RubroCronogramaResponse;
  periodos: PeriodoValorizadoResponse[];
  nivel: number;
  regla?: ReglaRedondeo;
}) {
  return (
    <tr {...atributosDeFila(medible)} data-level={nivel} data-row-kind="rubro" className="border-t">
      <th
        scope="row"
        className="sticky left-0 z-20 border-r bg-background px-3 py-2 text-left font-normal"
        style={{ width: IDENTITY_WIDTHS.item }}
      >
        <span
          style={indentacion(nivel)}
          className="inline-block font-mono text-xs text-muted-foreground"
        >
          {rubro.item}
        </span>
      </th>
      <td
        className="sticky z-20 border-r bg-background px-3 py-2 max-lg:static"
        style={ESTILO_DESCRIPCION}
      >
        <span style={indentacion(nivel)} className="inline-block">
          {rubro.descripcion}
          {rubro.actividad && (
            <span className="ml-2 text-[10px] text-muted-foreground">
              Actividad {rubro.actividad.codigo}
            </span>
          )}
        </span>
      </td>
      <td className="px-3 py-2 text-muted-foreground">{rubro.unidad}</td>
      <td className="px-3 py-2 text-right font-mono text-xs tabular-nums">
        <Numero valor={rubro.cantidad} {...DECIMALES_CANTIDAD} />
      </td>
      <td className="px-3 py-2 text-right font-mono text-xs tabular-nums">
        <Moneda valor={rubro.precioUnitario} dp={decimalesDe(regla, "precioUnitario")} />
      </td>
      <td className="px-3 py-2 text-right font-mono text-xs tabular-nums">
        <Moneda valor={rubro.precioTotal} dp={decimalesDe(regla, "renglon")} />
      </td>
      <td className="px-3 py-2 text-right font-mono text-xs tabular-nums">
        <Moneda valor={rubro.montoTotal} />
      </td>
      {periodos.map((periodo) => (
        <td
          key={periodo.periodo}
          data-periodo={periodo.periodo}
          className="border-l px-2 py-2 text-right font-mono text-xs tabular-nums"
        >
          {montoDelPeriodo(rubro, periodo.periodo)}
        </td>
      ))}
    </tr>
  );
});

function filasDeResumen(periodos: PeriodoValorizadoResponse[], primera?: number) {
  return RESUMENES.map((resumen, i) => (
    <tr
      key={resumen.clave}
      data-testid={`resumen-${resumen.clave}`}
      aria-rowindex={primera === undefined ? undefined : primera + i}
      className="border-t bg-muted/30"
    >
      <th
        scope="row"
        colSpan={BASE_COLUMN_COUNT}
        className="border-r px-3 py-2 text-left text-xs font-medium"
        style={{ width: TABLE_MIN_WIDTH }}
      >
        {/* Se fija el texto y no la celda, que abarca siete columnas y taparía los montos. */}
        <span className="sticky left-3">{resumen.etiqueta}</span>
      </th>
      {periodos.map((periodo) => (
        <td
          key={periodo.periodo}
          className="border-l px-2 py-2 text-right font-mono text-xs tabular-nums"
        >
          {resumen.valor(periodo)}
        </td>
      ))}
    </tr>
  ));
}

export function CronogramaValorizado({
  valorizado,
  regla,
  unidadTiempo,
}: CronogramaValorizadoProps) {
  const { periodos, capitulos, totales } = valorizado;
  const hayRubros = tieneRubros(capitulos);
  const contenedor = useRef<HTMLDivElement>(null);
  const filas = useMemo(() => filasDeCapitulos(capitulos), [capitulos]);
  const claves = useMemo(() => filas.map((fila) => fila.clave), [filas]);
  const lista = useFilasVirtuales({
    claves,
    contenedor,
    altoEstimado: (indice) => altoEstimado(filas[indice]),
  });

  return (
    <section aria-labelledby="cronograma-valorizado-titulo" className="space-y-3">
      <h2 id="cronograma-valorizado-titulo" className="text-base font-semibold">
        Cronograma valorizado
      </h2>

      {periodos.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
          No hay períodos valorizados para mostrar.
        </p>
      ) : !hayRubros ? (
        <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
          No hay rubros valorizados para mostrar.
        </p>
      ) : (
        <div
          ref={contenedor}
          className="max-h-[min(70vh,42rem)] overflow-auto rounded-lg border"
          {...lista.propsContenedor}
        >
          <table
            aria-rowcount={lista.virtual ? filas.length + 1 + RESUMENES.length : undefined}
            className="border-collapse text-sm"
            style={{ minWidth: TABLE_MIN_WIDTH + periodos.length * PERIOD_WIDTH }}
          >
            <caption className="sr-only">
              Matriz del cronograma valorizado por rubro y período
            </caption>
            <colgroup>
              <col style={{ width: IDENTITY_WIDTHS.item }} />
              <col style={{ width: IDENTITY_WIDTHS.descripcion }} />
              <col style={{ width: IDENTITY_WIDTHS.unidad }} />
              <col style={{ width: IDENTITY_WIDTHS.cantidad }} />
              <col style={{ width: IDENTITY_WIDTHS.precioUnitario }} />
              <col style={{ width: IDENTITY_WIDTHS.precioTotal }} />
              <col style={{ width: IDENTITY_WIDTHS.montoValorizado }} />
              <col span={periodos.length} style={{ width: PERIOD_WIDTH }} />
            </colgroup>
            <thead className="sticky top-0 z-30 bg-muted">
              <tr className="border-b" aria-rowindex={lista.virtual ? 1 : undefined}>
                <th
                  scope="col"
                  ref={medirItem}
                  className="sticky left-0 z-40 border-r bg-muted px-3 py-2 text-left font-medium"
                  style={{ width: IDENTITY_WIDTHS.item }}
                >
                  Ítem
                </th>
                <th
                  scope="col"
                  className="sticky z-40 border-r bg-muted px-3 py-2 text-left font-medium max-lg:static"
                  style={ESTILO_DESCRIPCION}
                >
                  Descripción
                </th>
                <th scope="col" className="px-3 py-2 text-left font-medium">
                  Unidad
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Cantidad
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Precio unitario
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Precio total
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Monto valorizado
                </th>
                {periodos.map((periodo) => (
                  <th
                    key={periodo.periodo}
                    scope="col"
                    className="min-w-24 border-l px-2 py-2 text-right font-medium"
                  >
                    {etiquetaPeriodo(unidadTiempo, periodo.periodo)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lista.virtual && <FilaAnchos filas={filas} periodos={periodos} regla={regla} />}
              <FilasVirtuales
                filas={lista.filas}
                final={lista.final}
                columnas={BASE_COLUMN_COUNT + periodos.length}
              >
                {(indice) => {
                  const fila = filas[indice];
                  if (!fila) return null;
                  const comun = { ...lista.medibleDe(indice), periodos, nivel: fila.nivel };
                  return fila.tipo === "capitulo" ? (
                    <FilaCapitulo {...comun} capitulo={fila.capitulo} />
                  ) : (
                    <FilaRubro {...comun} rubro={fila.rubro} regla={regla} />
                  );
                }}
              </FilasVirtuales>
              {filasDeResumen(periodos, lista.virtual ? filas.length + 2 : undefined)}
            </tbody>
          </table>
        </div>
      )}

      <dl className="grid gap-3 rounded-lg border bg-muted/20 p-4 sm:grid-cols-3">
        <div>
          <dt className="text-xs text-muted-foreground">Avance final</dt>
          <dd className="font-mono text-sm tabular-nums">
            {formatearPuntosPorcentaje(totales.avanceFinalPorcentaje)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Monto programado</dt>
          <dd className="font-mono text-sm tabular-nums">
            {formatearMoneda(totales.montoTotalGeneral)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Porcentaje de cierre</dt>
          <dd className="font-mono text-sm tabular-nums">
            {formatearPuntosPorcentaje(totales.porcentajeCierre)}
          </dd>
        </div>
        {totales.montoPresupuesto !== undefined && (
          <div>
            <dt className="text-xs text-muted-foreground">Total del presupuesto</dt>
            <dd className="font-mono text-sm tabular-nums">
              {formatearMoneda(totales.montoPresupuesto)}
            </dd>
          </div>
        )}
        {totales.montoSinProgramar !== undefined && (
          <div>
            <dt className="text-xs text-muted-foreground">Sin programar</dt>
            <dd
              className={`font-mono text-sm tabular-nums ${
                hayBrecha(totales.montoSinProgramar) ? "text-amber-600 dark:text-amber-400" : ""
              }`}
              data-testid="sin-programar"
            >
              {formatearMoneda(totales.montoSinProgramar)}
              {hayBrecha(totales.montoSinProgramar) &&
              textoActividadesIncompletas(totales.actividadesSinAsignar)
                ? ` (${textoActividadesIncompletas(totales.actividadesSinAsignar)})`
                : ""}
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}
