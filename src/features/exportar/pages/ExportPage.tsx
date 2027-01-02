import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { FileDown, AlertTriangle, Loader2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useValidacionExport,
  useExportar,
  usePreflightCronograma,
  usePreflightDocumento,
  type ContextoPreflightDocumento,
} from "../hooks/useExportar";
import { DocumentoPreflightError } from "@/api/client";
import { ApiError } from "@/api/problem";
import { toast } from "sonner";
import { EncabezadoPagina } from "@/components/comunes/EncabezadoPagina";
import { useProyectoActivoId, useVersionActiva } from "@/shell/contexto";
import { useCronograma } from "@/features/cronograma/hooks/useCronograma";
import { BloqueosCronograma } from "@/features/cronograma/components/BloqueosCronograma";
import type { DocumentoPreflightResponse, FormatoExportCronograma } from "@/api/contract";
import { mensajeDeError } from "@/lib/manejoErrores";
import { textoDeExportacion } from "@/lib/textosExportacion";
import { FaltaParaExportar } from "../components/FaltaParaExportar";
import { ListaRubros } from "../components/ListaRubros";

/** Las tres etiquetas en español; `mspdi` viaja como XML, no como `.mspdi`. */
const FORMATOS: { valor: FormatoExportCronograma; etiqueta: string }[] = [
  { valor: "xlsx", etiqueta: "Excel (.xlsx)" },
  { valor: "pdf", etiqueta: "PDF (.pdf)" },
  { valor: "mspdi", etiqueta: "MS Project (.xml)" },
];

const FALLO_DESCARGA = "No se pudo descargar el documento. Inténtalo de nuevo.";
const FALLO_COMPROBACION = "No se pudo comprobar la exportación. Inténtalo de nuevo.";

function Reintentar({ repetir, repitiendo }: { repetir: () => unknown; repitiendo: boolean }) {
  return (
    <Button
      size="sm"
      variant="outline"
      className="mt-2 flex text-foreground"
      disabled={repitiendo}
      onClick={(e) => {
        // El botón desaparece al repetir: el foco pasa al título de su documento.
        const tarjeta = e.currentTarget.closest("[data-slot=card]");
        tarjeta?.querySelector<HTMLElement>("[data-slot=card-title]")?.focus();
        void repetir();
      }}
    >
      Reintentar
    </Button>
  );
}

/** Feedback local identificado por el mismo contexto efectivo que el preflight. */
function DocumentoPresupuestario({
  documento,
  versionId,
  faltaPresupuesto,
  exportar,
}: {
  documento: "presupuesto" | "apus";
  versionId: string;
  /** Arriba ya sale qué rubros faltan: aquí no se repiten. */
  faltaPresupuesto: boolean;
  exportar: ReturnType<typeof useExportar>;
}) {
  const [formato, setFormato] = useState<"xlsx" | "pdf">("xlsx");
  const [orientacion, setOrientacion] = useState<"vertical" | "horizontal">("vertical");
  const [layout, setLayout] = useState<"pestanas" | "apilado">("pestanas");
  const contexto: ContextoPreflightDocumento =
    documento === "presupuesto"
      ? {
          presupuestoId: versionId,
          documento,
          opciones: formato === "pdf" ? { formato, orientacion } : { formato },
        }
      : {
          presupuestoId: versionId,
          documento,
          opciones: formato === "xlsx" ? { formato, layout } : { formato },
        };
  const consulta = usePreflightDocumento(contexto);
  const identidad = JSON.stringify([versionId, documento, contexto.opciones]);
  const [feedback, setFeedback] = useState<{
    identidad: string;
    mensaje?: string;
    preflight?: DocumentoPreflightResponse;
    actualizado?: number;
  }>();
  const actual = feedback?.identidad === identidad ? feedback : undefined;
  const directo =
    actual?.preflight &&
    (consulta.isFetching || consulta.isError || consulta.dataUpdatedAt <= (actual.actualizado ?? 0))
      ? actual.preflight
      : undefined;
  const preflight = directo ?? consulta.data;
  const habilitado =
    consulta.isSuccess &&
    !consulta.isFetching &&
    consulta.data?.exportable === true &&
    preflight?.exportable === true &&
    !exportar.descargando;
  const nombre = documento === "presupuesto" ? "presupuesto" : "APUs";
  const bloqueos = (preflight?.bloqueos ?? []).filter(
    (b) => !(faltaPresupuesto && b.rubros.length > 0),
  );

  const descargar = async () => {
    if (!habilitado) return;
    // El render del clic captura UUID, opciones y la invalidación lexical exacta.
    const invalidar = consulta.invalidar;
    const actualizado = consulta.dataUpdatedAt;
    setFeedback(undefined);
    try {
      if (contexto.documento === "presupuesto") {
        await exportar.exportarPrivado("presupuesto", versionId, contexto.opciones);
      } else {
        await exportar.exportarPrivado("apus", versionId, contexto.opciones);
      }
    } catch (error) {
      if (error instanceof DocumentoPreflightError) {
        const recibido = error.preflight;
        const opcionesEsperadas = contexto.opciones;
        const coincide =
          recibido.presupuestoId === versionId &&
          recibido.documento === documento &&
          recibido.formato === formato &&
          JSON.stringify(recibido.opciones) ===
            JSON.stringify(
              documento === "presupuesto" && opcionesEsperadas.formato === "pdf"
                ? { orientacion: opcionesEsperadas.orientacion }
                : documento === "apus" && opcionesEsperadas.formato === "xlsx"
                  ? { layout: opcionesEsperadas.layout }
                  : {},
            );
        // Bloquear antes de refrescar: un éxito antiguo en caché no autoriza otro clic.
        setFeedback({
          identidad,
          actualizado,
          ...(coincide ? { preflight: recibido } : { mensaje: FALLO_DESCARGA }),
        });
        await invalidar();
      } else {
        setFeedback({
          identidad,
          mensaje: mensajeDeError(error, FALLO_DESCARGA),
        });
        if (error instanceof ApiError && error.status === 409) await invalidar();
      }
    }
  };

  return (
    <Card className="shrink-0 min-w-0 break-words">
      <CardHeader>
        <CardTitle tabIndex={-1}>
          {documento === "presupuesto" ? "Presupuesto" : "APUs referenciados"}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2 max-w-xs">
          <Label htmlFor={`formato-${documento}`}>Formato de {nombre}</Label>
          <Select
            value={formato}
            onValueChange={(valor: "xlsx" | "pdf") => {
              setFormato(valor);
              setOrientacion("vertical");
              setLayout("pestanas");
              setFeedback(undefined);
            }}
          >
            <SelectTrigger id={`formato-${documento}`} aria-label={`Formato de ${nombre}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="xlsx">Excel (.xlsx)</SelectItem>
                <SelectItem value="pdf">PDF (.pdf)</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        {documento === "presupuesto" && formato === "pdf" && (
          <div className="space-y-2 max-w-xs">
            <Label htmlFor="orientacion-presupuesto">Orientación del PDF A4</Label>
            <Select
              value={orientacion}
              onValueChange={(valor: "vertical" | "horizontal") => setOrientacion(valor)}
            >
              <SelectTrigger id="orientacion-presupuesto" aria-label="Orientación del PDF A4">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="vertical">Vertical</SelectItem>
                  <SelectItem value="horizontal">Horizontal</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        )}
        {documento === "apus" && formato === "xlsx" && (
          <div className="space-y-2 max-w-xs">
            <Label htmlFor="layout-apus">Organización de APUs</Label>
            <Select
              value={layout}
              onValueChange={(valor: "pestanas" | "apilado") => setLayout(valor)}
            >
              <SelectTrigger id="layout-apus" aria-label="Organización de APUs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="pestanas">Pestañas</SelectItem>
                  <SelectItem value="apilado">Apilado</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        )}
        {bloqueos.length > 0 ? (
          <Alert variant="destructive">
            <AlertTriangle className="size-4" />
            <AlertTitle className="min-w-0 [overflow-wrap:anywhere]">
              No se puede descargar {nombre}
            </AlertTitle>
            <AlertDescription className="min-w-0 [overflow-wrap:anywhere] space-y-2 mt-2">
              {bloqueos.map((bloqueo) => (
                <div key={bloqueo.codigo}>
                  <p>{textoDeExportacion(bloqueo.codigo, bloqueo.mensaje)}</p>
                  <ListaRubros rubros={bloqueo.rubros} />
                </div>
              ))}
            </AlertDescription>
          </Alert>
        ) : preflight?.exportable === false ? (
          <p className="text-sm text-muted-foreground">
            Para descargar, completa lo que falta arriba.
          </p>
        ) : null}
        {preflight?.warnings.length ? (
          <Alert className="bg-advertencia/15 text-advertencia-texto border-advertencia/30">
            <AlertTriangle className="size-4" />
            <AlertTitle className="min-w-0 [overflow-wrap:anywhere]">Avisos de {nombre}</AlertTitle>
            <AlertDescription className="min-w-0 [overflow-wrap:anywhere] space-y-2 mt-2 text-advertencia-texto">
              {preflight.warnings.map((warning) => (
                <div key={warning.codigo}>
                  <p>{textoDeExportacion(warning.codigo, warning.mensaje)}</p>
                  <ListaRubros rubros={warning.rubros} />
                </div>
              ))}
            </AlertDescription>
          </Alert>
        ) : null}
        {(consulta.isError || actual?.mensaje) && (
          <Alert variant="destructive">
            <AlertTriangle className="size-4" />
            <AlertTitle className="min-w-0 [overflow-wrap:anywhere]">
              Error al exportar {nombre}
            </AlertTitle>
            <AlertDescription className="min-w-0 [overflow-wrap:anywhere]">
              {actual?.mensaje ?? mensajeDeError(consulta.error, FALLO_COMPROBACION)}
              {/* Sin comprobar no se puede descargar: se ofrece repetirlo sin recargar la página. */}
              {consulta.isError && (
                <Reintentar repetir={consulta.refetch} repitiendo={consulta.isFetching} />
              )}
            </AlertDescription>
          </Alert>
        )}
        <Button size="sm" onClick={descargar} disabled={!habilitado}>
          {exportar.descargando ? (
            <Loader2 className="size-3.5 animate-spin mr-1" />
          ) : (
            <FileDown className="size-3.5 mr-1" />
          )}
          Descargar {nombre}
        </Button>
      </CardContent>
    </Card>
  );
}

/** Los documentos conservan sus gates independientes y la versión seleccionada. */
export function ExportPage() {
  const { presupuestoId, activa, isPending: versionPendiente } = useVersionActiva();
  const versionId = presupuestoId ?? "";

  const { data: validacion, isLoading: valLoading } = useValidacionExport(versionId);
  const exportar = useExportar();
  const { descargarCronograma } = exportar;
  const [descargando, setDescargando] = useState(false);

  const [formato, setFormato] = useState<FormatoExportCronograma>("xlsx");
  const [papel, setPapel] = useState<"a4" | "a3">("a4");
  // `null` es «no hay cronograma»; sus actividades dan nombre a las que el preflight señala por id.
  const { data: cronograma, isLoading: cronogramaLoading } = useCronograma(versionId);
  const sinCronograma = cronograma === null;
  const {
    data: preflight,
    isLoading: preflightLoading,
    error: errorPreflight,
    isFetching: comprobandoCronograma,
    refetch: comprobarCronograma,
  } = usePreflightCronograma(cronogramaLoading || sinCronograma ? "" : versionId, formato);
  const [descargandoCronograma, setDescargandoCronograma] = useState(false);
  const proyectoId = useProyectoActivoId();
  const { search } = useLocation();

  // Con la query deshabilitada por falta de id, `validacion` y `preflight` son
  // `undefined` y sus guardas evalúan a «habilitado». Lo que tiene que bloquear
  // el botón es la ausencia del id, no el resultado de una query que no corrió.
  const sinVersion = !versionId;
  // Se espera al cronograma: si no hay, los rubros sin actividad son todos y no se cuentan.
  const faltaPresupuesto = validacion?.exportable === false && !cronogramaLoading;

  const handleExport = async () => {
    setDescargando(true);
    try {
      await exportar.exportarPrivado("especificaciones-tecnicas", versionId, { formato: "docx" });
    } catch (e) {
      // El 400 sin especificaciones trae en `mensaje` qué falta; el genérico no lo decía.
      toast.error(mensajeDeError(e, "Error al descargar"));
    } finally {
      setDescargando(false);
    }
  };

  const handleExportCronograma = async () => {
    setDescargandoCronograma(true);
    await descargarCronograma(versionId, formato, formato === "pdf" ? papel : undefined);
    setDescargandoCronograma(false);
  };

  return (
    <>
      <EncabezadoPagina
        titulo="Exportar"
        descripcion={
          activa
            ? `Descarga documentos de la versión ${activa.version}${
                activa.esVigente ? " (vigente)" : ""
              }`
            : "Descarga documentos del presupuesto"
        }
      />

      {!versionPendiente && sinVersion && (
        <Alert>
          <AlertTriangle className="size-4" />
          <AlertTitle>Sin versión de presupuesto</AlertTitle>
          <AlertDescription>
            Este proyecto todavía no tiene ninguna versión de presupuesto, así que no hay nada que
            exportar.
          </AlertDescription>
        </Alert>
      )}

      {valLoading && (
        <div className="flex justify-center py-8">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </div>
      )}

      {faltaPresupuesto && (
        <FaltaParaExportar
          validacion={validacion}
          sinCronograma={sinCronograma}
          proyectoId={proyectoId}
        />
      )}

      <Card className="shrink-0 min-w-0">
        <CardHeader>
          <CardTitle>Documentos disponibles</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2">
              <FileDown className="size-4 text-muted-foreground" />
              <div>
                <p className="font-medium">Especificaciones técnicas (DOCX)</p>
                <p className="text-sm text-muted-foreground">
                  Pliego de especificaciones del proyecto
                </p>
              </div>
            </div>
            <Button
              size="sm"
              onClick={handleExport}
              disabled={
                sinVersion || descargando || (!validacion?.exportable && validacion !== undefined)
              }
            >
              {descargando ? (
                <Loader2 className="size-3.5 animate-spin mr-1" />
              ) : (
                <FileDown className="size-3.5 mr-1" />
              )}
              Descargar
            </Button>
          </div>
        </CardContent>
      </Card>

      {(["presupuesto", "apus"] as const).map((documento) => (
        <DocumentoPresupuestario
          key={documento}
          documento={documento}
          versionId={versionId}
          // Mientras se comprueba, tampoco: la lista saldría aquí y luego saltaría arriba.
          faltaPresupuesto={valLoading || validacion?.exportable === false}
          exportar={exportar}
        />
      ))}

      <Card className="shrink-0 min-w-0">
        <CardHeader>
          <CardTitle tabIndex={-1}>Cronograma valorizado</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2 max-w-xs">
            <Label htmlFor="formato-cronograma">Formato</Label>
            <Select
              value={formato}
              onValueChange={(v: FormatoExportCronograma) => {
                setFormato(v);
                setPapel("a4");
              }}
            >
              <SelectTrigger id="formato-cronograma" aria-label="Formato">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {FORMATOS.map((f) => (
                    <SelectItem key={f.valor} value={f.valor}>
                      {f.etiqueta}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          {formato === "pdf" && (
            <div className="space-y-2 max-w-xs">
              <Label htmlFor="papel-cronograma">Papel del PDF de cronograma</Label>
              <Select value={papel} onValueChange={(valor: "a4" | "a3") => setPapel(valor)}>
                <SelectTrigger id="papel-cronograma" aria-label="Papel del PDF de cronograma">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="a4">A4 horizontal</SelectItem>
                    <SelectItem value="a3">A3 horizontal</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          )}

          {sinCronograma && (
            <p className="text-sm text-muted-foreground">
              Este presupuesto todavía no tiene cronograma.{" "}
              <Link
                to={`/proyectos/${proyectoId}/cronograma${search}`}
                className="font-medium text-foreground underline underline-offset-2"
              >
                Crear el cronograma
              </Link>
            </p>
          )}

          {/* No bloquea el botón: el servidor lo comprueba otra vez al descargar. */}
          {errorPreflight && (
            <Alert variant="destructive">
              <AlertTriangle className="size-4" />
              <AlertTitle>No se pudo comprobar el cronograma</AlertTitle>
              <AlertDescription>
                {mensajeDeError(errorPreflight, FALLO_COMPROBACION)}
                <Reintentar repetir={comprobarCronograma} repitiendo={comprobandoCronograma} />
              </AlertDescription>
            </Alert>
          )}

          {preflight && !preflight.exportable && (
            <Alert variant="destructive">
              <AlertTriangle className="size-4" />
              <AlertTitle>El cronograma no puede exportarse en este formato</AlertTitle>
              <AlertDescription className="mt-2 space-y-2">
                <BloqueosCronograma
                  bloqueos={preflight.bloqueos}
                  actividades={cronograma?.actividades ?? []}
                />
                {proyectoId && (
                  <Link
                    to={`/proyectos/${proyectoId}/cronograma${search}`}
                    className="inline-block font-medium underline underline-offset-2"
                  >
                    Abrir el cronograma
                  </Link>
                )}
              </AlertDescription>
            </Alert>
          )}

          {/* Un warning avisa pero no bloquea: el botón sigue habilitado. */}
          {preflight && preflight.warnings.length > 0 && (
            <Alert className="bg-advertencia/15 text-advertencia-texto border-advertencia/30">
              <AlertTriangle className="size-4" />
              <AlertTitle>Avisos</AlertTitle>
              <AlertDescription className="mt-2 text-advertencia-texto">
                <ul className="list-disc list-inside">
                  {preflight.warnings.map((w) => (
                    <li key={w.codigo}>{textoDeExportacion(w.codigo, w.detalle)}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}

          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2">
              <FileDown className="size-4 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                Cronograma de avance valorizado del presupuesto
              </p>
            </div>
            <Button
              size="sm"
              onClick={handleExportCronograma}
              disabled={
                sinVersion ||
                descargandoCronograma ||
                cronogramaLoading ||
                sinCronograma ||
                preflightLoading ||
                preflight?.exportable === false
              }
            >
              {descargandoCronograma ? (
                <Loader2 className="size-3.5 animate-spin mr-1" />
              ) : (
                <FileDown className="size-3.5 mr-1" />
              )}
              Descargar cronograma
            </Button>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
