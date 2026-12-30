import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { post, postValidado, put, putValidado } from "@/api/request";
import { setAccessToken } from "@/api/client";
import { queryClient } from "@/api/queryClient";
import { notificarError } from "@/lib/manejoErrores";
import type {
  AceptarInvitacionRequest,
  LoginRequest,
  PerfilActualizarRequest,
  PasswordCambiarRequest,
  RegistroRequest,
  RestablecerPasswordRequest,
} from "@/api/contract";
import { perfilSchema, tokenSchema, usuarioSchema } from "@/api/schemas";
import { rutaDeRetorno } from "../retorno";
import { conBloqueoDeSesion, leerRefreshGuardado, useSesionStore } from "../sesion";

export function useLogin() {
  const navigate = useNavigate();
  const iniciar = useSesionStore((s) => s.iniciar);

  return useMutation({
    mutationFn: (body: LoginRequest) => postValidado("/auth/login", tokenSchema, body),
    onSuccess: (r, vars) => {
      // La caché no distingue usuarios: lo que haya es de la cuenta anterior.
      queryClient.clear();
      setAccessToken(r.accessToken);
      iniciar(r.usuario, r.refreshToken ?? null, vars.recordarSesion);
      const params = new URLSearchParams(window.location.search);
      navigate(rutaDeRetorno(params.get("retorno")), { replace: true });
    },
  });
}

export function useRegistro() {
  const navigate = useNavigate();

  return useMutation({
    mutationFn: (body: RegistroRequest) => postValidado("/auth/registro", usuarioSchema, body),
    onSuccess: (_data, vars) => {
      navigate(`/verificar-email?email=${encodeURIComponent(vars.email)}`);
    },
  });
}

export function useVerificarEmail() {
  return useMutation({
    mutationFn: (token: string) => post<void>("/auth/verificar-email", { token }),
  });
}

export function useReenviarVerificacion() {
  return useMutation({
    mutationFn: (email: string) => post<void>("/auth/reenviar-verificacion", { email }),
  });
}

export function useRecuperarPassword() {
  return useMutation({
    mutationFn: (email: string) => post<void>("/auth/recuperar", { email }),
    onError: (error) => notificarError(error, "No se pudo enviar el enlace"),
  });
}

export function useRestablecerPassword() {
  return useMutation({
    mutationFn: (body: RestablecerPasswordRequest) => post<void>("/auth/restablecer", body),
  });
}

export function useAceptarInvitacion() {
  return useMutation({
    mutationFn: (body: AceptarInvitacionRequest) => post<void>("/auth/aceptar-invitacion", body),
  });
}

/** La caché guarda datos del usuario y sus claves no lo incluyen. */
export function olvidarDatosDeSesion() {
  setAccessToken(null);
  queryClient.clear();
}

export function useCerrarSesion() {
  const cerrar = useSesionStore((s) => s.cerrar);
  return useMutation({
    // Dentro del bloqueo se revoca el token vigente, no el que otra pestaña ya rotó,
    // y ninguna puede volver a guardar uno nuevo antes de que se borre.
    mutationFn: () =>
      conBloqueoDeSesion(async () => {
        const refreshToken = leerRefreshGuardado();
        try {
          if (refreshToken) await post<void>("/auth/logout", { refreshToken });
        } finally {
          cerrar();
        }
      }),
    onSettled: olvidarDatosDeSesion,
  });
}

/**
 * Ya no recibe `setError`: `ErrorPayload` no trae `errores[]`, así que no hay
 * forma de saber a qué campo pertenece el fallo. `GlobalExceptionMapper` reduce
 * la `ConstraintViolationException` al *primer* mensaje y lo manda pelado.
 */
export function useActualizarPerfil() {
  return useMutation({
    mutationFn: (body: PerfilActualizarRequest) => putValidado("/perfil", perfilSchema, body),
    // La cabecera pinta el usuario de la sesión: sin esto seguía el nombre viejo.
    onSuccess: ({ nombre, email }, pedido) => {
      const { usuario } = useSesionStore.getState();
      if (usuario) useSesionStore.setState({ usuario: { ...usuario, nombre, email } });
      // La respuesta trae el correo vigente: el nuevo no se aplica hasta confirmarlo.
      if (pedido.email.toLowerCase() === email.toLowerCase()) {
        toast.success("Perfil actualizado");
      } else {
        toast.success(
          `Confirma el enlace que enviamos a ${pedido.email}. Hasta entonces tu correo sigue siendo ${email}.`,
        );
      }
    },
    onError: (error) => {
      notificarError(error, "No se pudo actualizar el perfil");
    },
  });
}

export function useCambiarPassword(onSuccess?: () => void) {
  return useMutation({
    mutationFn: (body: PasswordCambiarRequest) => put<void>("/perfil/password", body),
    onSuccess: () => {
      toast.success("Contraseña actualizada");
      onSuccess?.();
    },
    onError: (error) => {
      notificarError(error, "No se pudo cambiar la contraseña");
    },
  });
}
