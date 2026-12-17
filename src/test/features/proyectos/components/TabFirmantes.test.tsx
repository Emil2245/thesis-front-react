import { describe, expect, it, beforeEach, vi } from "vitest";
import { toast } from "sonner";
import { renderConProviders } from "@/test/render";
import { screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { problema } from "@/test/handlers";
import { server } from "@/test/server";
import { TabFirmantes } from "@/features/proyectos/components/TabFirmantes";
import { useSesionStore } from "@/features/auth/sesion";
import { usuarioFixture } from "@/test/fixtures/auth";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const API = "*/api/v1";

describe("TabFirmantes", () => {
  beforeEach(() => {
    useSesionStore.setState({ usuario: usuarioFixture, cargando: false });
  });

  it("lista firmantes del proyecto", async () => {
    renderConProviders(
      <Routes>
        <Route
          path="/proyectos/:id"
          element={<TabFirmantes proyectoId={"01927f4e-1a2b-7c3d-8e4f-000000000001"} />}
        />
      </Routes>,
      { ruta: "/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001" },
    );

    await waitFor(() => {
      expect(screen.getByText(/ing. juan pérez/i)).toBeInTheDocument();
    });
  });

  it("dice por qué el backend rechazó el firmante", async () => {
    const motivo = "Ya existe un firmante con ese rol y orden";
    server.use(
      http.post(`${API}/proyectos/:id/firmantes`, () => problema(400, "validacion", motivo)),
    );
    const { user } = renderConProviders(
      <TabFirmantes proyectoId={"01927f4e-1a2b-7c3d-8e4f-000000000001"} />,
    );

    await user.click(screen.getByRole("button", { name: /agregar/i }));
    await user.type(screen.getByLabelText("Nombre"), "Ing. Dos");
    await user.type(screen.getByLabelText("Cargo"), "Revisor");
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(motivo));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("muestra vacío cuando no hay firmantes", async () => {
    server.use(http.get(`${API}/proyectos/:id/firmantes`, () => HttpResponse.json([])));

    renderConProviders(
      <Routes>
        <Route
          path="/proyectos/:id"
          element={<TabFirmantes proyectoId={"01927f4e-1a2b-7c3d-8e4f-000000000002"} />}
        />
      </Routes>,
      { ruta: "/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000002" },
    );

    await waitFor(() => {
      expect(screen.getByText(/sin firmantes registrados/i)).toBeInTheDocument();
    });
  });
});
