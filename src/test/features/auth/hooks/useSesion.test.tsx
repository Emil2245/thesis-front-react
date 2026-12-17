import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { StrictMode } from "react";
import { render, waitFor } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";

import { http as cliente, setAccessToken } from "@/api/client";
import { useBootstrapSesion } from "@/features/auth/hooks/useSesion";
import { useSesionStore } from "@/features/auth/sesion";
import { tokenFixture } from "@/test/fixtures/auth";
import { problema } from "@/test/handlers";
import { server } from "@/test/server";

const API = "*/api/v1";

function Arranque() {
  useBootstrapSesion();
  return null;
}

/** Como `TokenService.rotateRefreshToken`: cada refresh sirve una sola vez. */
function refreshRotatorio(inicial: string) {
  let vigente = inicial;
  let usos = 0;
  server.use(
    http.post(`${API}/auth/refresh`, async ({ request }) => {
      const { refreshToken } = (await request.json()) as { refreshToken: string };
      if (refreshToken !== vigente)
        return problema(401, "token-invalido-o-expirado", "Refresh token inválido o expirado");
      usos += 1;
      vigente = `rotado-${usos}`;
      return HttpResponse.json({
        ...tokenFixture,
        accessToken: `acceso-${usos}`,
        refreshToken: vigente,
      });
    }),
  );
  return () => usos;
}

describe("useBootstrapSesion", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    setAccessToken(null);
    useSesionStore.setState({ usuario: null, refreshToken: null, cargando: true });
  });
  afterEach(() => setAccessToken(null));

  it("restaura la sesión con un solo refresh aunque StrictMode monte dos veces", async () => {
    localStorage.setItem("apu.refresh", "inicial");
    const usos = refreshRotatorio("inicial");

    render(
      <StrictMode>
        <Arranque />
      </StrictMode>,
    );

    await waitFor(() => expect(useSesionStore.getState().cargando).toBe(false));
    await new Promise((r) => setTimeout(r, 50));
    expect(usos()).toBe(1);
    expect(useSesionStore.getState().usuario).not.toBeNull();
    expect(localStorage.getItem("apu.refresh")).toBe("rotado-1");
  });

  it("varios 401 simultáneos comparten el refresh y no cierran la sesión", async () => {
    render(<Arranque />);
    useSesionStore.getState().iniciar(tokenFixture.usuario, "inicial", true);
    setAccessToken("caducado");
    const usos = refreshRotatorio("inicial");
    server.use(
      http.get(`${API}/protegido/:n`, async ({ request, params }) => {
        if (request.headers.get("Authorization") === "Bearer acceso-1")
          return HttpResponse.json({ ok: true });
        // El 401 de la tercera llega cuando el refresh de las otras ya terminó.
        if (params.n === "3") await delay(80);
        return problema(401, "token-invalido-o-expirado", "Token expirado");
      }),
    );

    const respuestas = await Promise.all([1, 2, 3].map((n) => cliente.get(`/protegido/${n}`)));

    expect(respuestas.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(usos()).toBe(1);
    expect(useSesionStore.getState().usuario).not.toBeNull();
  });
});
