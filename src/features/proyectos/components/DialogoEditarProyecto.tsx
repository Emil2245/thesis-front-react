import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import type { ProyectoFormData } from "../schemas";
import { useEditarProyecto, useProyecto } from "../hooks/useProyectos";
import { FormularioProyecto } from "./FormularioProyecto";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function DialogoEditarProyecto({
  abierto,
  onClose,
}: {
  abierto: boolean;
  onClose: () => void;
}) {
  const { id } = useParams();
  const proyectoId = id ?? "";
  const navigate = useNavigate();
  const { data: proyecto } = useProyecto(proyectoId);
  const editar = useEditarProyecto(proyectoId);

  const guardar = async (datos: ProyectoFormData) => {
    try {
      await editar.mutateAsync({
        ...datos,
        codigo: datos.codigo || undefined,
        descripcion: datos.descripcion || undefined,
        fechaInicio: datos.fechaInicio || undefined,
        subdireccionInstitucional: datos.subdireccionInstitucional || undefined,
      });
    } catch {
      return; // El hook ya mostró el motivo; el diálogo sigue abierto con lo escrito.
    }
    toast.success("Proyecto actualizado");
    onClose();
    navigate(`/proyectos/${proyectoId}`);
  };

  return (
    <Dialog open={abierto} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Editar proyecto</DialogTitle>
        </DialogHeader>
        {proyecto && (
          <FormularioProyecto
            valores={{
              nombreProyecto: proyecto.nombreProyecto,
              codigo: proyecto.codigo ?? "",
              descripcion: proyecto.descripcion ?? "",
              anio: proyecto.anio,
              fechaInicio: proyecto.fechaInicio ?? undefined,
              plazoEjecucion: proyecto.plazoEjecucion,
              plazoUnidad: proyecto.plazoUnidad === "SEMANA" ? "SEMANA" : "MES",
              direccionInstitucional: proyecto.direccionInstitucional ?? "",
              subdireccionInstitucional: proyecto.subdireccionInstitucional ?? "",
            }}
            textoGuardar={editar.isPending ? "Guardando…" : "Guardar cambios"}
            guardando={editar.isPending}
            onGuardar={guardar}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
