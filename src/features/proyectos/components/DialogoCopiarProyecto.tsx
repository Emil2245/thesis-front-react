import { useId, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { TriangleAlertIcon } from "lucide-react";
import type { ContenidoCopia, ProyectoResponse } from "@/api/contract";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { esCopiaSinOriginal, useCopiarProyecto } from "../hooks/useCopiarProyecto";

const NOMBRE_MAX = 200;

/** Los firmantes solo pasan al duplicar un proyecto propio completo. */
const contenidosDe = (
  esEjemplo: boolean,
): { valor: ContenidoCopia; etiqueta: string; ayuda: string }[] => [
  {
    valor: "TODO",
    etiqueta: "Todo",
    ayuda: esEjemplo
      ? "Con cantidades, cronograma y todas las versiones."
      : "Con cantidades, cronograma, firmantes y todas las versiones.",
  },
  {
    valor: "ESTRUCTURA",
    etiqueta: "Solo estructura y precios",
    ayuda: `Capítulos, rubros, APU e insumos, con las cantidades en cero y sin cronograma${
      esEjemplo ? "" : " ni firmantes"
    }.`,
  },
];

/**
 * Copia un proyecto de ejemplo (`esEjemplo`) o duplica uno propio y, al terminar, abre la copia.
 * Se monta solo mientras está abierto.
 */
export function DialogoCopiarProyecto({
  proyecto,
  esEjemplo = false,
  onClose,
}: {
  proyecto: Pick<ProyectoResponse, "id" | "nombreProyecto">;
  esEjemplo?: boolean;
  onClose: () => void;
}) {
  const id = useId();
  const navigate = useNavigate();
  const copiar = useCopiarProyecto(esEjemplo);
  const original = proyecto.nombreProyecto;
  const [nombre, setNombre] = useState(
    esEjemplo ? original : `Copia de ${original}`.slice(0, NOMBRE_MAX).trimEnd(),
  );
  const [contenido, setContenido] = useState<ContenidoCopia>("TODO");
  // `isPending` llega en el siguiente render: dos pulsaciones seguidas crearían dos copias.
  const enviado = useRef(false);

  const enviar = (evento: FormEvent) => {
    evento.preventDefault();
    const elegido = nombre.trim();
    if (!elegido || enviado.current) return;
    enviado.current = true;
    copiar.mutate(
      {
        proyectoId: proyecto.id,
        // El nombre del original no tiene tope y el de la copia, sí: si no se cambia, no viaja.
        body: elegido === original.trim() ? { contenido } : { nombre: elegido, contenido },
      },
      {
        onSuccess: (copia) => {
          // Desde el resumen se llega al resumen de la copia: la página no se desmonta.
          onClose();
          navigate(`/proyectos/${copia.proyecto.id}`);
        },
        onError: (error) => {
          enviado.current = false;
          if (esCopiaSinOriginal(error)) onClose();
        },
      },
    );
  };

  const accion = esEjemplo ? "Crear mi copia" : "Duplicar";

  return (
    <Dialog open onOpenChange={(o) => !o && !copiar.isPending && onClose()}>
      <DialogContent className="sm:max-w-md" showCloseButton={!copiar.isPending}>
        <DialogHeader>
          <DialogTitle>{esEjemplo ? "Crear mi copia" : "Duplicar proyecto"}</DialogTitle>
          <DialogDescription>
            {esEjemplo
              ? "Los precios serán los vigentes de la base del sistema; un insumo que no esté en ella conserva el del ejemplo. El original no cambia."
              : "La copia conserva los precios de este proyecto. El original no cambia."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={enviar} className="flex flex-col gap-4">
          <Field>
            <Label htmlFor={`${id}-nombre`}>Nombre de la copia</Label>
            <Input
              id={`${id}-nombre`}
              value={nombre}
              maxLength={NOMBRE_MAX}
              readOnly={copiar.isPending}
              onChange={(e) => setNombre(e.target.value)}
              // oxlint-disable-next-line jsx-a11y/no-autofocus -- dialog primary input
              autoFocus
            />
          </Field>
          {/* Radios nativos: Intro envía el formulario y las flechas eligen, como en cualquier otro. */}
          <fieldset disabled={copiar.isPending} className="flex flex-col gap-2">
            <legend className="mb-2 font-medium">Qué se copia</legend>
            {contenidosDe(esEjemplo).map(({ valor, etiqueta, ayuda }) => (
              <label
                key={valor}
                className="flex items-start gap-3 rounded-lg border border-input p-3 transition-colors hover:bg-muted/50 has-checked:border-primary has-checked:bg-muted/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
              >
                <input
                  type="radio"
                  name={`${id}-contenido`}
                  value={valor}
                  checked={contenido === valor}
                  onChange={() => setContenido(valor)}
                  aria-labelledby={`${id}-${valor}`}
                  aria-describedby={`${id}-${valor}-ayuda`}
                  className="mt-0.5 size-4 shrink-0 accent-primary outline-none"
                />
                <span className="flex flex-col gap-0.5">
                  <span id={`${id}-${valor}`} className="font-medium">
                    {etiqueta}
                  </span>
                  <span id={`${id}-${valor}-ayuda`} className="text-muted-foreground">
                    {ayuda}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
          {esEjemplo && (
            <Alert role="note">
              <TriangleAlertIcon />
              <AlertDescription>
                Revisa cantidades y precios antes de usarla en una oferta.
              </AlertDescription>
            </Alert>
          )}
          <p aria-live="polite" className="sr-only">
            {copiar.isPending ? "Creando la copia" : ""}
          </p>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={copiar.isPending} onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={!nombre.trim() || copiar.isPending}>
              {copiar.isPending && <Spinner aria-hidden />}
              {copiar.isPending ? "Copiando…" : accion}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
