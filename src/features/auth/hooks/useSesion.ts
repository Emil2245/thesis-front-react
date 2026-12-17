import { useEffect } from "react";
import type { TokenResponse } from "@/api/contract";
import { postValidado } from "@/api/request";
import { setAccessToken, setOnSesionExpirada, setRefrescador } from "@/api/client";
import { tokenSchema } from "@/api/schemas";
import { leerRefreshGuardado, useSesionStore } from "../sesion";

/**
 * El backend rota el refresh token: cada uno sirve una sola vez. Si dos
 * peticiones lo gastan a la vez —varios 401 simultáneos al caducar el acceso, o
 * el doble montaje de StrictMode—, la segunda recibe 401 y cerraba la sesión.
 * Todas comparten el refresh en curso.
 */
let refrescoEnCurso: Promise<TokenResponse> | null = null;
const refrescarUnaVez = (refreshToken: string): Promise<TokenResponse> => {
  refrescoEnCurso ??= postValidado("/auth/refresh", tokenSchema, { refreshToken })
    .then((r) => {
      setAccessToken(r.accessToken);
      useSesionStore
        .getState()
        .iniciar(r.usuario, r.refreshToken ?? refreshToken, !!localStorage.getItem("apu.refresh"));
      return r;
    })
    .finally(() => {
      refrescoEnCurso = null;
    });
  return refrescoEnCurso;
};

export function useBootstrapSesion() {
  useEffect(() => {
    const { cerrar, setCargando } = useSesionStore.getState();

    setRefrescador(async () => {
      const refreshToken = useSesionStore.getState().refreshToken ?? leerRefreshGuardado();
      if (!refreshToken) return null;
      try {
        return (await refrescarUnaVez(refreshToken)).accessToken;
      } catch {
        cerrar();
        return null;
      }
    });

    setOnSesionExpirada(() => {
      cerrar();
      setAccessToken(null);
    });

    const guardado = leerRefreshGuardado();
    if (!guardado) {
      setCargando(false);
      return;
    }
    void (async () => {
      try {
        await refrescarUnaVez(guardado);
      } catch {
        cerrar();
      } finally {
        setCargando(false);
      }
    })();
  }, []);
}
