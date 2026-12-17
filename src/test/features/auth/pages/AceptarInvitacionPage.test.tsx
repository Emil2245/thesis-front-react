import { describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { http } from "msw";

import { renderConProviders } from "@/test/render";
import { problema } from "@/test/handlers";
import { espiar, ultima } from "@/test/espia";
import { server } from "@/test/server";
import { AceptarInvitacionPage } from "@/features/auth/pages/AceptarInvitacionPage";

const RUTA = "/aceptar-invitacion?token=tok-invitacion";

async function rellenarYEnviar(user: ReturnType<typeof renderConProviders>["user"]) {
  await user.type(screen.getByLabelText("Contraseña"), "nueva1234");
  await user.type(screen.getByLabelText("Confirmar contraseña"), "nueva1234");
  await user.click(screen.getByRole("checkbox"));
  await user.click(screen.getByRole("button", { name: "Activar cuenta" }));
}

describe("AceptarInvitacionPage", () => {
  it("manda el token del enlace, la contraseña y la aceptación de la política", async () => {
    const peticiones = espiar();
    const { user } = renderConProviders(<AceptarInvitacionPage />, { ruta: RUTA });

    await rellenarYEnviar(user);

    expect(await screen.findByText(/cuenta activada/i)).toBeInTheDocument();
    await waitFor(() =>
      expect(ultima(peticiones, "POST", "/auth/aceptar-invitacion")?.cuerpo).toEqual({
        token: "tok-invitacion",
        password: "nueva1234",
        passwordConfirmacion: "nueva1234",
        aceptaPolitica: true,
      }),
    );
  });

  it("con la invitación caducada lo explica", async () => {
    server.use(
      http.post("*/api/v1/auth/aceptar-invitacion", () =>
        problema(410, "token-invalido-o-expirado", "Token de invitación inválido o expirado"),
      ),
    );
    const { user } = renderConProviders(<AceptarInvitacionPage />, { ruta: RUTA });

    await rellenarYEnviar(user);

    expect(await screen.findByText(/no es válida o ha expirado/i)).toBeInTheDocument();
  });

  it("sin token no ofrece el formulario", () => {
    renderConProviders(<AceptarInvitacionPage />, { ruta: "/aceptar-invitacion" });

    expect(screen.getByText(/no es válida o ha expirado/i)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
