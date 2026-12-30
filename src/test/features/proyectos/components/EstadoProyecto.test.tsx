import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { delay, http, HttpResponse } from "msw";
import { screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import type { ProyectoResponse } from "@/api/contract";
import { useSesionStore } from "@/features/auth/sesion";
import { ListaProyectosPage } from "@/features/proyectos/pages/ListaProyectosPage";
import { ResumenProyectoPage } from "@/features/proyectos/pages/ResumenProyectoPage";
import { usuarioFixture } from "@/test/fixtures/auth";
import { PROYECTO_1, proyectosFixture } from "@/test/fixtures/proyectos";
import { problema } from "@/test/handlers";
import { renderConProviders } from "@/test/render";
import { server } from "@/test/server";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const API = "*/api/v1";

/** Un servidor con memoria: filtra, pagina de a `size` y guarda el estado que recibe. */
function servidor(proyectos: ProyectoResponse[], size = 25) {
  server.use(
    http.get(`${API}/proyectos`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      const estado = params.get("estado");
      const page = Number(params.get("page") ?? 0);
      const todos = proyectos.filter((p) => !estado || p.estado === estado);
      return HttpResponse.json({
        items: todos.slice(page * size, (page + 1) * size),
        page,
        size,
        total: todos.length,
        totalPaginas: Math.ceil(todos.length / size),
      });
    }),
    http.get(`${API}/proyectos/:id`, ({ params }) =>
      HttpResponse.json(proyectos.find((p) => p.id === params.id)),
    ),
    http.put(`${API}/proyectos/:id`, async ({ request, params }) => {
      const proyecto = proyectos.find((p) => p.id === params.id)!;
      proyecto.estado = ((await request.json()) as ProyectoResponse).estado;
      return HttpResponse.json(proyecto);
    }),
  );
}

const abrir = (ruta: string) =>
  renderConProviders(
    <Routes>
      <Route path="/proyectos" element={<ListaProyectosPage />} />
      <Route path="/proyectos/:id" element={<ResumenProyectoPage />} />
    </Routes>,
    { ruta },
  );

describe("estado del proyecto", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSesionStore.setState({ usuario: usuarioFixture, cargando: false });
  });

  it("se cambia desde el resumen, solo con el teclado", async () => {
    servidor(structuredClone(proyectosFixture));
    const { user } = abrir(`/proyectos/${PROYECTO_1}`);

    (await screen.findByRole("button", { name: "Estado: En proceso. Cambiar" })).focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("menuitemradio", { name: "En proceso" })).toBeChecked();
    await user.keyboard("{End}{Enter}");

    expect(
      await screen.findByRole("button", { name: "Estado: Finalizado. Cambiar" }),
    ).toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith("Estado cambiado a «Finalizado»");
  });

  it("si se cambia de idea mientras se guarda, queda lo último que se eligió", async () => {
    const proyectos = structuredClone(proyectosFixture);
    servidor(proyectos);
    const recibidos: string[] = [];
    server.use(
      http.put(`${API}/proyectos/:id`, async ({ request, params }) => {
        const { estado } = (await request.json()) as ProyectoResponse;
        recibidos.push(estado);
        // El primero tarda: sin orden, el segundo terminaría antes y quedaría «Finalizado».
        if (estado === "FINALIZADO") await delay(300);
        const proyecto = proyectos.find((p) => p.id === params.id)!;
        proyecto.estado = estado;
        return HttpResponse.json(proyecto);
      }),
    );
    const { user } = abrir(`/proyectos/${PROYECTO_1}`);

    await user.click(await screen.findByRole("button", { name: "Estado: En proceso. Cambiar" }));
    await user.click(await screen.findByRole("menuitemradio", { name: "Finalizado" }));
    await user.click(await screen.findByRole("button", { name: "Estado: En proceso. Cambiar" }));
    expect(await screen.findByRole("menuitemradio", { name: "Finalizado" })).toBeChecked();
    await user.click(screen.getByRole("menuitemradio", { name: "En proceso" }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(2));
    expect(recibidos).toEqual(["FINALIZADO", "EN_PROCESO"]);
    expect(proyectos.find((p) => p.id === PROYECTO_1)?.estado).toBe("EN_PROCESO");
    expect(
      await screen.findByRole("button", { name: "Estado: En proceso. Cambiar" }),
    ).toBeInTheDocument();
  });

  it("al cambiarlo en la lista filtrada, el proyecto sale de ella", async () => {
    servidor(structuredClone(proyectosFixture).map((p) => ({ ...p, estado: "BORRADOR" })));
    const { user } = abrir("/proyectos");

    await user.click(await screen.findByRole("combobox", { name: "Filtrar por estado" }));
    await user.click(await screen.findByRole("option", { name: "Borrador" }));
    expect(await screen.findByText("3 proyectos")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Acciones de Puente Ambato" }));
    await user.click(await screen.findByRole("menuitemradio", { name: "En proceso" }));

    expect(await screen.findByText("2 proyectos")).toBeInTheDocument();
    expect(screen.queryByText("Puente Ambato")).not.toBeInTheDocument();
  });

  it("si la última página se queda vacía, muestra la anterior", async () => {
    servidor(
      structuredClone(proyectosFixture).map((p) => ({ ...p, estado: "BORRADOR" })),
      2,
    );
    const { user } = abrir("/proyectos");

    await user.click(await screen.findByRole("combobox", { name: "Filtrar por estado" }));
    await user.click(await screen.findByRole("option", { name: "Borrador" }));
    await user.click(await screen.findByRole("button", { name: "Página siguiente" }));
    await user.click(await screen.findByRole("button", { name: "Acciones de Escuela Milagro" }));
    await user.click(await screen.findByRole("menuitemradio", { name: "Finalizado" }));

    expect(await screen.findByText("Puente Ambato")).toBeInTheDocument();
    expect(screen.getByText("2 proyectos")).toBeInTheDocument();
  });

  it("un finalizado no se puede eliminar y el menú dice qué hacer", async () => {
    servidor(structuredClone(proyectosFixture));
    const { user } = abrir("/proyectos");

    await user.click(await screen.findByRole("button", { name: "Acciones de Escuela Milagro" }));
    const eliminar = await screen.findByRole("menuitem", {
      name: /Eliminar.*Cambia su estado para poder eliminarlo/,
    });
    expect(eliminar).toHaveAttribute("aria-disabled", "true");
    await user.click(eliminar);

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("si falla, lo dice y el estado sigue como estaba", async () => {
    servidor(structuredClone(proyectosFixture));
    server.use(http.put(`${API}/proyectos/:id`, () => problema(500, "servidor", "Error interno")));
    const { user } = abrir(`/proyectos/${PROYECTO_1}`);

    await user.click(await screen.findByRole("button", { name: "Estado: En proceso. Cambiar" }));
    await user.click(await screen.findByRole("menuitemradio", { name: "Borrador" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Error interno"));
    expect(screen.getByRole("button", { name: "Estado: En proceso. Cambiar" })).toBeInTheDocument();
  });
});
