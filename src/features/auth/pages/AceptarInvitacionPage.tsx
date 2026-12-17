import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useSearchParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { ApiError } from "@/api/problem";
import { mensajeDeError } from "@/lib/manejoErrores";
import { aceptarInvitacionSchema } from "../schemas";
import { useAceptarInvitacion } from "../hooks/useAuthMutaciones";

/** Destino del correo de invitación: la cuenta queda activa al fijar la contraseña. */
export function AceptarInvitacionPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const form = useForm({
    resolver: zodResolver(aceptarInvitacionSchema),
    defaultValues: { password: "", passwordConfirmacion: "", aceptaPolitica: false },
  });
  const aceptar = useAceptarInvitacion();
  const [resultado, setResultado] = useState<"exito" | "expirado" | null>(null);
  const [errorGeneral, setErrorGeneral] = useState("");

  const onSubmit = form.handleSubmit(async (data) => {
    if (!token) return;
    setErrorGeneral("");
    try {
      await aceptar.mutateAsync({ token, ...data });
      setResultado("exito");
    } catch (e) {
      if (e instanceof ApiError && e.is("token-invalido-o-expirado")) setResultado("expirado");
      else setErrorGeneral(mensajeDeError(e, "No se pudo activar la cuenta"));
    }
  });

  const { errors } = form.formState;

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-center">Activar cuenta</CardTitle>
        </CardHeader>
        <CardContent>
          {resultado === "exito" ? (
            <div className="space-y-4 text-center">
              <p className="text-exito">Cuenta activada. Ya puedes iniciar sesión.</p>
              <Link to="/login" className="block text-primary underline">
                Iniciar sesión
              </Link>
            </div>
          ) : !token || resultado === "expirado" ? (
            <div className="space-y-4 text-center">
              <p className="text-peligro">La invitación no es válida o ha expirado.</p>
              <p className="text-sm text-muted-foreground">
                Pide al administrador que te envíe una nueva.
              </p>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
              {errorGeneral && (
                <p role="alert" className="text-sm text-peligro">
                  {errorGeneral}
                </p>
              )}
              <Field>
                <Label htmlFor="password">Contraseña</Label>
                <Input id="password" type="password" {...form.register("password")} />
                {errors.password && (
                  <p className="text-sm text-peligro">{errors.password.message}</p>
                )}
              </Field>

              <Field>
                <Label htmlFor="passwordConfirmacion">Confirmar contraseña</Label>
                <Input
                  id="passwordConfirmacion"
                  type="password"
                  {...form.register("passwordConfirmacion")}
                />
                {errors.passwordConfirmacion && (
                  <p className="text-sm text-peligro">{errors.passwordConfirmacion.message}</p>
                )}
              </Field>

              <div className="flex items-start gap-2">
                <Controller
                  control={form.control}
                  name="aceptaPolitica"
                  render={({ field }) => (
                    <Checkbox
                      id="aceptaPolitica"
                      checked={field.value}
                      onCheckedChange={(v) => field.onChange(v === true)}
                      onBlur={field.onBlur}
                      ref={field.ref}
                    />
                  )}
                />
                <Label htmlFor="aceptaPolitica" className="text-sm leading-snug">
                  He leído y acepto la{" "}
                  <Link
                    to="/privacidad"
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary underline"
                  >
                    política de privacidad
                  </Link>
                </Label>
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={aceptar.isPending || !form.watch("aceptaPolitica")}
              >
                {aceptar.isPending ? "Activando…" : "Activar cuenta"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
