import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StrictMode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { delay, http, HttpResponse } from "msw";
import { QueryClientProvider } from "@tanstack/react-query";
import { toast } from "sonner";

import { queryClient } from "@/api/queryClient";
import { getAccessToken, http as cliente, setAccessToken } from "@/api/client";
import { useBootstrapSesion } from "@/features/auth/hooks/useSesion";
import { LoginPage } from "@/features/auth/pages/LoginPage";
import { useSesionStore } from "@/features/auth/sesion";
import { RutaPrivada } from "@/routes/Guards";
import { crearQueryClient } from "@/test/render";
import { tokenFixture } from "@/test/fixtures/auth";
import { problema } from "@/test/handlers";
import { server } from "@/test/server";

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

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

describe("sesión recordada en varias pestañas", () => {
  const protegido = (acceso: string) =>
    http.get(`${API}/protegido`, ({ request }) =>
      request.headers.get("Authorization") === `Bearer ${acceso}`
        ? HttpResponse.json({ ok: true })
        : problema(401, "token-invalido-o-expirado", "Token expirado"),
    );
  const abrir = (token: string, recordar = true) => {
    render(<Arranque />);
    useSesionStore.getState().iniciar(tokenFixture.usuario, token, recordar);
    setAccessToken("caducado");
  };

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    useSesionStore.setState({ usuario: null, refreshToken: null, cargando: true });
  });
  afterEach(() => {
    setAccessToken(null);
    Reflect.deleteProperty(navigator, "locks");
  });

  it("gasta el token que otra pestaña ya rotó, no el que tenía en memoria", async () => {
    abrir("viejo");
    localStorage.setItem("apu.refresh", "rotado-por-otra");
    const usos = refreshRotatorio("rotado-por-otra");
    server.use(protegido("acceso-1"));

    await expect(cliente.get("/protegido")).resolves.toMatchObject({ status: 200 });
    expect(usos()).toBe(1);
    expect(localStorage.getItem("apu.refresh")).toBe("rotado-1");
  });

  it("espera el bloqueo de la otra pestaña y relee el token al obtenerlo", async () => {
    abrir("viejo");
    const pedidos: string[] = [];
    Object.defineProperty(navigator, "locks", {
      configurable: true,
      value: {
        request: async (nombre: string, tarea: () => Promise<unknown>) => {
          pedidos.push(nombre);
          await delay(20);
          localStorage.setItem("apu.refresh", "rotado-por-otra");
          return tarea();
        },
      },
    });
    const usos = refreshRotatorio("rotado-por-otra");
    server.use(protegido("acceso-1"));

    await expect(cliente.get("/protegido")).resolves.toMatchObject({ status: 200 });
    expect(pedidos).toHaveLength(1);
    expect(usos()).toBe(1);
  });

  it("sin Web Locks, perder la carrera no borra el token de la ganadora", async () => {
    abrir("viejo");
    // La ganadora ya canjeó «viejo», pero guarda su token después de nuestro 401.
    const usos = refreshRotatorio("rotado-por-otra");
    server.use(protegido("acceso-1"));
    setTimeout(() => localStorage.setItem("apu.refresh", "rotado-por-otra"), 120);

    await expect(cliente.get("/protegido")).resolves.toMatchObject({ status: 200 });
    expect(usos()).toBe(1);
    expect(useSesionStore.getState().usuario).not.toBeNull();
  });

  it("si el token guardado es el rechazado, la sesión termina y se borra", async () => {
    abrir("revocado");
    refreshRotatorio("otro");
    server.use(protegido("acceso-1"));

    await expect(cliente.get("/protegido")).rejects.toMatchObject({ status: 401 });
    expect(localStorage.getItem("apu.refresh")).toBeNull();
    expect(useSesionStore.getState().usuario).toBeNull();
  });

  it("si el servidor rechaza la contraseña de prueba, cierra la sesión, dice por qué y no insiste", async () => {
    const mensaje = "Esta cuenta de administrador tiene una contraseña de prueba, que es pública.";
    abrir("de-prueba");
    let renovaciones = 0;
    server.use(
      protegido("acceso-1"),
      http.post(`${API}/auth/refresh`, () => {
        renovaciones += 1;
        return problema(403, "clave-publica", mensaje);
      }),
    );

    await expect(cliente.get("/protegido")).rejects.toMatchObject({ status: 401 });
    expect(renovaciones).toBe(1);
    expect(localStorage.getItem("apu.refresh")).toBeNull();
    expect(useSesionStore.getState().usuario).toBeNull();
    expect(toast.error).toHaveBeenCalledExactlyOnceWith(mensaje, expect.anything());
  });

  it("un 500 al refrescar no borra el token que comparten las demás", async () => {
    abrir("vigente");
    server.use(
      protegido("acceso-1"),
      http.post(`${API}/auth/refresh`, () => problema(500, "servidor", "Error interno")),
    );

    await expect(cliente.get("/protegido")).rejects.toMatchObject({ status: 401 });
    expect(localStorage.getItem("apu.refresh")).toBe("vigente");
  });

  it("cerrar sesión en otra pestaña cierra ésta", () => {
    abrir("vigente");
    localStorage.removeItem("apu.refresh");
    window.dispatchEvent(new StorageEvent("storage", { key: "apu.refresh", newValue: null }));

    expect(useSesionStore.getState().usuario).toBeNull();
    expect(getAccessToken()).toBeNull();
  });

  it("una sesión no recordada no se entera del cierre de las recordadas", () => {
    abrir("privado", false);
    window.dispatchEvent(new StorageEvent("storage", { key: "apu.refresh", newValue: null }));

    expect(useSesionStore.getState().usuario).not.toBeNull();
  });

  it("cuando otra pestaña verifica un correo, comprueba la sesión y la cierra si fue revocada", async () => {
    abrir("revocado", false);
    refreshRotatorio("otro");
    const otra = new BroadcastChannel("apu.sesion.comprobar");
    otra.postMessage(null);

    await waitFor(() => expect(useSesionStore.getState().usuario).toBeNull());
    otra.close();
  });

  describe("cuenta dada de baja con la sesión abierta", () => {
    const rechazar = (codigo: string, mensaje: string) =>
      server.use(
        http.get(`${API}/protegido/:n`, async ({ params }) => {
          if (params.n === "2") await delay(30);
          return problema(403, codigo, mensaje);
        }),
      );

    async function abrir() {
      render(
        <QueryClientProvider client={crearQueryClient()}>
          <MemoryRouter initialEntries={["/proyectos"]}>
            <Arranque />
            <Routes>
              <Route element={<RutaPrivada />}>
                <Route path="/proyectos" element={<p>Mis proyectos</p>} />
              </Route>
              <Route path="/login" element={<LoginPage />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>,
      );
      // Al arrancar se renueva el acceso; a partir de ahí manda el que se ponga aquí.
      await waitFor(() => expect(getAccessToken()).toBe(tokenFixture.accessToken));
      setAccessToken("acceso");
    }

    beforeEach(() => useSesionStore.getState().iniciar(tokenFixture.usuario, "refresco", true));

    it("cierra la sesión una sola vez y /login dice por qué", async () => {
      await abrir();
      rechazar("cuenta-desactivada", "La cuenta está desactivada");
      const cierres = vi.spyOn(useSesionStore.getState(), "expirar");
      queryClient.setQueryData(["proyectos"], "datos de la cuenta");

      const fallos = await Promise.allSettled([
        cliente.get("/protegido/1"),
        cliente.get("/protegido/3"),
        cliente.get("/protegido/2"),
      ]);

      expect(fallos.every((f) => f.status === "rejected")).toBe(true);
      expect(cierres).toHaveBeenCalledTimes(1);
      cierres.mockRestore();
      expect(getAccessToken()).toBeNull();
      expect(localStorage.getItem("apu.refresh")).toBeNull();
      // Quien entre después en este navegador no ve lo de la cuenta anterior.
      expect(queryClient.getQueryCache().getAll()).toEqual([]);
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Tu cuenta ha sido desactivada. Contacta al administrador.",
      );
    });

    it("una respuesta tardía no cierra la sesión de quien entró después", async () => {
      await abrir();
      rechazar("cuenta-desactivada", "La cuenta está desactivada");
      const tardia = cliente.get("/protegido/2");
      await new Promise((listo) => setTimeout(listo, 5));
      useSesionStore.getState().iniciar(tokenFixture.usuario, "otro-refresco", true);
      setAccessToken("otro-acceso");

      await expect(tardia).rejects.toBeDefined();
      expect(getAccessToken()).toBe("otro-acceso");
      expect(screen.getByText("Mis proyectos")).toBeInTheDocument();
    });

    it("un 403 por permisos no cierra nada", async () => {
      await abrir();
      rechazar("acceso-denegado", "No posee los permisos necesarios");

      await expect(cliente.get("/protegido/1")).rejects.toBeDefined();
      expect(getAccessToken()).toBe("acceso");
      expect(screen.getByText("Mis proyectos")).toBeInTheDocument();
    });
  });
});
