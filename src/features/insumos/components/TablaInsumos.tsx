import { useState, useMemo } from "react";
import {
  useTable,
  tableFeatures,
  rowSortingFeature,
  createSortedRowModel,
  sortFns,
  metaHelper,
  createColumnHelper,
  flexRender,
  type SortingState,
} from "@tanstack/react-table";
import { useInsumosDeDestino } from "../hooks/useInsumos";
import { useEliminarInsumo } from "../hooks/useInsumoMutaciones";
import { destinoProyecto, type DestinoInsumos } from "../destino";
import { BadgeDesactualizado } from "./BadgeDesactualizado";
import { DialogoInsumo } from "./DialogoInsumo";
import { DialogoUsoInsumo } from "./DialogoUsoInsumo";
import { AsistenteImportCsv } from "./AsistenteImportCsv";
import { DialogoCopiarBase } from "./DialogoCopiarBase";
import { CargandoTabla } from "@/components/comunes/CargandoTabla";
import { EstadoVacio } from "@/components/comunes/EstadoVacio";
import { ConfirmarDestructivo } from "@/components/comunes/ConfirmarDestructivo";
import { Moneda } from "@/components/comunes/Moneda";
import { TarjetaTabla } from "@/components/comunes/TarjetaTabla";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  MoreHorizontalIcon,
  PlusIcon,
  FileUpIcon,
  CopyIcon,
  EditIcon,
  EyeIcon,
  Trash2Icon,
  SearchIcon,
} from "lucide-react";
import type { InsumoResponse } from "@/api/contract";
import { ESCALA_DINERO } from "@/lib/decimal";
import { notificarError } from "@/lib/manejoErrores";

type MetaColumna = { align?: "left" | "right" };

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns,
  columnMeta: metaHelper<MetaColumna>(),
});

const TIPO_TABS = [
  { value: "", label: "Todos" },
  { value: "MATERIAL", label: "Materiales" },
  { value: "MANO_OBRA", label: "Mano de obra" },
  { value: "EQUIPO", label: "Equipo" },
  { value: "TRANSPORTE", label: "Transporte" },
];

const SIN_FILAS: InsumoResponse[] = [];

const columnHelper = createColumnHelper<typeof features, InsumoResponse>();

/**
 * Tabla de insumos de cualquier base. Con `proyectoId` es el catálogo del
 * proyecto y añade lo que sólo existe ahí: «Ver uso» (usos en sus APUs) y
 * «Copiar base». Con `destino` trabaja sobre una base personal o central;
 * `soloLectura` quita alta, importación, edición y borrado (bases de sistema
 * vistas por un usuario).
 */
export function TablaInsumos({
  proyectoId,
  destino: destinoExplicito,
  soloLectura = false,
}: {
  proyectoId?: string;
  destino?: DestinoInsumos;
  soloLectura?: boolean;
}) {
  const destino = destinoExplicito ?? destinoProyecto(proyectoId ?? "");
  const [tipo, setTipo] = useState("");
  const [q, setQ] = useState("");
  const [soloDesactualizados, setSoloDesactualizados] = useState(false);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [page, setPage] = useState(0);

  const [dialogoAbierto, setDialogoAbierto] = useState(false);
  const [insumoEditar, setInsumoEditar] = useState<InsumoResponse | undefined>(undefined);
  const [importAbierto, setImportAbierto] = useState(false);
  const [copiarAbierto, setCopiarAbierto] = useState(false);
  const [usoDialogo, setUsoDialogo] = useState<{ abierto: boolean; insumoId: string }>({
    abierto: false,
    insumoId: "",
  });

  const filtros = useMemo(() => {
    const f: Record<string, unknown> = {};
    if (tipo) f.tipo = tipo;
    if (q) f.q = q;
    if (soloDesactualizados) f.desactualizados = true;
    f.page = page;
    return f;
  }, [tipo, q, soloDesactualizados, page]);

  const { data, isPending } = useInsumosDeDestino(destino, filtros);
  const hayFiltros = q !== "" || tipo !== "" || soloDesactualizados;
  const eliminar = useEliminarInsumo(destino);

  const columns = useMemo(() => {
    const base = columnHelper.columns([
      columnHelper.accessor("codigo", {
        header: "Código",
        cell: (info) => <span className="font-mono text-xs">{info.getValue()}</span>,
      }),
      columnHelper.accessor("descripcion", {
        header: "Descripción",
      }),
      columnHelper.accessor("tipo", {
        header: "Tipo",
        cell: (info) => <Badge variant="outline">{info.getValue()}</Badge>,
      }),
      columnHelper.accessor("unidad", {
        header: "Unidad",
      }),
      columnHelper.accessor("precioUnitario", {
        header: "Precio",
        // Uno importado puede traer hasta 6 decimales: 6.125 no es 6.13.
        cell: (info) => <Moneda valor={info.getValue()} dp={{ min: 2, max: ESCALA_DINERO }} />,
        meta: { align: "right" },
      }),
      columnHelper.accessor("desactualizado", {
        header: "",
        cell: (info) => <BadgeDesactualizado insumo={info.row.original} />,
      }),
      // Sin columna "Fuente": InsumoResponse no trae `fuente`; es de
      // InsumoBusquedaResponse, el DTO del selector. Pintaba siempre "Local".
    ]);
    if (soloLectura) return base;
    return columnHelper.columns([
      ...base,
      columnHelper.display({
        id: "acciones",
        header: "",
        cell: (info) => {
          const insumo = info.row.original;
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Acciones de ${insumo.descripcion}`}
                >
                  <MoreHorizontalIcon />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={() => {
                    setInsumoEditar(insumo);
                    setDialogoAbierto(true);
                  }}
                >
                  <EditIcon /> Editar
                </DropdownMenuItem>
                {proyectoId && (
                  <DropdownMenuItem
                    onClick={() =>
                      setUsoDialogo({
                        abierto: true,
                        insumoId: insumo.id,
                      })
                    }
                  >
                    <EyeIcon /> Ver uso
                  </DropdownMenuItem>
                )}
                <ConfirmarDestructivo
                  titulo="Eliminar insumo"
                  descripcion={`¿Eliminar "${insumo.codigo}"?`}
                  textoConfirmar="Eliminar"
                  onConfirmar={async () => {
                    try {
                      await eliminar.mutateAsync(insumo.id);
                    } catch (err) {
                      // 409 `insumo-en-uso`: el motivo —incluido el número de
                      // APUs— viene ya en `mensaje`. La lista de usos no viaja
                      // en el error; está en `GET /insumos/{id}/usos`, detrás
                      // de «Ver uso».
                      notificarError(err, "No se pudo eliminar el insumo");
                    }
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
          );
        },
      }),
    ]);
  }, [eliminar, proyectoId, soloLectura]);

  const table = useTable({
    features,
    data: data?.contenido ?? SIN_FILAS,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
  });

  const handleNuevo = () => {
    setInsumoEditar(undefined);
    setDialogoAbierto(true);
  };

  const handleCloseDialogo = () => {
    setDialogoAbierto(false);
    setInsumoEditar(undefined);
  };

  return (
    <div className="space-y-4">
      <Tabs
        value={tipo}
        onValueChange={(v) => {
          setTipo(v);
          setPage(0);
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList className="max-w-full justify-start overflow-x-auto">
            {TIPO_TABS.map((t) => (
              <TabsTrigger key={t.value} value={t.value}>
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>

          {!soloLectura && (
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" onClick={handleNuevo}>
                <PlusIcon /> Nuevo
              </Button>
              <Button size="sm" variant="outline" onClick={() => setImportAbierto(true)}>
                <FileUpIcon /> Importar CSV
              </Button>
              {proyectoId && (
                <Button size="sm" variant="outline" onClick={() => setCopiarAbierto(true)}>
                  <CopyIcon /> Copiar base
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="relative min-w-56 flex-1">
            <SearchIcon className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar insumos…"
              className="pl-8"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(0);
              }}
            />
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="solo-desact"
              checked={soloDesactualizados}
              onCheckedChange={(v) => {
                setSoloDesactualizados(!!v);
                setPage(0);
              }}
            />
            <Label htmlFor="solo-desact" className="text-sm whitespace-nowrap">
              Solo desactualizados
            </Label>
          </div>
        </div>

        <TabsContent value={tipo} className="mt-0">
          {isPending ? (
            <CargandoTabla />
          ) : !data?.contenido.length ? (
            <EstadoVacio
              titulo="No hay insumos"
              descripcion={
                hayFiltros
                  ? "No se encontraron insumos con esos filtros."
                  : soloLectura
                    ? "Esta base todavía no tiene insumos."
                    : proyectoId
                      ? "Copia una base para empezar con sus insumos y precios, o crea el primero."
                      : "Agrega tu primer insumo para empezar."
              }
              accion={
                !hayFiltros && !soloLectura ? (
                  <div className="flex flex-wrap justify-center gap-2">
                    {proyectoId && (
                      <Button onClick={() => setCopiarAbierto(true)}>
                        <CopyIcon /> Copiar una base
                      </Button>
                    )}
                    <Button variant={proyectoId ? "outline" : "default"} onClick={handleNuevo}>
                      <PlusIcon /> Nuevo insumo
                    </Button>
                  </div>
                ) : undefined
              }
            />
          ) : (
            <TarjetaTabla
              pie={
                data.totalPaginas > 1 ? (
                  <span>
                    Página {data.page + 1} de {data.totalPaginas} ({data.totalElementos} total)
                  </span>
                ) : undefined
              }
            >
              <Table>
                <TableHeader>
                  {table.getHeaderGroups().map((hg) => (
                    <TableRow key={hg.id}>
                      {hg.headers.map((h) => (
                        <TableHead
                          key={h.id}
                          scope="col"
                          className={h.column.columnDef.meta?.align === "right" ? "text-right" : ""}
                        >
                          {h.isPlaceholder
                            ? null
                            : flexRender(h.column.columnDef.header, h.getContext())}
                        </TableHead>
                      ))}
                    </TableRow>
                  ))}
                </TableHeader>
                <TableBody>
                  {table.getRowModel().rows.map((row) => (
                    <TableRow key={row.id}>
                      {row.getAllCells().map((cell) => (
                        <TableCell
                          key={cell.id}
                          className={
                            cell.column.columnDef.meta?.align === "right"
                              ? "text-right tabular-nums"
                              : ""
                          }
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {data.totalPaginas > 1 && (
                <div className="flex items-center justify-end gap-2 border-t px-4 py-2.5">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                  >
                    Anterior
                  </Button>
                  <Select value={String(page)} onValueChange={(v) => setPage(Number(v))}>
                    <SelectTrigger className="w-20">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: data.totalPaginas }, (_, i) => (
                        <SelectItem key={i} value={String(i)}>
                          {i + 1}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= data.totalPaginas - 1}
                    onClick={() => setPage((p) => Math.min(data.totalPaginas - 1, p + 1))}
                  >
                    Siguiente
                  </Button>
                </div>
              )}
            </TarjetaTabla>
          )}
        </TabsContent>
      </Tabs>

      <DialogoInsumo
        abierto={dialogoAbierto}
        onClose={handleCloseDialogo}
        destino={destino}
        insumo={insumoEditar}
      />

      {proyectoId && (
        <DialogoUsoInsumo
          abierto={usoDialogo.abierto}
          onClose={() => setUsoDialogo({ abierto: false, insumoId: "" })}
          proyectoId={proyectoId}
          insumoId={usoDialogo.insumoId}
        />
      )}

      {/* Se monta al abrirlo: así no enseña el archivo ni el resultado de la vez anterior. */}
      {importAbierto && (
        <AsistenteImportCsv abierto onClose={() => setImportAbierto(false)} destino={destino} />
      )}

      {proyectoId && (
        <DialogoCopiarBase
          abierto={copiarAbierto}
          onClose={() => setCopiarAbierto(false)}
          proyectoId={proyectoId}
        />
      )}
    </div>
  );
}
