import { useEffect } from "react";
import { toast } from "sonner";
import type { TokenResponse } from "@/api/contract";
import { ApiError } from "@/api/problem";
import { queryClient } from "@/api/queryClient";
import { postValidado } from "@/api/request";
import {
  setAccessToken,
  setOnCuentaDesactivada,
  setOnSesionExpirada,
  setRefrescador,
} from "@/api/client";
import { tokenSchema } from "@/api/schemas";
import {
  CLAVE_REFRESH,
  conBloqueoDeSesion,
  esSesionRecordada,
  hayBloqueos,
  leerRefreshGuardado,
  useSesionStore,
} from "../sesion";

/** Sin Web Locks, lo que se espera a que guarde su token la pestaña que ganó el refresh. */
const ESPERA_SIN_BLOQUEO_MS = 300;

const esRechazo = (e: unknown) => e instanceof ApiError && (e.status === 401 || e.status === 403);

/** Deja esta pestaña sin sesión; el token guardado sólo se borra si es `usado`. */
const terminar = (usado: string | null) => {
  setAccessToken(null);
  useSesionStore.getState().expirar(usado);
  queryClient.clear();
};

/** Gasta el token guardado; `null` si la sesión ha terminado. */
async function refrescar(): Promise<TokenResponse | null> {
  const { iniciar } = useSesionStore.getState();
  let usado = leerRefreshGuardado();
  while (usado) {
    const recordada = esSesionRecordada();
    try {
      const r: TokenResponse = await postValidado("/auth/refresh", tokenSchema, {
        refreshToken: usado,
      });
      const anterior = useSesionStore.getState().usuario;
      setAccessToken(r.accessToken);
      iniciar(r.usuario, r.refreshToken ?? usado, recordada);
      // Otra pestaña entró con otra cuenta: lo que hay en caché es de la anterior.
      if (anterior && anterior.id !== r.usuario.id) void queryClient.resetQueries();
      return r;
    } catch (e) {
      // Un fallo de red o un 5xx no dice nada del token: se conserva guardado.
      if (!esRechazo(e)) break;
      if (recordada && !hayBloqueos()) {
        await new Promise((listo) => setTimeout(listo, ESPERA_SIN_BLOQUEO_MS));
      }
      const guardado = leerRefreshGuardado();
      if (guardado === usado) {
        terminar(usado);
        // Sin decirlo, el administrador vería la entrada sin saber por qué lo sacaron.
        if (e instanceof ApiError && e.is("clave-publica")) {
          toast.error(e.problem.mensaje, { id: "clave-publica", duration: 15_000 });
        }
        return null;
      }
      usado = guardado;
    }
  }
  terminar(null);
  return null;
}

/**
 * El backend rota el refresh token: cada uno sirve una sola vez. Dentro de la
 * pestaña, los 401 simultáneos y el doble montaje de StrictMode comparten el
 * refresh en curso; entre pestañas lo ordena `conBloqueoDeSesion`.
 */
let refrescoEnCurso: Promise<TokenResponse | null> | null = null;
const refrescarUnaVez = () => {
  refrescoEnCurso ??= conBloqueoDeSesion(refrescar).finally(() => {
    refrescoEnCurso = null;
  });
  return refrescoEnCurso;
};

const CANAL_COMPROBAR = "apu.sesion.comprobar";

/**
 * Pregunta al backend si la sesión sigue viva, aquí y en las demás pestañas.
 * Confirmar un cambio de correo revoca las sesiones, pero la respuesta es el
 * mismo 204 que el de verificar un registro: sólo el refresh las distingue.
 */
export async function comprobarSesiones(): Promise<boolean> {
  const canal = new BroadcastChannel(CANAL_COMPROBAR);
  canal.postMessage(null);
  canal.close();
  // Un refresh ya en vuelo pudo resolverse antes de la revocación: no vale.
  await refrescoEnCurso;
  return (await refrescarUnaVez()) !== null;
}

export function useBootstrapSesion() {
  useEffect(() => {
    const { setCargando } = useSesionStore.getState();

    setRefrescador(async () => (await refrescarUnaVez())?.accessToken ?? null);

    setOnSesionExpirada(() => terminar(null));
    setOnCuentaDesactivada(() => {
      // Core ya anuló el token de esta sesión: no se deja guardado.
      const { refreshToken } = useSesionStore.getState();
      useSesionStore.setState({ cuentaDesactivada: true });
      terminar(refreshToken);
    });

    // `storage` sólo llega a las otras pestañas: si el token compartido
    // desaparece es que una cerró la sesión.
    const alCambiarAlmacen = (e: StorageEvent) => {
      if (e.key !== null && e.key !== CLAVE_REFRESH) return;
      if (!useSesionStore.getState().usuario || leerRefreshGuardado()) return;
      terminar(null);
    };
    window.addEventListener("storage", alCambiarAlmacen);

    const canal = new BroadcastChannel(CANAL_COMPROBAR);
    canal.onmessage = () => {
      if (useSesionStore.getState().usuario) void refrescarUnaVez();
    };

    if (leerRefreshGuardado()) void refrescarUnaVez().finally(() => setCargando(false));
    else setCargando(false);

    return () => {
      window.removeEventListener("storage", alCambiarAlmacen);
      canal.close();
    };
  }, []);
}
