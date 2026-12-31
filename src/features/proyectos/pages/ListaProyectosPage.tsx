import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChipEstado } from "@/components/comunes/ChipEstado";
import { ErrorDeCarga } from "@/components/comunes/ErrorDeCarga";
import { EstadoVacio } from "@/components/comunes/EstadoVacio";
import { CargandoTabla } from "@/components/comunes/CargandoTabla";
import { EncabezadoPagina } from "@/components/comunes/EncabezadoPagina";
import { TarjetaTabla } from "@/components/comunes/TarjetaTabla";
import type { ProyectoResponse } from "@/api/contract";
import { ESTADOS_PROYECTO, useEliminarProyecto, useProyectos } from "../hooks/useProyectos";
import { useProyectosEjemplo } from "../hooks/useProyectosEjemplo";
import { DialogoCopiarProyecto } from "../components/DialogoCopiarProyecto";
import { DialogoCrearProyecto } from "../components/DialogoCrearProyecto";
import {
  AccionDisponibleParaCopiar,
  DialogoDisponibleParaCopiar,
  InsigniaDisponibleParaCopiar,
} from "../components/DisponibleParaCopiar";
import { AccionEliminarProyecto, OpcionesEstado } from "../components/EstadoProyecto";
import { ProyectosEjemplo } from "../components/ProyectosEjemplo";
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  CopyPlusIcon,
  MoreHorizontalIcon,
  PlusIcon,
  ExternalLinkIcon,
  SearchIcon,
} from "lucide-react";

type EstadoFiltro = "" | ProyectoResponse["estado"];

function useDebounce<T>(valor: T, retardoMs: number): T {
  const [debounced, setDebounced] = useState(valor);
  useEffect(() => {
    const temporizador = setTimeout(() => setDebounced(valor), retardoMs);
    return () => clearTimeout(temporizador);
  }, [valor, retardoMs]);
  return debounced;
}

export function ListaProyectosPage() {
  const navigate = useNavigate();

  const [q, setQ] = useState("");
  const [estado, setEstado] = useState<EstadoFiltro>("");
  const [page, setPage] = useState(0);
  const qBuscado = useDebounce(q, 300);

  const filtros = useMemo(() => {
    const f: Record<string, unknown> = {};
    if (qBuscado) f.q = qBuscado;
    if (estado) f.estado = estado;
    f.page = page;
    return f;
  }, [qBuscado, estado, page]);

  const { data, isPending, isPlaceholderData, refetch } = useProyectos(filtros);
  const { data: ejemplos } = useProyectosEjemplo();

  const eliminar = useEliminarProyecto();
  const [crearAbierto, setCrearAbierto] = useState(false);
  const [duplicando, setDuplicando] = useState<ProyectoResponse | null>(null);
  const [marcandoId, setMarcandoId] = useState<string | null>(null);

  const manejarCambioBusqueda = (valor: string) => {
    setQ(valor);
    setPage(0);
  };

  const manejarCambioEstado = (valor: string) => {
    setEstado(valor as EstadoFiltro);
    setPage(0);
  };

  const limpiarFiltros = () => {
    setQ("");
    setEstado("");
    setPage(0);
  };

  // La última página se queda vacía al eliminar su único proyecto o cambiarle el estado con el filtro puesto.
  const paginaVacia = !!data && !data.contenido.length && data.totalElementos > 0;
  if (paginaVacia && !isPlaceholderData && page >= data.totalPaginas) {
    setPage(data.totalPaginas - 1);
  }

  if (isPending || paginaVacia) return <CargandoTabla />;
  if (!data)
    return (
      <ErrorDeCarga
        titulo="No se pudieron cargar los proyectos"
        onReintentar={() => void refetch()}
      />
    );

  const hayFiltros = q !== "" || estado !== "";

  if (!data.contenido.length) {
    return (
      <>
        {hayFiltros ? (
          <EstadoVacio
            titulo="Sin resultados"
            descripcion="Ningún proyecto coincide con la búsqueda."
            accion={
              <Button variant="outline" onClick={limpiarFiltros}>
                Limpiar filtros
              </Button>
            }
          />
        ) : (
          <>
            <EstadoVacio
              titulo="No hay proyectos"
              descripcion="Crea tu primer proyecto para empezar. Después podrás duplicarlo desde su menú ⋯."
              accion={
                <Button onClick={() => setCrearAbierto(true)}>
                  <PlusIcon /> Crear proyecto
                </Button>
              }
            />
            <ProyectosEjemplo titulo="O empieza con un proyecto de ejemplo" />
          </>
        )}
        <DialogoCrearProyecto abierto={crearAbierto} onClose={() => setCrearAbierto(false)} />
      </>
    );
  }

  const total = data.totalElementos;
  const marcando = data.contenido.find((p) => p.id === marcandoId);

  return (
    <>
      <EncabezadoPagina
        titulo="Proyectos"
        descripcion={`${total} ${total === 1 ? "proyecto" : "proyectos"}`}
        acciones={
          <>
            {/* Sin ejemplos publicados, el botón llevaría a una página vacía. */}
            {!!ejemplos?.length && (
              <Button variant="outline" asChild>
                <Link to="/proyectos-ejemplo">
                  <CopyIcon data-icon="inline-start" /> Proyectos de ejemplo
                </Link>
              </Button>
            )}
            <InputGroup className="w-64">
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput
                placeholder="Buscar proyecto…"
                aria-label="Buscar proyecto"
                value={q}
                onChange={(e) => manejarCambioBusqueda(e.target.value)}
              />
            </InputGroup>
            <Select value={estado} onValueChange={manejarCambioEstado}>
              <SelectTrigger aria-label="Filtrar por estado" className="w-36">
                {/* Radix trata "" como "sin selección": sin placeholder el trigger queda en blanco. */}
                <SelectValue placeholder="Todos" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="">Todos</SelectItem>
                  {Object.entries(ESTADOS_PROYECTO).map(([valor, etiqueta]) => (
                    <SelectItem key={valor} value={valor}>
                      {etiqueta}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <Button onClick={() => setCrearAbierto(true)}>
              <PlusIcon data-icon="inline-start" /> Nuevo proyecto
            </Button>
          </>
        }
      />

      <TarjetaTabla
        pie={
          <>
            <span>
              Mostrando {data.contenido.length} de {data.totalElementos}{" "}
              {data.totalElementos === 1 ? "proyecto" : "proyectos"}
            </span>
            {data.totalPaginas > 1 && (
              <Pagination className="mx-0 w-auto">
                <PaginationContent>
                  <PaginationItem>
                    <Button
                      variant="outline"
                      size="icon-sm"
                      aria-label="Página anterior"
                      disabled={data.page === 0}
                      onClick={() => setPage((p) => Math.max(0, p - 1))}
                    >
                      <ChevronLeftIcon />
                    </Button>
                  </PaginationItem>
                  <PaginationItem>
                    <Button
                      variant="outline"
                      size="icon-sm"
                      aria-label="Página siguiente"
                      disabled={data.page >= data.totalPaginas - 1}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      <ChevronRightIcon />
                    </Button>
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            )}
          </>
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-28">Código</TableHead>
              <TableHead>Nombre</TableHead>
              <TableHead className="w-36">Estado</TableHead>
              <TableHead className="w-40">Última modificación</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.contenido.map((p) => (
              <TableRow key={p.id} className="h-11">
                <TableCell className="font-mono text-xs text-muted-foreground">
                  {p.codigo}
                </TableCell>
                <TableCell className="whitespace-normal">
                  <span className="flex items-center gap-2">
                    <Link to={`/proyectos/${p.id}`} className="font-medium hover:underline">
                      {p.nombreProyecto}
                    </Link>
                    <InsigniaDisponibleParaCopiar proyecto={p} />
                  </span>
                </TableCell>
                <TableCell>
                  <ChipEstado estado={p.estado} />
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {p.updatedAt ? new Date(p.updatedAt).toLocaleDateString("es-EC") : "—"}
                </TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Acciones de ${p.nombreProyecto}`}
                      >
                        <MoreHorizontalIcon />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-auto">
                      <DropdownMenuItem onClick={() => navigate(`/proyectos/${p.id}`)}>
                        <ExternalLinkIcon /> Abrir
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setDuplicando(p)}>
                        <CopyPlusIcon /> Duplicar
                      </DropdownMenuItem>
                      <AccionDisponibleParaCopiar
                        proyecto={p}
                        onElegir={() => setMarcandoId(p.id)}
                      />
                      <DropdownMenuSeparator />
                      <OpcionesEstado proyecto={p} />
                      <DropdownMenuSeparator />
                      <AccionEliminarProyecto
                        proyecto={p}
                        onEliminar={() => eliminar.mutate(p.id)}
                      />
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TarjetaTabla>

      {duplicando && (
        <DialogoCopiarProyecto proyecto={duplicando} onClose={() => setDuplicando(null)} />
      )}

      {marcando && (
        <DialogoDisponibleParaCopiar proyecto={marcando} onClose={() => setMarcandoId(null)} />
      )}

      <DialogoCrearProyecto abierto={crearAbierto} onClose={() => setCrearAbierto(false)} />
    </>
  );
}
