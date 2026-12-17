import { describe, expect, it } from "vitest";
import { renderConProviders } from "@/test/render";
import { screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { delay, http, HttpResponse } from "msw";
import { problema } from "@/test/handlers";
import { server } from "@/test/server";
import { VerificarEmailPage } from "@/features/auth/pages/VerificarEmailPage";

const API = "*/api/v1";

describe("VerificarEmailPage", () => {
  it("muestra éxito con token válido", async () => {
    renderConProviders(<VerificarEmailPage />, { ruta: "/verificar-email?token=valido" });

    await waitFor(() => {
      expect(screen.getByText(/correo verificado/i)).toBeInTheDocument();
    });
  });

  // El token es de un solo uso: el backend responde 204 la primera vez y 410 a
  // partir de la segunda. Un segundo POST convertía un correo ya verificado en
  // «El enlace ha expirado».
  it("consume el token una sola vez, también con el doble montaje de StrictMode", async () => {
    let usos = 0;
    server.use(
      http.post(`${API}/auth/verificar-email`, async () => {
        const primero = (usos += 1) === 1;
        // Con respuesta inmediata el defecto no se ve: el bucle de reenvíos
        // necesita que la petición tarde más que un render.
        await delay(20);
        return primero
          ? new HttpResponse(null, { status: 204 })
          : problema(410, "token-invalido-o-expirado", "Token inválido o expirado");
      }),
    );

    renderConProviders(
      <StrictMode>
        <VerificarEmailPage />
      </StrictMode>,
      { ruta: "/verificar-email?token=un-solo-uso" },
    );

    expect(await screen.findByText(/correo verificado/i)).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 50));
    expect(usos).toBe(1);
    expect(screen.queryByText(/enlace ha expirado/i)).not.toBeInTheDocument();
  });

  it("ante un fallo del servidor lo dice y deja reintentar", async () => {
    let usos = 0;
    server.use(
      http.post(`${API}/auth/verificar-email`, () => {
        usos += 1;
        return usos === 1
          ? problema(500, "servidor", "Error interno del servidor")
          : new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = renderConProviders(<VerificarEmailPage />, {
      ruta: "/verificar-email?token=valido",
    });

    expect(await screen.findByRole("alert")).toHaveTextContent("Error interno del servidor");
    await user.click(screen.getByRole("button", { name: /reintentar/i }));
    expect(await screen.findByText(/correo verificado/i)).toBeInTheDocument();
  });

  it("muestra expirado con token inválido", async () => {
    server.use(
      http.post(`${API}/auth/verificar-email`, () =>
        problema(410, "token-invalido-o-expirado", "Token inválido o expirado"),
      ),
    );

    renderConProviders(<VerificarEmailPage />, { ruta: "/verificar-email?token=expirado" });

    await waitFor(() => {
      expect(screen.getByText(/enlace ha expirado/i)).toBeInTheDocument();
    });
  });

  it("muestra estado revisar sin token", () => {
    renderConProviders(<VerificarEmailPage />, { ruta: "/verificar-email?email=ana@ejemplo.ec" });

    expect(screen.getByText(/revisa tu bandeja/i)).toBeInTheDocument();
  });
});
