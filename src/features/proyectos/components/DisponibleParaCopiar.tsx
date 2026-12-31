import { CopyIcon, CopyXIcon } from "lucide-react";
import type { ProyectoResponse } from "@/api/contract";
import { ConfirmarDestructivo } from "@/components/comunes/ConfirmarDestructivo";
import { Badge } from "@/components/ui/badge";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { esSuperAdmin, useSesionStore } from "@/features/auth/sesion";
import { useMarcarDisponible } from "../hooks/useProyectosEjemplo";

type Proyecto = Pick<ProyectoResponse, "id" | "nombreProyecto" | "disponibleParaCopiar">;

/** Solo la ve el administrador: los ejemplos son proyectos suyos. */
export function InsigniaDisponibleParaCopiar({ proyecto }: { proyecto: Proyecto }) {
  const esAdmin = useSesionStore((s) => esSuperAdmin(s.usuario));
  if (!esAdmin || !proyecto.disponibleParaCopiar) return null;
  return <Badge variant="outline">Disponible para copiar</Badge>;
}

/** Acción del menú de un proyecto; un usuario normal no la ve (el backend le daría 403). */
export function AccionDisponibleParaCopiar({
  proyecto,
  onElegir,
}: {
  proyecto: Proyecto;
  onElegir: () => void;
}) {
  const esAdmin = useSesionStore((s) => esSuperAdmin(s.usuario));
  if (!esAdmin) return null;
  return (
    <DropdownMenuItem onClick={onElegir}>
      {proyecto.disponibleParaCopiar ? (
        <>
          <CopyXIcon /> Retirar de los ejemplos
        </>
      ) : (
        <>
          <CopyIcon /> Hacer disponible para copiar
        </>
      )}
    </DropdownMenuItem>
  );
}

/** Explica el efecto y lo aplica al confirmar. Se monta solo mientras está abierto. */
export function DialogoDisponibleParaCopiar({
  proyecto,
  onClose,
}: {
  proyecto: Proyecto;
  onClose: () => void;
}) {
  const marcar = useMarcarDisponible(proyecto.id);
  const retirar = proyecto.disponibleParaCopiar === true;
  return (
    <ConfirmarDestructivo
      abierto
      onAbiertoChange={(abierto) => !abierto && onClose()}
      titulo={retirar ? "Retirar de los ejemplos" : "Hacer disponible para copiar"}
      descripcion={
        retirar
          ? `Nadie más podrá copiar «${proyecto.nombreProyecto}». Las copias ya hechas no cambian.`
          : `Cualquier usuario podrá copiar «${proyecto.nombreProyecto}» tal como esté en ese momento, sin los firmantes y con los precios vigentes de la base del sistema. No podrá abrir ni editar el original. Si luego lo retiras, las copias ya hechas no cambian.`
      }
      textoConfirmar={retirar ? "Retirar" : "Hacer disponible"}
      onConfirmar={() => marcar.mutate(!retirar)}
    />
  );
}
