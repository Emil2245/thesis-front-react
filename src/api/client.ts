import axios, { AxiosError } from "axios";
import { API_BASE_URL } from "@/lib/env";
import { ApiError, problemDesconocido, type Problem } from "./problem";
import { errorPayloadSchema } from "./schemas";
import type { DocumentoPreflightResponse } from "./contract";

/**
 * El 409 de `POST /documentos/{presupuesto|apus}/{id}/exportaciones` no tiene
 * codigo/mensaje de Problem: conserva su DTO validado (lo lanza `exportaciones.ts`).
 */
export class DocumentoPreflightError extends Error {
  readonly status = 409;
  readonly preflight: DocumentoPreflightResponse;

  constructor(preflight: DocumentoPreflightResponse) {
    super(preflight.bloqueos.map((bloqueo) => bloqueo.mensaje).join("\n"));
    this.preflight = preflight;
    this.name = "DocumentoPreflightError";
  }
}

// Sin `Content-Type` por defecto a propósito: axios lo pone solo (JSON para
// objetos planos, multipart con boundary para FormData). Fijarlo aquí hacía que
// `transformRequest` serializara todo FormData a JSON y perdiera el fichero.
export const http = axios.create({
  baseURL: API_BASE_URL,
});

let accessToken: string | null = null;
export const setAccessToken = (t: string | null) => {
  accessToken = t;
};
export const getAccessToken = () => accessToken;

let refrescar: (() => Promise<string | null>) | null = null;
export const setRefrescador = (f: typeof refrescar) => {
  refrescar = f;
};

let onSesionExpirada: (() => void) | null = null;
export const setOnSesionExpirada = (f: typeof onSesionExpirada) => {
  onSesionExpirada = f;
};

http.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

let onCuentaDesactivada: (() => void) | null = null;
export const setOnCuentaDesactivada = (f: typeof onCuentaDesactivada) => {
  onCuentaDesactivada = f;
};

// El backend pagina con { items, total }; el contrato interno usa { contenido, totalElementos }.
const normalizarPaginado = (data: unknown): unknown => {
  if (data !== null && typeof data === "object" && "items" in data && !("contenido" in data)) {
    const { items, total, ...resto } = data as { items: unknown; total?: number };
    if (!Array.isArray(items)) return data;
    return { ...resto, contenido: items, totalElementos: total ?? items.length };
  }
  return data;
};

http.interceptors.response.use(
  (r) => {
    r.data = normalizarPaginado(r.data);
    return r;
  },
  async (error: AxiosError<Problem>) => {
    const original = error.config as typeof error.config & { _reintentado?: boolean };
    const status = error.response?.status ?? 0;

    if (status === 401 && original && !original._reintentado && !original.url?.includes("/auth/")) {
      original._reintentado = true;
      // Si otro 401 ya renovó el acceso mientras esta petición viajaba, basta con
      // repetirla: refrescar de nuevo gastaría otro refresh token.
      const renovado =
        accessToken && original.headers.Authorization !== `Bearer ${accessToken}`
          ? accessToken
          : null;
      const nuevo = renovado ?? (refrescar ? await refrescar() : null);
      if (nuevo) {
        setAccessToken(nuevo);
        return http(original);
      }
      onSesionExpirada?.();
    }

    const datos: unknown = error.response?.data;

    // El cuerpo de error también es frontera de confianza: se valida en vez de
    // castearse. Si no trae `{codigo, mensaje}` no se hace pasar por un error
    // del contrato —`is()` daría false contra un código inventado— y cae a uno
    // sintético del cliente.
    const cuerpo = errorPayloadSchema.safeParse(datos);
    const fallo = new ApiError(cuerpo.success ? cuerpo.data : problemDesconocido(status), status);
    // Dieron de baja la cuenta: se cierra la sesión. Solo si la petición llevaba el token vigente:
    // al cerrarla deja de haberlo, y así ni las demás peticiones que fallen a la vez ni una
    // respuesta tardía de otra cuenta la cierran otra vez.
    if (
      status === 403 &&
      fallo.is("cuenta-desactivada") &&
      !original?.url?.includes("/auth/") &&
      accessToken &&
      original?.headers.Authorization === `Bearer ${accessToken}`
    ) {
      onCuentaDesactivada?.();
    }
    throw fallo;
  },
);
