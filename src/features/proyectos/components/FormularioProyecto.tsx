import { useId, type ComponentProps } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { RadioGroup } from "radix-ui";
import type { UnidadTiempo } from "@/api/contract";
import { proyectoSchema, type ProyectoFormData } from "../schemas";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { DialogClose, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Field, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatearFechaLarga, sumarPlazo } from "@/lib/fecha";
import { cn } from "@/lib/utils";

const UNIDADES: { valor: UnidadTiempo; etiqueta: string }[] = [
  { valor: "MES", etiqueta: "Meses" },
  { valor: "SEMANA", etiqueta: "Semanas" },
];

function Etiqueta({
  obligatoria,
  className,
  ...props
}: ComponentProps<typeof Label> & { obligatoria?: boolean }) {
  return (
    <Label
      className={cn(obligatoria && "gap-1 after:text-destructive after:content-['*']", className)}
      {...props}
    />
  );
}

/**
 * Datos de un proyecto, con los mismos campos al crearlo y al editarlo. Va
 * dentro de un `DialogContent`: si la pantalla es baja se desplazan los campos y
 * los botones quedan siempre a la vista.
 */
export function FormularioProyecto({
  valores,
  textoGuardar,
  guardando,
  onGuardar,
}: {
  valores: Partial<ProyectoFormData>;
  textoGuardar: string;
  guardando: boolean;
  onGuardar: (datos: ProyectoFormData) => void;
}) {
  const id = useId();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ProyectoFormData>({
    resolver: zodResolver(proyectoSchema),
    defaultValues: valores,
  });
  const [unidad, plazo, inicio] = useWatch({
    control,
    name: ["plazoUnidad", "plazoEjecucion", "fechaInicio"],
  });
  const hayFin = inicio && Number.isInteger(plazo) && plazo >= 1 && plazo <= 600;

  return (
    <form noValidate onSubmit={handleSubmit(onGuardar)} className="flex min-h-0 flex-col gap-4">
      <DialogDescription className="-mt-2">
        Los campos con <span className="text-destructive">*</span> son obligatorios.
      </DialogDescription>

      <div className="-mx-4 grid min-h-0 gap-4 overflow-y-auto px-4 pb-1 sm:grid-cols-12">
        <Field className="sm:col-span-12">
          <Etiqueta htmlFor={`${id}-nombre`} obligatoria>
            Nombre del proyecto
          </Etiqueta>
          <Input
            id={`${id}-nombre`}
            maxLength={200}
            aria-required
            aria-invalid={!!errors.nombreProyecto}
            {...register("nombreProyecto")}
          />
          <FieldError>{errors.nombreProyecto?.message}</FieldError>
        </Field>

        <Field className="sm:col-span-8">
          <Etiqueta htmlFor={`${id}-codigo`}>Código del proceso</Etiqueta>
          <Input id={`${id}-codigo`} maxLength={50} {...register("codigo")} />
        </Field>
        <Field className="sm:col-span-4">
          <Etiqueta htmlFor={`${id}-anio`} obligatoria>
            Año
          </Etiqueta>
          <Input
            id={`${id}-anio`}
            type="number"
            aria-required
            aria-invalid={!!errors.anio}
            {...register("anio", { valueAsNumber: true })}
          />
          <FieldError>{errors.anio?.message}</FieldError>
        </Field>

        <Field className="sm:col-span-6">
          <Etiqueta htmlFor={`${id}-entidad`} obligatoria>
            Entidad contratante
          </Etiqueta>
          <Input
            id={`${id}-entidad`}
            maxLength={200}
            aria-required
            aria-invalid={!!errors.direccionInstitucional}
            {...register("direccionInstitucional")}
          />
          <FieldError>{errors.direccionInstitucional?.message}</FieldError>
        </Field>
        <Field className="sm:col-span-6">
          <Etiqueta htmlFor={`${id}-dependencia`}>Dependencia</Etiqueta>
          <Input
            id={`${id}-dependencia`}
            maxLength={200}
            {...register("subdireccionInstitucional")}
          />
        </Field>

        <Field className="sm:col-span-4">
          <Etiqueta id={`${id}-unidad`} obligatoria>
            Plazo en
          </Etiqueta>
          <Controller
            control={control}
            name="plazoUnidad"
            render={({ field }) => (
              <RadioGroup.Root
                aria-labelledby={`${id}-unidad`}
                value={field.value}
                onValueChange={field.onChange}
                className="flex h-8 rounded-lg bg-muted p-[3px]"
              >
                {UNIDADES.map(({ valor, etiqueta }) => (
                  <RadioGroup.Item
                    key={valor}
                    value={valor}
                    className="flex-1 rounded-md text-sm font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=checked]:bg-background data-[state=checked]:text-foreground data-[state=checked]:shadow-sm"
                  >
                    {etiqueta}
                  </RadioGroup.Item>
                ))}
              </RadioGroup.Root>
            )}
          />
        </Field>
        <Field className="sm:col-span-3">
          <Etiqueta htmlFor={`${id}-plazo`} obligatoria>
            Duración
          </Etiqueta>
          <InputGroup>
            <InputGroupInput
              id={`${id}-plazo`}
              type="number"
              min={1}
              aria-required
              aria-invalid={!!errors.plazoEjecucion}
              {...register("plazoEjecucion", { valueAsNumber: true })}
            />
            <InputGroupAddon align="inline-end">
              <InputGroupText>{unidad === "SEMANA" ? "semanas" : "meses"}</InputGroupText>
            </InputGroupAddon>
          </InputGroup>
          <FieldError>{errors.plazoEjecucion?.message}</FieldError>
        </Field>
        <Field className="sm:col-span-5">
          <Etiqueta htmlFor={`${id}-inicio`}>Fecha de inicio</Etiqueta>
          <Controller
            control={control}
            name="fechaInicio"
            render={({ field }) => (
              <DatePicker
                id={`${id}-inicio`}
                value={field.value}
                // Con `undefined`, react-hook-form volvería a la fecha inicial.
                onChange={(fecha) => field.onChange(fecha ?? "")}
                placeholder="Elegir fecha"
              />
            )}
          />
        </Field>
        {hayFin && (
          <output className="-mt-1 text-sm text-muted-foreground sm:col-span-12">
            Terminaría el {formatearFechaLarga(sumarPlazo(inicio, plazo, unidad))}.
          </output>
        )}

        <Field className="sm:col-span-12">
          <Etiqueta htmlFor={`${id}-descripcion`}>Descripción</Etiqueta>
          <Textarea id={`${id}-descripcion`} maxLength={2000} {...register("descripcion")} />
        </Field>
      </div>

      <DialogFooter className="mx-0 mb-0 -mt-4 shrink-0 rounded-none border-t-0 bg-transparent px-0 pt-4 pb-0">
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Cancelar
          </Button>
        </DialogClose>
        <Button type="submit" disabled={guardando}>
          {textoGuardar}
        </Button>
      </DialogFooter>
    </form>
  );
}
