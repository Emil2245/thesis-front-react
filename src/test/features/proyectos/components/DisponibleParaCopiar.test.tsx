import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { Route, Routes } from "react-router-dom";
import { toast } from "sonner";
import { useSesionStore } from "@/features/auth/sesion";
import { ListaProyectosPage } from "@/features/proyectos/pages/ListaProyectosPage";
import { ResumenProyectoPage } from "@/features/proyectos/pages/ResumenProyectoPage";
import { espiar, ultima } from "@/test/espia";
import { adminFixture, usuarioFixture } from "@/test/fixtures/auth";
import {
  PROYECTO_1,
  PROYECTO_2,
  proyectoDetalleFixture,
  proyectosFixture,
} from "@/test/fixtures/proyectos";
import { problema } from "@/test/handlers";
import { renderConProviders } from "@/test/render";
import { server } from "@/test/server";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const API = "*/api/v1";
const ETIQUETA = "Disponible para copiar";

const abrir = (ruta: string) =>
  renderConProviders(
    <Routes>
      <Route path="/proyectos" element={<ListaProyectosPage />} />
      <Route path="/proyectos/:id" element={<ResumenProyectoPage />} />
    </Routes>,
    { ruta },
  );

/** Puente Ambato ya está marcado, en la lista y en el detalle. */
const conProyectoMarcado = () =>
  server.use(
    http.get(`${API}/proyectos`, () =>
      HttpResponse.json({
        items: proyectosFixture.map((p) => ({ ...p, disponibleParaCopiar: p.id === PROYECTO_1 })),
        page: 0,
        size: 25,
        total: 3,
        totalPaginas: 1,
      }),
    ),
    http.get(`${API}/proyectos/${PROYECTO_1}`, () =>
      HttpResponse.json({ ...proyectoDetalleFixture, disponibleParaCopiar: true }),
    ),
  );

describe("disponible para copiar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSesionStore.setState({ usuario: adminFixture, cargando: false });
  });

  it("el administrador lo marca desde el resumen, tras leer qué implica", async () => {
    const peticiones = espiar();
    const { user } = abrir(`/proyectos/${PROYECTO_1}`);
    await user.click(await screen.findByRole("button", { name: "Más acciones" }));
    expect(screen.queryByText(ETIQUETA)).not.toBeInTheDocument();
    await user.click(screen.getByRole("menuitem", { name: "Hacer disponible para copiar" }));

    const dialogo = await screen.findByRole("alertdialog");
    expect(dialogo).toHaveTextContent(/Cualquier usuario podrá copiar «Puente Ambato» tal como/);
    expect(dialogo).toHaveTextContent(/con los precios vigentes de la base del sistema/);
    expect(dialogo).toHaveTextContent(/las copias ya hechas no cambian/);
    expect(ultima(peticiones, "PUT", /disponible/)).toBeUndefined();
    await user.click(screen.getByRole("button", { name: "Hacer disponible" }));

    expect(await screen.findByText(ETIQUETA)).toBeInTheDocument();
    const p = ultima(peticiones, "PUT", `/proyectos/${PROYECTO_1}/disponible-para-copiar`);
    expect(p?.cuerpo).toEqual({ disponible: true });
    expect(toast.success).toHaveBeenCalledWith("Proyecto disponible para copiar");
  });

  it("y lo retira", async () => {
    conProyectoMarcado();
    const peticiones = espiar();
    const { user } = abrir(`/proyectos/${PROYECTO_1}`);
    expect(await screen.findByText(ETIQUETA)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Más acciones" }));
    await user.click(screen.getByRole("menuitem", { name: "Retirar de los ejemplos" }));
    expect(await screen.findByRole("alertdialog")).toHaveTextContent(
      "Las copias ya hechas no cambian.",
    );
    await user.click(screen.getByRole("button", { name: "Retirar" }));

    await waitFor(() => expect(screen.queryByText(ETIQUETA)).not.toBeInTheDocument());
    expect(ultima(peticiones, "PUT", /disponible-para-copiar$/)?.cuerpo).toEqual({
      disponible: false,
    });
  });

  it("cancelar no cambia nada", async () => {
    const peticiones = espiar();
    const { user } = abrir(`/proyectos/${PROYECTO_1}`);
    await user.click(await screen.findByRole("button", { name: "Más acciones" }));
    await user.click(screen.getByRole("menuitem", { name: "Hacer disponible para copiar" }));
    await user.click(await screen.findByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(ultima(peticiones, "PUT", /disponible/)).toBeUndefined();
  });

  it("desde la lista marca el proyecto de esa fila y la vuelve a pedir", async () => {
    const peticiones = espiar();
    const { user } = abrir("/proyectos");
    await user.click(await screen.findByRole("button", { name: "Acciones de Vía Quito Sur" }));
    await user.click(screen.getByRole("menuitem", { name: "Hacer disponible para copiar" }));
    await user.click(await screen.findByRole("button", { name: "Hacer disponible" }));

    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(ultima(peticiones, "PUT", /disponible/)?.ruta).toContain(PROYECTO_2);
    await waitFor(() =>
      expect(
        peticiones.filter((p) => p.metodo === "GET" && p.ruta.endsWith("/proyectos")),
      ).toHaveLength(2),
    );
  });

  it("la lista etiqueta solo los marcados", async () => {
    conProyectoMarcado();
    abrir("/proyectos");
    expect(await screen.findAllByText(ETIQUETA)).toHaveLength(1);
    expect(screen.getByRole("row", { name: /Puente Ambato/ })).toHaveTextContent(ETIQUETA);
  });

  it("si el servidor lo rechaza, lo dice y no pone la etiqueta", async () => {
    server.use(
      http.put(`${API}/proyectos/:id/disponible-para-copiar`, () =>
        problema(403, "acceso-denegado", "No tiene permisos para esta operación"),
      ),
    );
    const { user } = abrir(`/proyectos/${PROYECTO_1}`);
    await user.click(await screen.findByRole("button", { name: "Más acciones" }));
    await user.click(screen.getByRole("menuitem", { name: "Hacer disponible para copiar" }));
    await user.click(await screen.findByRole("button", { name: "Hacer disponible" }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("No tiene permisos para esta operación"),
    );
    expect(screen.queryByText(ETIQUETA)).not.toBeInTheDocument();
  });

  it("un usuario normal no ve ni la acción ni la etiqueta", async () => {
    useSesionStore.setState({ usuario: usuarioFixture });
    conProyectoMarcado();
    const { user, unmount } = abrir("/proyectos");
    await user.click(await screen.findByRole("button", { name: "Acciones de Puente Ambato" }));
    expect(screen.getAllByRole("menuitem").map((i) => i.textContent?.trim())).toEqual([
      "Abrir",
      "Duplicar",
      "Eliminar",
    ]);
    expect(screen.queryByText(ETIQUETA)).not.toBeInTheDocument();
    unmount();

    abrir(`/proyectos/${PROYECTO_1}`);
    await user.click(await screen.findByRole("button", { name: "Más acciones" }));
    expect(screen.queryByRole("menuitem", { name: /copiar|ejemplos/ })).not.toBeInTheDocument();
    expect(screen.queryByText(ETIQUETA)).not.toBeInTheDocument();
  });
});
