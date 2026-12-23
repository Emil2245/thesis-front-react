import { useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { TriangleAlertIcon } from "lucide-react";
import type { ProyectoEjemploResponse } from "@/api/contract";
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
import { esEjemploRetirado, useCopiarEjemplo } from "../hooks/useProyectosEjemplo";

/** Pide el nombre de la copia y, al terminar, la abre. Se monta solo mientras está abierto. */
export function DialogoCopiarEjemplo({
  ejemplo,
  onClose,
}: {
  ejemplo: ProyectoEjemploResponse;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const copiar = useCopiarEjemplo();
  const [nombre, setNombre] = useState(ejemplo.nombreProyecto);
  // `isPending` llega en el siguiente render: dos pulsaciones seguidas crearían dos copias.
  const enviado = useRef(false);

  const enviar = (evento: FormEvent) => {
    evento.preventDefault();
    const elegido = nombre.trim();
    if (!elegido || enviado.current) return;
    enviado.current = true;
    copiar.mutate(
      {
        ejemploId: ejemplo.id,
        // El nombre del original no tiene tope y el de la copia, sí: si no se cambia, no viaja.
        body: elegido === ejemplo.nombreProyecto.trim() ? {} : { nombre: elegido },
      },
      {
        onSuccess: (copia) => navigate(`/proyectos/${copia.id}`),
        onError: (error) => {
          enviado.current = false;
          if (esEjemploRetirado(error)) onClose();
        },
      },
    );
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !copiar.isPending && onClose()}>
      <DialogContent className="sm:max-w-md" showCloseButton={!copiar.isPending}>
        <DialogHeader>
          <DialogTitle>Crear mi copia</DialogTitle>
          <DialogDescription>
            La copia es completa, queda en borrador y es solo tuya. El original no cambia.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={enviar} className="flex flex-col gap-4">
          <Field>
            <Label htmlFor="copia-nombre">Nombre de la copia</Label>
            <Input
              id="copia-nombre"
              value={nombre}
              maxLength={200}
              readOnly={copiar.isPending}
              onChange={(e) => setNombre(e.target.value)}
              // oxlint-disable-next-line jsx-a11y/no-autofocus -- dialog primary input
              autoFocus
            />
          </Field>
          <Alert role="note">
            <TriangleAlertIcon />
            <AlertDescription>
              Revisa cantidades, precios y cronograma antes de usarla en una oferta.
            </AlertDescription>
          </Alert>
          <p aria-live="polite" className="sr-only">
            {copiar.isPending ? "Creando la copia" : ""}
          </p>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={copiar.isPending} onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={!nombre.trim() || copiar.isPending}>
              {copiar.isPending && <Spinner aria-hidden />}
              {copiar.isPending ? "Copiando…" : "Crear mi copia"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
