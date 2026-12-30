import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { insumoSchema, type InsumoFormData } from "../schemas";
import { useCrearInsumo, useEditarInsumo } from "../hooks/useInsumoMutaciones";
import { useInsumoUsos } from "../hooks/useInsumoUsos";
import { AvisoUsoInsumo } from "./AvisoUsoInsumo";
import { ComboboxUnidad } from "./ComboboxUnidad";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field, FieldDescription, FieldError } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ApiError } from "@/api/problem";
import { notificarError } from "@/lib/manejoErrores";
import type { InsumoResponse } from "@/api/contract";
import type { DestinoInsumos } from "../destino";
import { ayudaPrecioExacto, parsearEntradaDecimal, precioParaCampo } from "@/lib/decimal";

function precioLabel(tipo: string): string {
  if (tipo === "MANO_OBRA") return "Jornal/hr";
  if (tipo === "EQUIPO") return "Tarifa/hr";
  if (tipo === "TRANSPORTE") return "Tarifa";
  return "Precio unitario";
}

const TIPOS = [
  { value: "MATERIAL", label: "Material" },
  { value: "MANO_OBRA", label: "Mano de obra" },
  { value: "EQUIPO", label: "Equipo" },
  { value: "TRANSPORTE", label: "Transporte" },
] as const;

const esPorHora = (tipo: string) => tipo === "MANO_OBRA" || tipo === "EQUIPO";

export function DialogoInsumo({
  abierto,
  onClose,
  destino,
  insumo,
  apuId,
}: {
  abierto: boolean;
  onClose: () => void;
  /** Catálogo del proyecto o base central: el formulario es el mismo. */
  destino: DestinoInsumos;
  insumo?: InsumoResponse;
  /** APU desde el que se edita, si se abrió desde uno. */
  apuId?: string;
}) {
  const esEditar = !!insumo;
  const crear = useCrearInsumo(destino);
  const editar = useEditarInsumo(destino);

  // El formulario guarda el precio exacto; mientras no se escriba en el campo se
  // muestra a 2 decimales y al guardar vuelve sin redondear.
  const [precioEditado, setPrecioEditado] = useState(false);
  const ayudaPrecio = ayudaPrecioExacto(insumo?.precioUnitario);

  const form = useForm<InsumoFormData>({
    resolver: zodResolver(insumoSchema(insumo?.precioUnitario)),
    defaultValues: {
      codigo: "",
      descripcion: "",
      tipo: "MATERIAL",
      unidad: "",
      precioUnitario: "",
    },
  });

  const tipo = form.watch("tipo");
  const porHora = esPorHora(tipo);
  const codigoCambiado = !!insumo && form.watch("codigo") !== insumo.codigo;

  // El tipo decide cómo se calcula la fila del APU. En una base personal o central, y si aquí no
  // se pudo saber, lo comprueba el servidor al guardar.
  const usos = useInsumoUsos(destino.proyectoId ?? "", insumo?.id ?? "", {
    habilitado: abierto && !!insumo && !!destino.proyectoId,
  });
  const enUso = (usos.data?.length ?? 0) > 0;
  const tipoBloqueado = enUso || usos.isLoading;

  const cambiarTipo = (nuevo: InsumoFormData["tipo"]) => {
    // La «h» era obligada: para material o transporte hay que elegir la unidad.
    if (porHora && !esPorHora(nuevo)) {
      form.setValue("unidad", insumo && !esPorHora(insumo.tipo) ? insumo.unidad : "");
    }
    form.setValue("tipo", nuevo);
    form.clearErrors("tipo");
  };

  useEffect(() => {
    setPrecioEditado(false);
    if (insumo) {
      form.reset({
        codigo: insumo.codigo,
        descripcion: insumo.descripcion,
        tipo: insumo.tipo as InsumoFormData["tipo"],
        unidad: insumo.unidad,
        precioUnitario: String(insumo.precioUnitario),
      } as InsumoFormData);
    } else {
      form.reset({
        codigo: "",
        descripcion: "",
        tipo: "MATERIAL" as const,
        unidad: "",
        precioUnitario: "",
      });
    }
  }, [insumo, abierto, form]);

  useEffect(() => {
    if (esPorHora(tipo)) {
      form.setValue("unidad", "h");
    }
  }, [tipo, form]);

  const handleSubmit = form.handleSubmit(async (data) => {
    const precio = parsearEntradaDecimal(data.precioUnitario);
    if (!precio) return;

    try {
      if (esEditar && insumo) {
        await editar.mutateAsync({
          id: insumo.id,
          body: {
            ...(data.codigo !== insumo.codigo && { codigo: data.codigo }),
            ...(data.tipo !== insumo.tipo && { tipo: data.tipo }),
            descripcion: data.descripcion,
            unidad: data.unidad,
            precioUnitario: Number(precio),
          },
        });
        toast.success("Insumo actualizado");
      } else {
        await crear.mutateAsync({
          codigo: data.codigo,
          descripcion: data.descripcion,
          tipo: data.tipo,
          unidad: data.unidad,
          precioUnitario: Number(precio),
        });
        toast.success("Insumo creado");
      }
      onClose();
    } catch (err) {
      // Dice quién lo usa y qué hacer: se queda junto al campo hasta que se corrija.
      if (err instanceof ApiError && err.is("insumo-en-uso")) {
        form.setError("tipo", { message: err.problem.mensaje });
        return;
      }
      // Sin `errores[]` en el cuerpo no hay a qué campo apuntar: se muestra el
      // mensaje del backend (p. ej. el de `codigo-duplicado`) tal cual.
      notificarError(err, "Error al guardar el insumo");
    }
  });

  return (
    <Dialog open={abierto} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="sm:max-w-md"
        onOpenAutoFocus={(e) => {
          // Al editar casi siempre se viene a cambiar el precio.
          if (!insumo) return;
          e.preventDefault();
          document.getElementById("di-precio")?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{esEditar ? "Editar insumo" : "Nuevo insumo"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Field>
            <Label htmlFor="di-codigo">Código</Label>
            <Input
              id="di-codigo"
              {...form.register("codigo")}
              aria-describedby={codigoCambiado ? "di-codigo-ayuda" : undefined}
            />
            {codigoCambiado && (
              <FieldDescription id="di-codigo-ayuda">
                <output>
                  Si después importas un CSV con el código anterior ({insumo.codigo}), se creará
                  otro insumo.
                </output>
              </FieldDescription>
            )}
            <FieldError>{form.formState.errors.codigo?.message}</FieldError>
          </Field>

          <Field>
            <Label htmlFor="di-descripcion">Descripción</Label>
            <Input id="di-descripcion" {...form.register("descripcion")} />
            <FieldError>{form.formState.errors.descripcion?.message}</FieldError>
          </Field>

          <Field>
            <Label htmlFor="di-tipo">Tipo</Label>
            <Select
              value={tipo}
              onValueChange={(v) => cambiarTipo(v as InsumoFormData["tipo"])}
              disabled={tipoBloqueado}
            >
              <SelectTrigger id="di-tipo" aria-describedby={enUso ? "di-tipo-ayuda" : undefined}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIPOS.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {enUso && (
              <FieldDescription id="di-tipo-ayuda">
                No se cambia mientras un APU lo use. Crea otro insumo con el tipo correcto y
                reemplázalo en sus APU.
              </FieldDescription>
            )}
            <FieldError>{form.formState.errors.tipo?.message}</FieldError>
          </Field>

          <Field>
            <Label htmlFor="di-unidad">Unidad</Label>
            {porHora ? (
              <Input id="di-unidad" value="h" disabled aria-describedby="di-unidad-ayuda" />
            ) : (
              <ComboboxUnidad
                id="di-unidad"
                value={form.watch("unidad")}
                onChange={(v) => form.setValue("unidad", v)}
                aria-describedby={esEditar ? "di-unidad-ayuda" : undefined}
              />
            )}
            {(porHora || esEditar) && (
              <FieldDescription id="di-unidad-ayuda">
                {porHora
                  ? "Mano de obra y equipo van siempre por hora."
                  : "Cambiarla no convierte el precio ni las cantidades."}
              </FieldDescription>
            )}
            <FieldError>{form.formState.errors.unidad?.message}</FieldError>
          </Field>

          <Field>
            <Label htmlFor="di-precio">{precioLabel(tipo)}</Label>
            <Controller
              control={form.control}
              name="precioUnitario"
              render={({ field }) => (
                <Input
                  {...field}
                  id="di-precio"
                  type="text"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={
                    insumo && !precioEditado ? precioParaCampo(insumo.precioUnitario) : field.value
                  }
                  onChange={(e) => {
                    setPrecioEditado(true);
                    field.onChange(e);
                  }}
                  aria-describedby={ayudaPrecio ? "di-precio-ayuda" : undefined}
                />
              )}
            />
            {ayudaPrecio && <FieldDescription id="di-precio-ayuda">{ayudaPrecio}</FieldDescription>}
            <FieldError>{form.formState.errors.precioUnitario?.message}</FieldError>
          </Field>

          {insumo && destino.proyectoId && (
            <AvisoUsoInsumo proyectoId={destino.proyectoId} insumoId={insumo.id} apuId={apuId} />
          )}

          <DialogFooter>
            <Button type="submit" disabled={crear.isPending || editar.isPending}>
              {esEditar ? "Guardar cambios" : "Crear insumo"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
