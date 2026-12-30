import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getApu } from "@/api/apus";
import { qk } from "@/api/queryKeys";
import { useReglaRedondeo } from "@/features/proyectos/hooks/useParametros";
import { formatearMoneda } from "@/lib/decimal";
import { decimalesDe } from "@/lib/redondeo";
import { cn } from "@/lib/utils";
import { EditorApu } from "./EditorApu";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";

export function DialogoEditarApu({
  apuId,
  proyectoId,
  presupuestoId,
  onClose,
  onRestaurarFoco,
}: {
  apuId: string;
  proyectoId: string;
  presupuestoId?: string;
  onClose: () => void;
  onRestaurarFoco?: () => void;
}) {
  const [estado, setEstado] = useState({ borrador: false, guardando: false });
  const [confirmar, setConfirmar] = useState(false);
  // La misma consulta que usa el editor: el total queda a la vista mientras se edita.
  const { data: apu } = useQuery({ queryKey: qk.apu(apuId), queryFn: () => getApu(apuId) });
  const regla = useReglaRedondeo(proyectoId);
  const hayManuales =
    apu?.secciones.some((s) => s.detalles.some((d) => d.insumoId && !d.precioHeredado)) ?? false;
  const solicitarCierre = () => {
    if (estado.guardando) return;
    if (estado.borrador) setConfirmar(true);
    else onClose();
  };
  return (
    <Dialog
      open
      onOpenChange={(abierto) => {
        if (!abierto) solicitarCierre();
      }}
    >
      <DialogContent
        onEscapeKeyDown={(event) => {
          // En una celda, Escape cancela esa edición; no cierra el diálogo.
          if (event.target instanceof Element && event.target.closest("[data-celda-en-edicion]")) {
            event.preventDefault();
          }
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestaurarFoco?.();
        }}
        showCloseButton={false}
        className="flex h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-[960px]"
      >
        <DialogHeader className="shrink-0 border-b px-4 py-2.5">
          <DialogTitle className="text-base">Editar APU</DialogTitle>
          <DialogDescription className="sr-only">
            Edita la composición sin salir del workspace.
          </DialogDescription>
        </DialogHeader>
        <div className="scrollbar-discreet min-h-0 flex-1 space-y-3 overflow-auto p-3 [&_.rounded-xl>div.border-b]:h-9 [&_.rounded-xl>div.border-b]:px-3 [&_table_th]:h-7">
          <EditorApu
            key={apuId}
            compact
            apuId={apuId}
            proyectoId={proyectoId}
            presupuestoId={presupuestoId}
            onEstadoCambio={setEstado}
          />
        </div>
        <footer className="flex shrink-0 items-center justify-between gap-3 border-t bg-muted/50 px-4 py-2">
          <output
            className={cn("text-xs text-muted-foreground", !estado.guardando && "max-sm:hidden")}
          >
            {estado.guardando
              ? "Guardando cambios…"
              : `Los campos con borde se guardan al salir o con Enter.${
                  hayManuales ? " Borde amarillo: precio manual, solo de este APU." : ""
                }`}
          </output>
          <div className="flex shrink-0 items-center gap-4">
            {apu && (
              <span className="flex items-baseline gap-2 text-sm">
                <span className="text-muted-foreground">Precio unitario</span>
                <span className="num text-base font-semibold">
                  {formatearMoneda(apu.precioUnitario, decimalesDe(regla, "precioUnitario"))}
                </span>
              </span>
            )}
            <Button
              size="sm"
              variant="outline"
              disabled={estado.guardando}
              onClick={solicitarCierre}
            >
              Cerrar
            </Button>
          </div>
        </footer>
        <AlertDialog open={confirmar} onOpenChange={setConfirmar}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Descartar cambios sin guardar?</AlertDialogTitle>
              <AlertDialogDescription>
                Se perderán los cambios del encabezado. Los valores ya guardados se conservarán.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Seguir editando</AlertDialogCancel>
              <AlertDialogAction onClick={onClose}>Descartar y cerrar</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
}
