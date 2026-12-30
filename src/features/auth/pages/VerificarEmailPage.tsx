import { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/api/problem";
import { mensajeDeError, notificarError } from "@/lib/manejoErrores";
import { comprobarSesiones } from "../hooks/useSesion";
import { leerRefreshGuardado } from "../sesion";
import { useVerificarEmail, useReenviarVerificacion } from "../hooks/useAuthMutaciones";

type Estado =
  | "revisar"
  | "verificando"
  | "exito"
  | "sesion-viva"
  | "sesion-cerrada"
  | "expirado"
  | "ocupado"
  | "error";

export function VerificarEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const email = searchParams.get("email");
  const [estado, setEstado] = useState<Estado>(token ? "verificando" : "revisar");
  const [cooldown, setCooldown] = useState(0);
  const [reenviado, setReenviado] = useState(false);

  const [mensajeError, setMensajeError] = useState("");
  const tokenEnviado = useRef<string | null>(null);

  const { mutateAsync: verificar } = useVerificarEmail();
  const reenviar = useReenviarVerificacion();

  const enviar = useCallback(
    async (valor: string) => {
      setEstado("verificando");
      const habiaSesion = leerRefreshGuardado() !== null;
      try {
        await verificar(valor);
        const viva = await comprobarSesiones();
        setEstado(viva ? "sesion-viva" : habiaSesion ? "sesion-cerrada" : "exito");
      } catch (e) {
        if (e instanceof ApiError && e.is("token-invalido-o-expirado")) {
          setEstado("expirado");
        } else if (e instanceof ApiError && e.is("email-ya-registrado")) {
          setMensajeError(e.problem.mensaje);
          setEstado("ocupado");
        } else {
          setMensajeError(mensajeDeError(e, "No se pudo verificar el correo"));
          setEstado("error");
        }
      }
    },
    [verificar],
  );

  // El token es de un solo uso: un segundo POST lo daría por expirado. La ref
  // aguanta también el doble montaje de StrictMode.
  useEffect(() => {
    if (!token || tokenEnviado.current === token) return;
    tokenEnviado.current = token;
    void enviar(token);
  }, [token, enviar]);

  useEffect(() => {
    if (cooldown > 0) {
      const t = setTimeout(() => setCooldown(cooldown - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [cooldown]);

  async function handleReenviar() {
    if (!email || cooldown > 0) return;
    try {
      await reenviar.mutateAsync(email);
      setCooldown(60);
      setReenviado(true);
    } catch (e) {
      notificarError(e, "No se pudo reenviar la verificación");
    }
  }

  // El servidor responde igual haya enviado o no, para no revelar qué cuentas existen.
  const avisoReenvio = reenviado && (
    <output className="block text-sm text-muted-foreground">
      Si tu cuenta sigue sin verificar, te llegará otro enlace. Si el anterior salió hace menos de
      un minuto, no se envía otro: usa ese.
    </output>
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-center">Verificar correo</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-center">
          {estado === "revisar" && (
            <>
              <p>
                Te hemos enviado un enlace de verificación a <strong>{email}</strong>.
              </p>
              <p className="text-sm text-muted-foreground">Revisa tu bandeja de entrada.</p>
              <Button
                variant="outline"
                onClick={handleReenviar}
                disabled={cooldown > 0 || reenviar.isPending}
              >
                {cooldown > 0 ? `Reenviar en ${cooldown}s` : "Reenviar verificación"}
              </Button>
              {avisoReenvio}
            </>
          )}

          {estado === "verificando" && <p>Verificando tu correo…</p>}

          {estado === "exito" && (
            <>
              <p className="text-exito">¡Correo verificado exitosamente!</p>
              <Link to="/login" className="text-primary underline">
                Ir a iniciar sesión
              </Link>
            </>
          )}

          {estado === "sesion-viva" && (
            <>
              <p className="text-exito">¡Correo verificado exitosamente!</p>
              <Link to="/" className="text-primary underline">
                Ir a mis proyectos
              </Link>
            </>
          )}

          {estado === "sesion-cerrada" && (
            <>
              <p className="text-exito">¡Correo verificado exitosamente!</p>
              <p className="text-sm text-muted-foreground">
                Cerramos tu sesión. Vuelve a entrar con el correo que acabas de confirmar.
              </p>
              <Link to="/login" className="text-primary underline">
                Ir a iniciar sesión
              </Link>
            </>
          )}

          {estado === "ocupado" && (
            <>
              <p role="alert" className="text-peligro">
                {mensajeError}
              </p>
              <Link to="/" className="text-primary underline">
                Volver al inicio
              </Link>
            </>
          )}

          {estado === "error" && token && (
            <>
              <p role="alert" className="text-peligro">
                {mensajeError}
              </p>
              <Button variant="outline" onClick={() => void enviar(token)}>
                Reintentar
              </Button>
            </>
          )}

          {estado === "expirado" && (
            <>
              <p className="text-peligro">El enlace ha expirado.</p>
              {email && (
                <Button variant="outline" onClick={handleReenviar} disabled={cooldown > 0}>
                  {cooldown > 0 ? `Reenviar en ${cooldown}s` : "Reenviar verificación"}
                </Button>
              )}
              {avisoReenvio}
              <Link to="/login" className="block text-primary underline">
                Volver a inicio
              </Link>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
