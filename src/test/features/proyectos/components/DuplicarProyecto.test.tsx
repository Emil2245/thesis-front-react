import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { Route, Routes, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { useSesionStore } from "@/features/auth/sesion";
import { DialogoCopiarProyecto } from "@/features/proyectos/components/DialogoCopiarProyecto";
import { ListaProyectosPage } from "@/features/proyectos/pages/ListaProyectosPage";
import { ResumenProyectoPage } from "@/features/proyectos/pages/ResumenProyectoPage";
import { espiar, ultima } from "@/test/espia";
import { usuarioFixture } from "@/test/fixtures/auth";
import { PROYECTO_1, PROYECTO_2, proyectoDetalleFixture } from "@/test/fixtures/proyectos";
import { problema, PROYECTO_COPIADO } from "@/test/handlers";
import { renderConProviders } from "@/test/render";
import { server } from "@/test/server";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const API = "*/api/v1";

const Ruta = () => <p data-testid="ruta">{useLocation().pathname}</p>;

const abrir = (ruta: string) =>
  renderConProviders(
    <>
      <Ruta />
      <Routes>
        <Route path="/proyectos" element={<ListaProyectosPage />} />
        <Route path="/proyectos/:id" element={<ResumenProyectoPage />} />
      </Routes>
    </>,
    { ruta },
  );

const conCopiaVisible = () =>
  server.use(
    http.get(`${API}/proyectos/${PROYECTO_COPIADO}`, () =>
      HttpResponse.json({
        ...proyectoDetalleFixture,
        id: PROYECTO_COPIADO,
        nombreProyecto: "Copia de Puente Ambato",
      }),
    ),
  );

describe("duplicar un proyecto propio", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSesionStore.setState({ usuario: usuarioFixture, cargando: false });
  });

  it("desde el resumen propone otro nombre, dice que conserva los precios y abre la copia", async () => {
    conCopiaVisible();
    const peticiones = espiar();
    const { user } = abrir(`/proyectos/${PROYECTO_1}`);
    await user.click(await screen.findByRole("button", { name: "Más acciones" }));
    await user.click(screen.getByRole("menuitem", { name: "Duplicar" }));

    expect(
      await screen.findByRole("dialog", { name: "Duplicar proyecto" }),
    ).toHaveAccessibleDescription(/conserva los precios de este proyecto/);
    expect(screen.getByLabelText("Nombre de la copia")).toHaveValue("Copia de Puente Ambato");
    expect(screen.queryByText(/base del sistema/)).not.toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Todo" })).toHaveAccessibleDescription(/firmantes/);
    expect(
      screen.getByRole("radio", { name: "Solo estructura y precios" }),
    ).toHaveAccessibleDescription(/sin cronograma ni firmantes/);
    await user.click(screen.getByRole("button", { name: "Duplicar" }));

    expect(
      await screen.findByRole("heading", { name: "Copia de Puente Ambato" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("ruta")).toHaveTextContent(`/proyectos/${PROYECTO_COPIADO}`);
    // La página del resumen es la misma: el diálogo no puede quedarse abierto sobre la copia.
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(ultima(peticiones, "POST", `/proyectos/${PROYECTO_1}/copias`)?.cuerpo).toEqual({
      nombre: "Copia de Puente Ambato",
      contenido: "TODO",
    });
    expect(toast.success).toHaveBeenCalledExactlyOnceWith("Copia creada");
  });

  it("desde la lista duplica el proyecto de esa fila, solo la estructura", async () => {
    conCopiaVisible();
    const peticiones = espiar();
    const { user } = abrir("/proyectos");
    await user.click(await screen.findByRole("button", { name: "Acciones de Vía Quito Sur" }));
    await user.click(screen.getByRole("menuitem", { name: "Duplicar" }));
    await user.click(await screen.findByRole("radio", { name: "Solo estructura y precios" }));
    await user.click(screen.getByRole("button", { name: "Duplicar" }));

    await waitFor(() =>
      expect(screen.getByTestId("ruta")).toHaveTextContent(`/proyectos/${PROYECTO_COPIADO}`),
    );
    expect(ultima(peticiones, "POST", `/proyectos/${PROYECTO_2}/copias`)?.cuerpo).toEqual({
      nombre: "Copia de Vía Quito Sur",
      contenido: "ESTRUCTURA",
    });
  });

  it("dos pulsaciones seguidas crean una sola copia", async () => {
    conCopiaVisible();
    const peticiones = espiar();
    const { user } = abrir(`/proyectos/${PROYECTO_1}`);
    await user.click(await screen.findByRole("button", { name: "Más acciones" }));
    await user.click(screen.getByRole("menuitem", { name: "Duplicar" }));
    await user.dblClick(await screen.findByRole("button", { name: "Duplicar" }));

    await screen.findByRole("heading", { name: "Copia de Puente Ambato" });
    expect(peticiones.filter((p) => p.ruta.endsWith("/copias"))).toHaveLength(1);
  });

  it("un nombre de 200 caracteres se recorta para que quepa «Copia de»", async () => {
    const peticiones = espiar();
    const { user } = renderConProviders(
      <DialogoCopiarProyecto
        proyecto={{ id: PROYECTO_1, nombreProyecto: "x".repeat(200) }}
        onClose={() => {}}
      />,
    );
    const nombre = `Copia de ${"x".repeat(191)}`;
    expect(screen.getByLabelText("Nombre de la copia")).toHaveValue(nombre);
    await user.click(screen.getByRole("button", { name: "Duplicar" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(ultima(peticiones, "POST", /copias$/)?.cuerpo).toMatchObject({ nombre });
  });

  it("si el proyecto ya no existe, lo dice, cierra y recarga la lista", async () => {
    server.use(
      http.post(`${API}/proyectos/:id/copias`, () =>
        problema(404, "no-encontrado", "Proyecto no encontrado"),
      ),
    );
    const peticiones = espiar();
    const { user } = abrir("/proyectos");
    await user.click(await screen.findByRole("button", { name: "Acciones de Puente Ambato" }));
    await user.click(screen.getByRole("menuitem", { name: "Duplicar" }));
    await user.click(await screen.findByRole("button", { name: "Duplicar" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(toast.error).toHaveBeenCalledExactlyOnceWith("Este proyecto ya no existe");
    await waitFor(() =>
      expect(
        peticiones.filter((p) => p.metodo === "GET" && p.ruta.endsWith("/proyectos")),
      ).toHaveLength(2),
    );
  });
});
