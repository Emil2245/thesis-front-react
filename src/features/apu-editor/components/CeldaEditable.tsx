import {
  useState,
  useRef,
  useCallback,
  useId,
  useLayoutEffect,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { AlertCircleIcon } from "lucide-react";

/** Aspecto común de lo que se puede editar: un campo con borde. Lo calculado va sin él. */
export const CAMPO_EDITABLE =
  "h-7 w-full min-w-20 rounded-md border border-input bg-background px-2 text-right text-xs tabular-nums text-foreground";

/** La celda editable siguiente (o anterior) del mismo APU, en el orden en que se ven. */
function celdaVecina(desde: HTMLElement, paso: 1 | -1): HTMLElement | undefined {
  const rejilla = desde.closest("[data-rejilla-apu]") ?? document;
  const celdas = [...rejilla.querySelectorAll<HTMLElement>("[data-celda]")];
  return celdas[celdas.indexOf(desde) + paso];
}

interface CeldaEditableProps {
  value: string | null;
  /** Versión corta de `value` para mostrar y editar. Si el usuario no escribe,
   *  se confirma `value`, no este texto. */
  texto?: string;
  /** Aviso breve sobre el valor (p. ej. los decimales que `texto` no muestra). */
  ayuda?: string;
  onCommit: (v: string) => Promise<void>;
  editable: boolean;
  /** El precio es propio de la fila, no el del insumo: el borde lo distingue. */
  propio?: boolean;
  className?: string;
  /** Plan 074 §2 (corregido en verificación independiente §1): mensaje de
   *  validación del esquema o del servidor para ESTA celda. No se comparte con
   *  las celdas vecinas: editar cantidad no debe filtrar su mensaje a
   *  rendimiento/precioOverride. La celda lo anuncia como descripción accesible
   *  (`aria-describedby` / `aria-errormessage`), la pinta con el icono
   *  `AlertCircle` y `text-destructive`, y muestra el mensaje debajo. */
  mensajeError?: string;
}

export function CeldaEditable({
  value,
  texto,
  ayuda,
  onCommit,
  editable,
  propio = false,
  className,
  mensajeError,
}: CeldaEditableProps) {
  const [editando, setEditando] = useState(false);
  const [editVal, setEditVal] = useState("");
  const [modificado, setModificado] = useState(false);
  const [pendiente, setPendiente] = useState(false);
  const [error, setError] = useState(false);
  /** Lo último que se escribió: si no se pudo guardar, se sigue viendo y se puede corregir. */
  const [escrito, setEscrito] = useState<string | null>(null);
  const [motivoVisible, setMotivoVisible] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const guardandoRef = useRef<HTMLSpanElement>(null);
  const botonRef = useRef<HTMLButtonElement>(null);
  const seleccionarTodo = useRef(false);
  const saleDeLaRejilla = useRef(false);
  const reabrir = useRef(false);
  /** Se terminó con Enter o Escape: el foco sigue en la celda. */
  const conservarFoco = useRef(false);
  // ID estable por celda: la descripción accesible vive en un nodo que debe
  // estar montado SIEMPRE que `tieneErrorExterno` lo apunte (WAI-ARIA).
  // Renderizarlo sólo fuera de edición dejaba un id huérfano al abrir el input.
  const descripcionId = useId();

  const tieneErrorExterno = Boolean(mensajeError);
  const sinGuardar = pendiente || error || tieneErrorExterno ? escrito : null;
  const displayValue = (sinGuardar ?? texto ?? value) || "—";

  const iniciarEdicion = useCallback(() => {
    if (!editable || pendiente) return;
    saleDeLaRejilla.current = false;
    setEditVal(sinGuardar ?? texto ?? value ?? "");
    setModificado(sinGuardar !== null);
    setEditando(true);
    setError(false);
  }, [editable, pendiente, sinGuardar, texto, value]);

  // Antes de que el navegador siga: si el foco se quedara un momento sin dueño, el diálogo del APU
  // se lo llevaría.
  useLayoutEffect(() => {
    if (!editando) return;
    conservarFoco.current = false;
    inputRef.current?.focus();
    if (seleccionarTodo.current) inputRef.current?.select();
  }, [editando]);

  useLayoutEffect(() => {
    if (pendiente && conservarFoco.current) guardandoRef.current?.focus();
  }, [pendiente]);

  useLayoutEffect(() => {
    if (editando || pendiente) return;
    if (conservarFoco.current) {
      conservarFoco.current = false;
      botonRef.current?.focus();
    }
    // Se volvió con Mayús+Tab a una celda que aún se guardaba: se abre al terminar.
    if (!reabrir.current) return;
    reabrir.current = false;
    seleccionarTodo.current = true;
    iniciarEdicion();
  }, [editando, pendiente, iniciarEdicion]);

  const confirmar = useCallback(async () => {
    if (!editando || pendiente) return;
    setEditando(false);
    setPendiente(true);
    setEscrito(modificado ? editVal : null);
    setMotivoVisible(true);
    setError(false);
    try {
      await onCommit(modificado ? editVal : (value ?? ""));
    } catch {
      setError(true);
    } finally {
      // Si mientras tanto se fue a otra celda, el foco no vuelve.
      const sigueAqui =
        guardandoRef.current !== null && guardandoRef.current === document.activeElement;
      reabrir.current = sigueAqui && !conservarFoco.current;
      conservarFoco.current &&= sigueAqui;
      setPendiente(false);
    }
  }, [editando, pendiente, modificado, editVal, value, onCommit]);

  // Tab guarda, porque la celda pierde el foco, y abre la siguiente celda sin pasar por los botones
  // de la fila. En la primera y la última sigue el orden normal de la página.
  const alTabular = (event: KeyboardEvent<HTMLInputElement>) => {
    const vecina = celdaVecina(event.currentTarget, event.shiftKey ? -1 : 1);
    saleDeLaRejilla.current = !vecina;
    if (!vecina) return;
    event.preventDefault();
    vecina.focus();
    vecina.click();
  };

  const cancelar = useCallback(() => {
    setEditando(false);
    setEscrito(null);
    setError(false);
    // Confirmar lo que ya está guardado no envía nada y borra el error de la celda.
    if (tieneErrorExterno) void onCommit(value ?? "");
  }, [tieneErrorExterno, onCommit, value]);

  // Nodo de descripción accesible. Se monta mientras haya mensaje para que el
  // `aria-describedby`/`aria-errormessage` del botón y del input apunten a un
  // elemento real, tanto en reposo como durante la edición.
  // Con el motivo a la vista, ese elemento es el propio aviso.
  const nodoMensaje =
    mensajeError && !motivoVisible ? (
      <output id={descripcionId} className="sr-only">
        {mensajeError}
      </output>
    ) : null;

  // El motivo flota sobre la tabla: sale al fallar, se quita con un clic o Escape
  // y vuelve al pasar o enfocar la celda. No es un `Tooltip` porque abrir otro lo cerraría.
  const conMotivo = (campo: ReactNode) =>
    mensajeError ? (
      <Popover open={motivoVisible} onOpenChange={setMotivoVisible}>
        <PopoverAnchor
          asChild
          onFocus={() => setMotivoVisible(true)}
          onPointerEnter={() => setMotivoVisible(true)}
        >
          {campo}
        </PopoverAnchor>
        <PopoverContent
          id={descripcionId}
          role="tooltip"
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onFocusOutside={(event) => event.preventDefault()}
          className="pointer-events-none w-fit max-w-xs bg-destructive px-3 py-1.5 text-xs text-white"
        >
          <output>{mensajeError}</output>
        </PopoverContent>
      </Popover>
    ) : (
      campo
    );

  if (!editable) {
    return (
      <span className={cn("block", className)} title="Celda protegida">
        {displayValue}
      </span>
    );
  }

  if (pendiente) {
    return (
      <span
        ref={guardandoRef}
        data-celda
        tabIndex={-1}
        className={cn(
          CAMPO_EDITABLE,
          "flex items-center justify-end gap-1 text-muted-foreground italic",
          className,
        )}
      >
        {displayValue}
        <Spinner className="size-3" />
        {nodoMensaje}
      </span>
    );
  }

  if (editando) {
    return (
      <span className={cn("block w-full", className)}>
        {conMotivo(
          <Input
            ref={inputRef}
            data-celda
            data-celda-en-edicion
            value={editVal}
            onChange={(e) => {
              setEditVal(e.target.value);
              setModificado(true);
            }}
            onBlur={() => {
              // Quitar el campo mientras el foco va de camino haría que el diálogo se lo quedara.
              if (saleDeLaRejilla.current) setTimeout(confirmar);
              else void confirmar();
            }}
            onKeyDown={(e) => {
              conservarFoco.current = e.key === "Enter" || e.key === "Escape";
              if (e.key === "Enter") {
                // Sin esto, el mismo Enter pulsaría el botón que recibe el foco y reabriría la celda.
                e.preventDefault();
                void confirmar();
              }
              if (e.key === "Escape") cancelar();
              if (e.key === "Tab") alTabular(e);
            }}
            // El mensaje del servidor/esquema se sigue anunciando mientras se edita:
            // la invalidez del valor previo no se "cura" sólo por entrar a corregir.
            aria-invalid={tieneErrorExterno || undefined}
            aria-describedby={tieneErrorExterno ? descripcionId : undefined}
            aria-errormessage={tieneErrorExterno ? descripcionId : undefined}
            className={cn(CAMPO_EDITABLE, "md:text-xs")}
          />,
        )}
        {ayuda && <span className="block text-xs text-muted-foreground">{ayuda}</span>}
        {nodoMensaje}
      </span>
    );
  }

  // `aria-invalid` no se admite sobre `<button>` (WAI-ARIA 1.2); la invalidez
  // se anuncia vía el nodo de descripción accesible (sr-only) al que apunta
  // `aria-describedby`. El icono AlertCircle + el color `destructive` siguen
  // dando la pista visual a usuarios sin lector de pantalla.
  return (
    <span className={cn("block w-full", className)}>
      {conMotivo(
        <button
          ref={botonRef}
          type="button"
          data-celda
          title={ayuda}
          onClick={(e) => {
            // Con el teclado (sin clics de ratón) se selecciona todo, como al tabular a un campo.
            seleccionarTodo.current = e.detail === 0;
            iniciarEdicion();
          }}
          className={cn(
            CAMPO_EDITABLE,
            "block cursor-text transition-colors outline-none hover:border-ring focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
            propio && "border-advertencia",
            (error || tieneErrorExterno) && "border-destructive text-destructive",
          )}
          aria-label={`Editar valor ${displayValue}`}
          aria-describedby={tieneErrorExterno ? descripcionId : undefined}
        >
          {(error || tieneErrorExterno) && (
            <AlertCircleIcon className="mr-1 inline size-3 text-destructive" />
          )}
          {displayValue}
        </button>,
      )}
      {nodoMensaje}
    </span>
  );
}
