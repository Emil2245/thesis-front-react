import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import type { ProyectoFormData } from "../schemas";
import { useCrearProyecto } from "../hooks/useProyectos";
import { FormularioProyecto } from "./FormularioProyecto";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { notificarError } from "@/lib/manejoErrores";

export function DialogoCrearProyecto({
  abierto,
  onClose,
}: {
  abierto: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const crear = useCrearProyecto();

  const guardar = async (datos: ProyectoFormData) => {
    try {
      const proyecto = await crear.mutateAsync({
        ...datos,
        codigo: datos.codigo || undefined,
        descripcion: datos.descripcion || undefined,
        fechaInicio: datos.fechaInicio || undefined,
        subdireccionInstitucional: datos.subdireccionInstitucional || undefined,
      });
      toast.success("Proyecto creado");
      onClose();
      navigate(`/proyectos/${proyecto.id}`);
    } catch (error) {
      notificarError(error, "Error al crear el proyecto");
    }
  };

  return (
    <Dialog open={abierto} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Crear proyecto</DialogTitle>
        </DialogHeader>
        <FormularioProyecto
          valores={{ anio: new Date().getFullYear(), plazoUnidad: "MES" }}
          textoGuardar={crear.isPending ? "Creando…" : "Crear proyecto"}
          guardando={crear.isPending}
          onGuardar={guardar}
        />
      </DialogContent>
    </Dialog>
  );
}
