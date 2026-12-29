import { useState } from "react";
import { useParams, Link, useNavigate, useSearchParams } from "react-router-dom";
import { useProyecto, useEliminarProyecto } from "../hooks/useProyectos";
import { useParametros } from "../hooks/useParametros";
import { TabFirmantes } from "../components/TabFirmantes";
import { ChipEstado } from "@/components/comunes/ChipEstado";
import { CargandoTabla } from "@/components/comunes/CargandoTabla";
import { ErrorDeCarga } from "@/components/comunes/ErrorDeCarga";
import { ConfirmarDestructivo } from "@/components/comunes/ConfirmarDestructivo";
import { EncabezadoPagina, PuntoMeta } from "@/components/comunes/EncabezadoPagina";
import { TarjetaTabla } from "@/components/comunes/TarjetaTabla";
import { formatearFechaLarga } from "@/lib/fecha";
import { Moneda } from "@/components/comunes/Moneda";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TriangleAlertIcon, PencilIcon, Trash2Icon, CopyPlusIcon } from "lucide-react";
import { MoreHorizontalIcon } from "lucide-react";
import {
  AccionDisponibleParaCopiar,
  DialogoDisponibleParaCopiar,
  InsigniaDisponibleParaCopiar,
} from "../components/DisponibleParaCopiar";
import { DialogoCopiarProyecto } from "../components/DialogoCopiarProyecto";
import { DialogoEditarProyecto } from "../components/DialogoEditarProyecto";
import { useVersionActiva } from "@/shell/contexto";
import { usePresupuesto, useResumen } from "@/features/presupuesto/hooks/usePresupuesto";
import { formatearPorcentaje } from "@/lib/decimal";
import type { Decimal } from "@/lib/decimal";
import type { CapituloResponse, ResumenComponentesResponse } from "@/api/contract";

/** Con los de sus subcapítulos, a cualquier profundidad. */
const contarRubros = (capitulo: CapituloResponse): number =>
  capitulo.subcapitulos.reduce((n, sub) => n + contarRubros(sub), capitulo.rubros.length);

export function ResumenProyectoPage() {
  const { id } = useParams();
  const proyectoId = id ?? "";
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: proyecto, isPending } = useProyecto(proyectoId);
  const [duplicando, setDuplicando] = useState(false);
  const [marcando, setMarcando] = useState(false);
  const eliminar = useEliminarProyecto();
  const { presupuestoId, activa, isPending: versionPendiente } = useVersionActiva();
  const consulta = usePresupuesto(presupuestoId ?? "");
  const { data: presupuesto } = consulta;
  const { data: resumen, isLoading: resumenLoading } = useResumen(presupuestoId ?? "");
  const { data: parametros } = useParametros(id ?? null);

  if (isPending) return <CargandoTabla />;
  if (!proyecto) return <p className="text-muted-foreground">Proyecto no encontrado</p>;

  // `null` es «sin configurar»; un 0 explícito es una decisión válida del
  // usuario y no debe disparar el aviso.
  const ciSinConfigurar = parametros != null && parametros.porcentajeIndirecto == null;
  // Sin esto, mientras llegan los datos la página diría que no hay capítulos.
  const cargando = versionPendiente || consulta.isLoading;
  const capitulos = presupuesto?.capitulos ?? [];
  const totalGeneral = presupuesto?.totalGeneral ?? resumen?.totalGeneral ?? null;

  return (
    <>
      <EncabezadoPagina
        titulo={proyecto.nombreProyecto}
        insignia={
          <>
            <ChipEstado estado={proyecto.estado} />
            <InsigniaDisponibleParaCopiar proyecto={proyecto} />
          </>
        }
        meta={
          <>
            <span className="font-mono text-xs">{proyecto.codigo}</span>
            {proyecto.anio ? (
              <>
                <PuntoMeta />
                <span>Año {proyecto.anio}</span>
              </>
            ) : null}
            {activa ? (
              <>
                <PuntoMeta />
                <span>
                  Versión {activa.version}
                  {activa.esVigente ? " · vigente" : ""}
                </span>
              </>
            ) : null}
          </>
        }
        acciones={
          <>
            <Button
              variant="outline"
              onClick={() => navigate(`/proyectos/${proyectoId}?editar=true`)}
            >
              <PencilIcon data-icon="inline-start" /> Editar
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Más acciones">
                  <MoreHorizontalIcon />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-auto min-w-52">
                <DropdownMenuItem onClick={() => setDuplicando(true)}>
                  <CopyPlusIcon /> Duplicar
                </DropdownMenuItem>
                <AccionDisponibleParaCopiar
                  proyecto={proyecto}
                  onElegir={() => setMarcando(true)}
                />
                <ConfirmarDestructivo
                  titulo="Eliminar proyecto"
                  descripcion={`¿Eliminar "${proyecto.nombreProyecto}"? Esta acción no se puede deshacer.`}
                  textoConfirmar="Eliminar"
                  onConfirmar={() => {
                    eliminar.mutate(proyectoId, { onSuccess: () => navigate("/proyectos") });
                  }}
                >
                  <DropdownMenuItem
                    className="text-destructive"
                    onSelect={(e) => e.preventDefault()}
                  >
                    <Trash2Icon /> Eliminar
                  </DropdownMenuItem>
                </ConfirmarDestructivo>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />

      {ciSinConfigurar && (
        <Alert variant="destructive">
          <TriangleAlertIcon />
          <AlertTitle>Alertas</AlertTitle>
          <AlertDescription>
            <span>
              Porcentaje de indirectos no configurado.{" "}
              <Link to={`/proyectos/${proyectoId}/parametros`} className="underline">
                Configurar ahora
              </Link>
            </span>
          </AlertDescription>
        </Alert>
      )}

      {cargando || resumenLoading ? (
        <Skeleton aria-label="Cargando totales" className="h-20 shrink-0 rounded-xl" />
      ) : (
        <FranjaTotales total={totalGeneral} resumen={resumen} />
      )}

      <div className="flex flex-col gap-5 xl:flex-row xl:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-5">
          <TarjetaTabla
            titulo="Capítulos"
            accion={
              <Link
                to={`/proyectos/${proyectoId}/presupuesto`}
                className="text-sm text-primary hover:underline"
              >
                Ver presupuesto
              </Link>
            }
          >
            {cargando ? (
              <div className="p-4">
                <CargandoTabla />
              </div>
            ) : consulta.isError ? (
              <ErrorDeCarga
                titulo="No se pudieron cargar los capítulos"
                onReintentar={() => void consulta.refetch()}
              />
            ) : capitulos.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                Esta versión aún no tiene capítulos.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16">Ítem</TableHead>
                    <TableHead>Descripción</TableHead>
                    <TableHead className="w-24 text-right">Rubros</TableHead>
                    <TableHead className="w-40 text-right">Subtotal</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {capitulos.map((c) => (
                    <TableRow key={c.id} className="h-10">
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {c.item}
                      </TableCell>
                      <TableCell>{c.descripcion}</TableCell>
                      <TableCell className="num text-muted-foreground">{contarRubros(c)}</TableCell>
                      <TableCell className="num">
                        <Moneda valor={c.total} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </TarjetaTabla>

          <TabFirmantes proyectoId={proyectoId} />
        </div>

        <div className="flex w-full shrink-0 flex-col gap-5 xl:w-80">
          <TarjetaTabla titulo="Datos del proyecto">
            <dl className="flex flex-col gap-3 p-4">
              <Dato etiqueta="Entidad contratante" valor={proyecto.direccionInstitucional} />
              <Dato etiqueta="Dependencia" valor={proyecto.subdireccionInstitucional} />
              <Dato
                etiqueta="Fecha de inicio"
                valor={proyecto.fechaInicio ? formatearFechaLarga(proyecto.fechaInicio) : undefined}
              />
              <Dato
                etiqueta="Plazo de ejecución"
                valor={
                  proyecto.plazoEjecucion
                    ? `${proyecto.plazoEjecucion} ${
                        proyecto.plazoUnidad === "SEMANA" ? "semanas" : "meses"
                      }`
                    : undefined
                }
              />
              <Dato etiqueta="Descripción" valor={proyecto.descripcion} multilinea />
            </dl>
          </TarjetaTabla>
        </div>
      </div>

      {duplicando && (
        <DialogoCopiarProyecto proyecto={proyecto} onClose={() => setDuplicando(false)} />
      )}

      {marcando && (
        <DialogoDisponibleParaCopiar proyecto={proyecto} onClose={() => setMarcando(false)} />
      )}

      {/* Plan 067: el botón Editar ya navegaba a `?editar=true` y nadie leía el
          parámetro. `replace: true` al cerrar, o el botón "atrás" lo reabre. */}
      <DialogoEditarProyecto
        abierto={searchParams.get("editar") === "true"}
        onClose={() => setSearchParams({}, { replace: true })}
      />
    </>
  );
}

function Dato({
  etiqueta,
  valor,
  multilinea,
}: {
  etiqueta: string;
  valor?: string;
  multilinea?: boolean;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
      <dd className={multilinea ? "text-sm leading-relaxed text-pretty" : "truncate text-sm"}>
        {valor || "—"}
      </dd>
    </div>
  );
}

const ETIQUETA_COMPONENTE: Record<string, string> = {
  EQUIPO: "Equipo",
  MANO_OBRA: "Mano de obra",
  MATERIAL: "Materiales",
  TRANSPORTE: "Transporte",
};

function FranjaTotales({
  total,
  resumen,
}: {
  total: Decimal | null;
  resumen?: ResumenComponentesResponse;
}) {
  // Sin desglose real preferimos decirlo a pintar cuatro casillas en blanco.
  const totalNum = Number(resumen?.totalGeneral ?? 0);
  const porComponente: Record<string, Decimal> = resumen?.porComponente ?? {};
  const componentes = Object.entries(porComponente).map(([clave, valor]) => ({
    etiqueta: ETIQUETA_COMPONENTE[clave] ?? clave,
    total: valor,
    porcentaje: totalNum > 0 ? Number(valor) / totalNum : 0,
  }));
  // Σ componentes + CI == totalGeneral (contrato del backend): el CI es la
  // quinta parte del desglose y los porcentajes suman 100 %.
  if (resumen && componentes.length > 0) {
    componentes.push({
      etiqueta: "Costos indirectos",
      total: resumen.costoIndirecto,
      porcentaje: totalNum > 0 ? Number(resumen.costoIndirecto) / totalNum : 0,
    });
  }

  return (
    <div className="grid shrink-0 grid-cols-1 gap-px overflow-hidden rounded-xl bg-border ring-1 ring-foreground/10 sm:grid-cols-2 lg:grid-cols-6">
      <div className="flex flex-col justify-between gap-1 bg-muted/60 p-4">
        <span className="text-xs font-medium">Total general</span>
        <span className="num text-xl font-semibold tracking-tight">
          <Moneda valor={total} />
        </span>
      </div>
      {componentes.length === 0 ? (
        <div className="flex items-center bg-card p-4 text-sm text-muted-foreground sm:col-span-1 lg:col-span-5">
          Todavía no hay desglose por componente.
        </div>
      ) : (
        componentes.map((c) => (
          <div key={c.etiqueta} className="flex flex-col justify-between gap-1 bg-card p-4">
            <span className="text-xs text-muted-foreground">
              {c.etiqueta} · {formatearPorcentaje(c.porcentaje)}
            </span>
            <span className="num text-lg font-medium tracking-tight">
              <Moneda valor={c.total} />
            </span>
          </div>
        ))
      )}
    </div>
  );
}
