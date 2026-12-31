import { create } from "zustand";
import type { UsuarioResponse } from "@/api/contract";

export const CLAVE_REFRESH = "apu.refresh";

interface EstadoSesion {
  usuario: UsuarioResponse | null;
  refreshToken: string | null;
  cargando: boolean;
  /** La sesión se cerró porque dieron de baja la cuenta: `/login` lo explica. */
  cuentaDesactivada: boolean;
  iniciar: (u: UsuarioResponse, refresh: string | null, recordar: boolean) => void;
  /** Cierre a propósito: borra el token guardado aunque otra pestaña ya lo haya rotado. */
  cerrar: () => void;
  /** Cierre porque `usado` ya no sirve: respeta el token guardado si es otro. */
  expirar: (usado: string | null) => void;
  setCargando: (v: boolean) => void;
}

export const useSesionStore = create<EstadoSesion>((set, get) => ({
  usuario: null,
  refreshToken: null,
  cargando: true,
  cuentaDesactivada: false,
  iniciar: (usuario, refreshToken, recordar) => {
    if (refreshToken) {
      (recordar ? localStorage : sessionStorage).setItem(CLAVE_REFRESH, refreshToken);
      if (recordar) sessionStorage.removeItem(CLAVE_REFRESH);
    }
    set({ usuario, refreshToken, cargando: false, cuentaDesactivada: false });
  },
  cerrar: () => {
    // Una sesión no recordada no comparte el token de las demás pestañas.
    const { refreshToken } = get();
    const propia = refreshToken !== null && refreshToken === sessionStorage.getItem(CLAVE_REFRESH);
    if (!propia) localStorage.removeItem(CLAVE_REFRESH);
    sessionStorage.removeItem(CLAVE_REFRESH);
    set({ usuario: null, refreshToken: null, cargando: false });
  },
  expirar: (usado) => {
    for (const almacen of [localStorage, sessionStorage]) {
      if (usado !== null && almacen.getItem(CLAVE_REFRESH) === usado) {
        almacen.removeItem(CLAVE_REFRESH);
      }
    }
    set({ usuario: null, refreshToken: null, cargando: false });
  },
  setCargando: (cargando) => set({ cargando }),
}));

/** La sesión no recordada vive en `sessionStorage`, que es privado de la pestaña, y va primero. */
export const leerRefreshGuardado = (): string | null =>
  sessionStorage.getItem(CLAVE_REFRESH) ?? localStorage.getItem(CLAVE_REFRESH);

/** Si el token guardado es el de `localStorage`, que comparten todas las pestañas. */
export const esSesionRecordada = () => sessionStorage.getItem(CLAVE_REFRESH) === null;

/** Web Locks sólo existe en contexto seguro (HTTPS o `localhost`). */
export const hayBloqueos = () => "locks" in navigator && !!navigator.locks;

/**
 * Serializa entre pestañas lo que gasta o revoca el token compartido. Dentro
 * hay que volver a leerlo: otra pestaña pudo rotarlo durante la espera.
 */
export const conBloqueoDeSesion = <T>(tarea: () => Promise<T>): Promise<T> =>
  esSesionRecordada() && hayBloqueos()
    ? (navigator.locks.request(CLAVE_REFRESH, tarea) as Promise<T>)
    : tarea();

export const esSuperAdmin = (u: UsuarioResponse | null) => u?.rol === "SUPER_ADMIN";
