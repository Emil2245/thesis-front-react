import { useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { crearParametrosSchema, type RangosValidacion } from "../schemas";
import {
  useParametros,
  useActualizarParametros,
  useParametrosCi,
  useGuardarParametrosCi,
} from "../hooks/useParametros";
import { useParametrosSistema } from "@/features/admin/hooks/useParametrosSistema";
import {
  MENSAJE_DECIMALES_PORCENTAJE_CALCULO,
  cabeEnPorcentajeCalculo,
  fraccionAPorcentaje,
  mensajeEntradaDecimal,
  parsearPorcentaje,
  porcentajeAFraccion,
} from "@/lib/decimal";
import { CargandoTabla } from "@/components/comunes/CargandoTabla";
import { EncabezadoPagina } from "@/components/comunes/EncabezadoPagina";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldDescription, FieldError } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  ParametrosProyectoCiRequest,
  ParametrosProyectoEditarRequest,
  ReglaRedondeo,
} from "@/api/contract";
import { mensajeDeError, notificarError } from "@/lib/manejoErrores";
import { mismaRegla } from "@/lib/redondeo";
import { RedondeoCalculos } from "../components/RedondeoCalculos";

// `type="number"` delega el separador decimal al locale del NAVEGADOR: en un
// Chrome en español el 12.5 que manda el servidor se pinta «12,5». El requisito
// es punto siempre, así que estos campos viajan como texto y la conversión la
// hace `parsearPorcentaje`, que acepta las dos formas (frontera de entrada, ADR 9).
const aPorcentaje = (v: unknown) => parsearPorcentaje(String(v ?? "")) ?? NaN;

const aPorcentajeNullable = (v: unknown) => (String(v ?? "").trim() === "" ? null : aPorcentaje(v));

function ParametroSwitch({
  label,
  ayuda,
  checked,
  disabled,
  onCheckedChange,
}: {
  label: string;
  ayuda: string;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (v: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-start gap-2">
      <Switch
        id={id}
        aria-describedby={`${id}-ayuda`}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
      />
      <div className="min-w-0 space-y-1">
        <Label htmlFor={id} className="text-sm">
          {label}
        </Label>
        <p id={`${id}-ayuda`} className="text-sm text-muted-foreground">
          {ayuda}
        </p>
      </div>
    </div>
  );
}

/** Opciones agrupadas por lo que cambian. */
function Bloque({
  titulo,
  descripcion,
  children,
}: {
  titulo: string;
  descripcion: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="space-y-4">
      <div className="space-y-1">
        <h2 id={id} className="text-base font-semibold">
          {titulo}
        </h2>
        <p className="text-sm text-muted-foreground">{descripcion}</p>
      </div>
      {children}
    </section>
  );
}

export function ParametrosPage() {
  const { id } = useParams();
  const proyectoId = id ?? "";
  const navigate = useNavigate();
  const { data: params, isPending } = useParametros(proyectoId);
  const { data: sistema } = useParametrosSistema();
  const actualizar = useActualizarParametros(proyectoId);
  const ciQuery = useParametrosCi(proyectoId);
  const guardarCi = useGuardarParametrosCi(proyectoId);
  // `null` es «sin tocar»: se ve lo guardado, y volver a cargarlo no pisa lo escrito.
  const [ciValorEditado, setCiValor] = useState<string | null>(null);
  const [ciIndividualEditado, setCiIndividual] = useState<boolean | null>(null);
  const [ciError, setCiError] = useState("");
  const [avisarCi, setAvisarCi] = useState(false);
  const botonCi = useRef<HTMLButtonElement>(null);
  const [confirmacion, setConfirmacion] = useState<ParametrosProyectoCiRequest | null>(null);
  const [reglaEditada, setReglaEditada] = useState<ReglaRedondeo | null>(null);
  // Parámetros listos para enviar, a la espera de confirmar el recálculo.
  const [porConfirmar, setPorConfirmar] = useState<ParametrosProyectoEditarRequest | null>(null);

  const ciGuardado = ciQuery.data;
  const ciValorGuardado =
    ciGuardado?.porcentajeIndirecto == null
      ? ""
      : String(fraccionAPorcentaje(ciGuardado.porcentajeIndirecto));
  const ciValor = ciValorEditado ?? ciValorGuardado;
  const ciIndividual = ciIndividualEditado ?? ciGuardado?.ciIndividualHabilitado ?? false;
  const ciSinGuardar =
    ciGuardado !== undefined &&
    (aPorcentajeNullable(ciValor) !== aPorcentajeNullable(ciValorGuardado) ||
      ciIndividual !== ciGuardado.ciIndividualHabilitado);
  if (avisarCi && !ciSinGuardar) setAvisarCi(false);

  const enviarCi = async (solicitud: ParametrosProyectoCiRequest) => {
    await guardarCi.mutateAsync(solicitud);
    setCiValor(null);
    setCiIndividual(null);
  };

  const rangos = useMemo<RangosValidacion>(
    () => ({
      hmMax: sistema ? fraccionAPorcentaje(sistema.rangoHmMax) : 20,
      ciMax: sistema ? fraccionAPorcentaje(sistema.rangoCiMax) : 100,
      ivaMax: sistema ? fraccionAPorcentaje(sistema.rangoIvaMax) : 30,
      descuentoMax: sistema?.rangoDescuentoMax
        ? fraccionAPorcentaje(sistema.rangoDescuentoMax)
        : 50,
    }),
    [sistema],
  );

  const schema = useMemo(() => crearParametrosSchema(rangos), [rangos]);

  const form = useForm({
    resolver: zodResolver(schema),
    values: params
      ? {
          porcentajeHerramientaMenor: fraccionAPorcentaje(params.porcentajeHerramientaMenor),
          // `!= null`: un CI de 0 % es un valor guardado. Mandar null pediría
          // cambiarlo, y eso aquí es un 400 (va en PUT /proyectos/{id}/ci).
          porcentajeIndirecto:
            params.porcentajeIndirecto != null
              ? fraccionAPorcentaje(params.porcentajeIndirecto)
              : null,
          iva: fraccionAPorcentaje(params.iva),
          moneda: params.moneda,
          mostrarSeccionesVacias: params.mostrarSeccionesVacias,
          sufijosSeccionActivos: params.sufijosSeccionActivos,
          mostrarSubtotalesSeccion: params.mostrarSubtotalesSeccion,
          mostrarSubtotalesPie: params.mostrarSubtotalesPie,
          mostrarNombreProyectoHeader: params.mostrarNombreProyectoHeader,
          enumerarApus: params.enumerarApus,
          mensajeFooter: params.mensajeFooter ?? "",
          modoCodigoRubro: params.modoCodigoRubro,
        }
      : undefined,
    // Guardar el CI recarga los parámetros: lo editado sin guardar se conserva.
    resetOptions: { keepDirtyValues: true },
  });

  if (isPending) return <CargandoTabla />;
  if (!params) return <p className="text-muted-foreground">Parámetros no encontrados</p>;

  const regla = reglaEditada ?? params.reglaRedondeo;

  const guardar = async (cuerpo: ParametrosProyectoEditarRequest) => {
    await actualizar.mutateAsync(cuerpo);
    toast.success("Parámetros actualizados");
    navigate(`/proyectos/${proyectoId}`);
  };

  const enviarParametros = form.handleSubmit(async (values) => {
    if (ciSinGuardar) {
      botonCi.current?.focus();
      return;
    }
    if (!mismaRegla(regla, params.reglaRedondeo)) {
      actualizar.reset();
      setPorConfirmar({ ...values, reglaRedondeo: regla });
      return;
    }
    try {
      await guardar(values);
    } catch (error) {
      notificarError(error, "Error al guardar parámetros");
    }
  });

  const handleGuardar = () => {
    setAvisarCi(ciSinGuardar);
    return enviarParametros();
  };

  return (
    <>
      <EncabezadoPagina
        titulo="Parámetros del proyecto"
        descripcion="Valen solo para este proyecto. Los costos indirectos se guardan con su propio botón."
      />

      <div className="space-y-8">
        <Bloque
          titulo="Cambian los precios"
          descripcion="Al guardarlos se recalculan los APU y el presupuesto."
        >
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium">
                <h3>Cálculo</h3>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field>
                <Label htmlFor="herramienta-menor">{`% Herramienta menor (0–${rangos.hmMax} %)`}</Label>
                <Input
                  id="herramienta-menor"
                  aria-describedby="herramienta-menor-ayuda"
                  aria-invalid={!!form.formState.errors.porcentajeHerramientaMenor}
                  type="text"
                  inputMode="decimal"
                  {...form.register("porcentajeHerramientaMenor", { setValueAs: aPorcentaje })}
                />
                <FieldDescription id="herramienta-menor-ayuda">
                  Es un porcentaje de la mano de obra. Los APU con un valor propio conservan el
                  suyo.
                </FieldDescription>
                <FieldError>{form.formState.errors.porcentajeHerramientaMenor?.message}</FieldError>
              </Field>
              <Field>
                <Label htmlFor="iva">{`IVA (0–${rangos.ivaMax} %)`}</Label>
                <Input
                  id="iva"
                  aria-describedby="iva-ayuda"
                  aria-invalid={!!form.formState.errors.iva}
                  type="text"
                  inputMode="decimal"
                  {...form.register("iva", { setValueAs: aPorcentaje })}
                />
                <FieldDescription id="iva-ayuda">
                  Es referencial: sale en el resumen del presupuesto y no cambia los precios.
                </FieldDescription>
                <FieldError>{form.formState.errors.iva?.message}</FieldError>
              </Field>
              <Field>
                <Label htmlFor="moneda">Moneda</Label>
                <Select
                  value={form.watch("moneda")}
                  onValueChange={(v) => form.setValue("moneda", v, { shouldDirty: true })}
                >
                  <SelectTrigger id="moneda" aria-describedby="moneda-ayuda">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USD">USD</SelectItem>
                  </SelectContent>
                </Select>
                <FieldDescription id="moneda-ayuda">
                  Solo hay dólares. No cambia los precios.
                </FieldDescription>
              </Field>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium">
                <h3>Costos indirectos (CI)</h3>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {ciQuery.isPending ? (
                <p className="text-sm text-muted-foreground">Cargando configuración de CI…</p>
              ) : !ciQuery.data ? (
                <p role="alert" className="text-sm text-destructive">
                  No se pudo cargar la configuración de CI. Recarga la página para editarla.
                </p>
              ) : (
                <>
                  <Field>
                    <Label htmlFor="proyecto-ci-porcentaje">
                      % CI del proyecto (0–{rangos.ciMax} %)
                    </Label>
                    <Input
                      id="proyecto-ci-porcentaje"
                      aria-describedby="proyecto-ci-ayuda"
                      type="text"
                      inputMode="decimal"
                      value={ciValor}
                      aria-invalid={!!ciError}
                      disabled={guardarCi.isPending}
                      onChange={(event) => {
                        setCiValor(event.target.value);
                        setCiError("");
                      }}
                    />
                    <FieldDescription id="proyecto-ci-ayuda">
                      Se aplica al costo directo de cada APU que no tenga un CI propio.
                    </FieldDescription>
                    <FieldError>{ciError}</FieldError>
                  </Field>
                  <ParametroSwitch
                    label="Permitir CI individual por APU"
                    ayuda={`Deja que un APU use otro porcentaje. Ahora lo hacen ${ciQuery.data.cantidadOverrides}; si lo apagas, vuelven al del proyecto.`}
                    checked={ciIndividual}
                    disabled={guardarCi.isPending}
                    onCheckedChange={setCiIndividual}
                  />
                  {guardarCi.isError && (
                    <p role="alert" className="text-sm text-destructive">
                      No se pudo guardar el CI del proyecto. Revisa el valor e inténtalo de nuevo.
                    </p>
                  )}
                  {avisarCi && (
                    <p id="ci-sin-guardar" role="alert" className="text-sm text-destructive">
                      Cambiaste los costos indirectos y no los has guardado. Pulsa «Guardar CI» o
                      deshaz el cambio.
                    </p>
                  )}
                  <Button
                    ref={botonCi}
                    type="button"
                    aria-describedby={avisarCi ? "ci-sin-guardar" : undefined}
                    disabled={guardarCi.isPending}
                    onClick={async () => {
                      const porcentaje = aPorcentajeNullable(ciValor);
                      if (Number.isNaN(porcentaje)) {
                        setCiError(mensajeEntradaDecimal(ciValor, "Escribe un porcentaje válido."));
                        return;
                      }
                      if (porcentaje != null && !cabeEnPorcentajeCalculo(porcentaje)) {
                        setCiError(`${MENSAJE_DECIMALES_PORCENTAJE_CALCULO}.`);
                        return;
                      }
                      if (
                        porcentaje != null &&
                        (porcentaje < (sistema?.rangoCiMin ?? 0) * 100 || porcentaje > rangos.ciMax)
                      ) {
                        setCiError(
                          `El CI debe estar entre ${fraccionAPorcentaje(sistema?.rangoCiMin ?? 0)} y ${rangos.ciMax} %.`,
                        );
                        return;
                      }
                      const solicitud: ParametrosProyectoCiRequest = {
                        porcentajeIndirecto:
                          porcentaje == null ? null : porcentajeAFraccion(porcentaje),
                        ciIndividualHabilitado: ciIndividual,
                      };
                      const cambioCi =
                        ciQuery.data.porcentajeIndirecto == null
                          ? solicitud.porcentajeIndirecto != null
                          : solicitud.porcentajeIndirecto == null ||
                            ciQuery.data.porcentajeIndirecto !== solicitud.porcentajeIndirecto;
                      const requiereDecision =
                        ciQuery.data.cantidadOverrides > 0 &&
                        (cambioCi || (ciQuery.data.ciIndividualHabilitado && !ciIndividual));
                      if (requiereDecision) {
                        setConfirmacion(solicitud);
                        return;
                      }
                      try {
                        await enviarCi({ ...solicitud, politicaOverrides: "PRESERVAR" });
                        toast.success("CI del proyecto actualizado");
                      } catch {
                        // The inline alert exposes the failed save without losing the input.
                      }
                    }}
                  >
                    {guardarCi.isPending ? "Guardando CI…" : "Guardar CI"}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>

          <Dialog
            open={confirmacion !== null}
            onOpenChange={(open) => !open && setConfirmacion(null)}
          >
            <DialogContent>
              <DialogHeader>
                <DialogTitle>¿Qué hacer con los CI propios?</DialogTitle>
                <DialogDescription>
                  Hay {ciQuery.data?.cantidadOverrides ?? 0} APU con un CI propio. Elige cómo
                  continuar; no se cambiará nada hasta confirmar.
                </DialogDescription>
              </DialogHeader>
              {guardarCi.isError && (
                <p role="alert" className="text-sm text-destructive">
                  No se pudo guardar el CI. Tus valores no han cambiado; inténtalo de nuevo.
                </p>
              )}
              <DialogFooter className="flex-col sm:flex-col sm:items-stretch">
                {confirmacion?.ciIndividualHabilitado && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={guardarCi.isPending}
                    onClick={async () => {
                      if (!confirmacion) return;
                      try {
                        await enviarCi({
                          ...confirmacion,
                          politicaOverrides: "PRESERVAR",
                        });
                        setConfirmacion(null);
                        toast.success("CI del proyecto actualizado; se conservaron los CI propios");
                      } catch {
                        // Keep the explicit choice open so the user can retry.
                      }
                    }}
                  >
                    Conservar los CI propios
                  </Button>
                )}
                <Button
                  type="button"
                  variant="destructive"
                  disabled={guardarCi.isPending}
                  onClick={async () => {
                    if (!confirmacion) return;
                    try {
                      await enviarCi({
                        ...confirmacion,
                        politicaOverrides: "RESTABLECER",
                      });
                      setConfirmacion(null);
                      toast.success("CI actualizado y valores propios restablecidos");
                    } catch {
                      // Keep the explicit choice open so the user can retry.
                    }
                  }}
                >
                  Restablecer todos los CI propios
                </Button>
                <Button type="button" variant="ghost" onClick={() => setConfirmacion(null)}>
                  Cancelar
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <RedondeoCalculos regla={regla} onChange={setReglaEditada} />

          <Dialog
            open={porConfirmar !== null}
            onOpenChange={(open) => !open && !actualizar.isPending && setPorConfirmar(null)}
          >
            <DialogContent>
              <DialogHeader>
                <DialogTitle>¿Cambiar el redondeo de los cálculos?</DialogTitle>
                <DialogDescription>
                  Se recalcularán los APU, el presupuesto y el cronograma de todas las versiones del
                  proyecto. Los precios y los totales pueden cambiar.
                </DialogDescription>
              </DialogHeader>
              {actualizar.isError && (
                <p role="alert" className="text-sm text-destructive">
                  {mensajeDeError(
                    actualizar.error,
                    "No se pudieron guardar los parámetros. Inténtalo de nuevo.",
                  )}
                </p>
              )}
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={actualizar.isPending}
                  onClick={() => setPorConfirmar(null)}
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  disabled={actualizar.isPending}
                  onClick={async () => {
                    if (!porConfirmar) return;
                    try {
                      await guardar(porConfirmar);
                    } catch {
                      // El diálogo sigue abierto con el error para poder reintentar.
                    }
                  }}
                >
                  {actualizar.isPending ? "Recalculando…" : "Cambiar y recalcular"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </Bloque>

        <Bloque
          titulo="Cambian solo los documentos"
          descripcion="Cambian lo que exportas, no lo que ves en pantalla."
        >
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium">
                <h3>Presentación</h3>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <ParametroSwitch
                label="Mostrar secciones vacías"
                ayuda="Imprime también los cuadros sin filas, como Transporte si no lo hay."
                checked={form.watch("mostrarSeccionesVacias")}
                onCheckedChange={(v) =>
                  form.setValue("mostrarSeccionesVacias", v, { shouldDirty: true })
                }
              />
              <ParametroSwitch
                label="Letra de cada sección (M, N, O, P)"
                ayuda="Escribe «EQUIPOS (M)» en vez de «EQUIPOS»."
                checked={form.watch("sufijosSeccionActivos")}
                onCheckedChange={(v) =>
                  form.setValue("sufijosSeccionActivos", v, { shouldDirty: true })
                }
              />
              <ParametroSwitch
                label="Subtotales por sección"
                ayuda="Cierra cada cuadro del APU con su subtotal."
                checked={form.watch("mostrarSubtotalesSeccion")}
                onCheckedChange={(v) =>
                  form.setValue("mostrarSubtotalesSeccion", v, { shouldDirty: true })
                }
              />
              <ParametroSwitch
                label="Subtotales al pie"
                ayuda="Reúne los subtotales M, N, O y P antes del costo directo."
                checked={form.watch("mostrarSubtotalesPie")}
                onCheckedChange={(v) =>
                  form.setValue("mostrarSubtotalesPie", v, { shouldDirty: true })
                }
              />
              <ParametroSwitch
                label="Nombre del proyecto en el encabezado"
                ayuda="El APU ya lo lleva arriba; esto lo repite debajo del año."
                checked={form.watch("mostrarNombreProyectoHeader")}
                onCheckedChange={(v) =>
                  form.setValue("mostrarNombreProyectoHeader", v, { shouldDirty: true })
                }
              />
              <ParametroSwitch
                label="Numerar los APU"
                ayuda="Pone su número de orden delante del código, como «1 APU-001»."
                checked={form.watch("enumerarApus")}
                onCheckedChange={(v) => form.setValue("enumerarApus", v, { shouldDirty: true })}
              />
              <Field className="sm:col-span-2">
                <Label htmlFor="mensaje-footer">Mensaje al pie</Label>
                <Input
                  id="mensaje-footer"
                  aria-describedby="mensaje-footer-ayuda"
                  aria-invalid={!!form.formState.errors.mensajeFooter}
                  {...form.register("mensajeFooter")}
                />
                <FieldDescription id="mensaje-footer-ayuda">
                  Sale al final de cada APU y del presupuesto exportados. Déjalo vacío para no
                  ponerlo.
                </FieldDescription>
                <FieldError>{form.formState.errors.mensajeFooter?.message}</FieldError>
              </Field>
            </CardContent>
          </Card>
        </Bloque>

        <Bloque
          titulo="Cambia solo los APU nuevos"
          descripcion="Los códigos que ya existen no cambian."
        >
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium">
                <h3>Codificación</h3>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Field>
                <Label htmlFor="codificacion">Código de los APU nuevos</Label>
                <Select
                  value={form.watch("modoCodigoRubro")}
                  onValueChange={(v) =>
                    form.setValue("modoCodigoRubro", v as "AUTOGENERADO" | "MANUAL", {
                      shouldDirty: true,
                    })
                  }
                >
                  <SelectTrigger id="codificacion" aria-describedby="codificacion-ayuda">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="AUTOGENERADO">Autogenerado</SelectItem>
                    <SelectItem value="MANUAL">Manual</SelectItem>
                  </SelectContent>
                </Select>
                <FieldDescription id="codificacion-ayuda">
                  Autogenerado: lo pone el sistema. Manual: lo escribes tú al crear el APU desde
                  cero.
                </FieldDescription>
              </Field>
            </CardContent>
          </Card>
        </Bloque>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => navigate(`/proyectos/${proyectoId}`)}>
            Cancelar
          </Button>
          <Button onClick={handleGuardar} disabled={actualizar.isPending || guardarCi.isPending}>
            {actualizar.isPending ? "Guardando…" : "Guardar parámetros"}
          </Button>
        </div>
      </div>
    </>
  );
}
