import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useVersionActiva, useProyectoActivoId } from "@/shell/contexto";
import { useApus, useEliminarApu, useDuplicarApu } from "../hooks/useApus";
import { DialogoNuevoApu } from "../components/DialogoNuevoApu";
import { CargandoTabla } from "@/components/comunes/CargandoTabla";
import { EstadoVacio } from "@/components/comunes/EstadoVacio";
import { ConfirmarDestructivo } from "@/components/comunes/ConfirmarDestructivo";
import { EncabezadoPagina } from "@/components/comunes/EncabezadoPagina";
import { TarjetaTabla } from "@/components/comunes/TarjetaTabla";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  PlusIcon,
  MoreHorizontalIcon,
  ExternalLinkIcon,
  CopyIcon,
  Trash2Icon,
  SearchIcon,
  LinkIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "lucide-react";
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination";
import { formatearMoneda } from "@/lib/decimal";
import { decimalesDe } from "@/lib/redondeo";
import { useReglaRedondeo } from "@/features/proyectos/hooks/useParametros";
import { toast } from "sonner";
import { ApiError } from "@/api/problem";
import { notificarError } from "@/lib/manejoErrores";

export function ListaApusPage() {
  // La versión la manda el selector de la barra superior; el id de ruta es del
  // proyecto y solo se usa para las URLs de navegación.
  const proyectoId = useProyectoActivoId();
  const regla = useReglaRedondeo(proyectoId);
  const { presupuestoId: versionActiva } = useVersionActiva();
  const presupuestoId = versionActiva ?? "";
  const navigate = useNavigate();

  const [q, setQ] = useState("");
  // La página se recuerda junto a su versión: al cambiar de versión en la barra
  // superior se vuelve a la primera.
  const [pagina, setPagina] = useState({ presupuestoId, page: 0 });
  const page = pagina.presupuestoId === presupuestoId ? pagina.page : 0;
  const setPage = (nueva: number) => setPagina({ presupuestoId, page: nueva });
  const [crearAbierto, setCrearAbierto] = useState(false);

  const filtros: Record<string, unknown> = { page };
  if (q) filtros.q = q;

  const { data, isPending } = useApus(presupuestoId, filtros);
  const eliminar = useEliminarApu(presupuestoId);
  const duplicar = useDuplicarApu(presupuestoId);

  const manejarEliminar = async (apuId: string) => {
    try {
      await eliminar.mutateAsync(apuId);
      if (page > 0 && data?.contenido.length === 1) setPage(page - 1);
    } catch (e) {
      if (e instanceof ApiError && e.is("apu-referenciado")) {
        toast.error(
          `No se puede eliminar: el APU está referenciado por otros elementos del presupuesto.`,
        );
      } else {
        notificarError(e, "Error al eliminar el APU");
      }
    }
  };

  if (!presupuestoId) {
    return (
      <EstadoVacio
        titulo="Sin versión seleccionada"
        descripcion="Elige una versión en la barra superior para ver sus APUs."
      />
    );
  }

  if (isPending) return <CargandoTabla />;

  return (
    <>
      <EncabezadoPagina
        titulo="APUs"
        acciones={
          <Button onClick={() => setCrearAbierto(true)}>
            <PlusIcon data-icon="inline-start" /> Nuevo APU
          </Button>
        }
      />

      <div className="relative">
        <SearchIcon className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="pl-8"
          placeholder="Buscar por código o descripción…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(0);
          }}
        />
      </div>

      {!data?.contenido.length ? (
        <EstadoVacio
          titulo="No hay APUs"
          descripcion="Crea el primer APU para empezar."
          accion={
            <Button onClick={() => setCrearAbierto(true)}>
              <PlusIcon data-icon="inline-start" /> Crear APU
            </Button>
          }
        />
      ) : (
        <TarjetaTabla
          pie={
            <>
              <span>
                Mostrando {data.contenido.length} de {data.totalElementos} APUs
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
                        onClick={() => setPage(data.page - 1)}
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
                        onClick={() => setPage(data.page + 1)}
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
                <TableHead>Código</TableHead>
                <TableHead>Descripción</TableHead>
                <TableHead>Unidad</TableHead>
                <TableHead className="num">CD</TableHead>
                <TableHead className="num">Precio unitario</TableHead>
                <TableHead />
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.contenido.map((apu) => (
                <TableRow key={apu.id}>
                  <TableCell className="font-mono text-xs">{apu.codigo}</TableCell>
                  <TableCell>
                    <Link
                      to={`/proyectos/${proyectoId}/apus/${apu.id}`}
                      className="text-primary underline"
                    >
                      {apu.descripcion}
                    </Link>
                  </TableCell>
                  <TableCell>{apu.unidad}</TableCell>
                  <TableCell className="num">
                    {formatearMoneda(apu.costoDirecto, decimalesDe(regla, "costoDirecto"))}
                  </TableCell>
                  <TableCell className="num">
                    {formatearMoneda(apu.precioUnitario, decimalesDe(regla, "precioUnitario"))}
                  </TableCell>
                  <TableCell>
                    {apu.vinculado && <LinkIcon className="size-3 text-muted-foreground" />}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" aria-label="Acciones del APU">
                          <MoreHorizontalIcon />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => navigate(`/proyectos/${proyectoId}/apus/${apu.id}`)}
                        >
                          <ExternalLinkIcon /> Abrir
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => duplicar.mutate(apu.id)}>
                          <CopyIcon /> Duplicar
                        </DropdownMenuItem>
                        {!apu.vinculado && (
                          <ConfirmarDestructivo
                            titulo="Eliminar APU"
                            descripcion={`¿Eliminar "${apu.descripcion}"? Esta acción no se puede deshacer.`}
                            textoConfirmar="Eliminar"
                            onConfirmar={() => manejarEliminar(apu.id)}
                          >
                            <DropdownMenuItem
                              className="text-destructive"
                              onSelect={(e) => e.preventDefault()}
                            >
                              <Trash2Icon /> Eliminar
                            </DropdownMenuItem>
                          </ConfirmarDestructivo>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TarjetaTabla>
      )}

      <DialogoNuevoApu
        abierto={crearAbierto}
        onClose={() => setCrearAbierto(false)}
        presupuestoId={presupuestoId}
        proyectoId={proyectoId ?? ""}
        onCreate={(apuId) => {
          setCrearAbierto(false);
          navigate(`/proyectos/${proyectoId}/apus/${apuId}`);
        }}
      />
    </>
  );
}
