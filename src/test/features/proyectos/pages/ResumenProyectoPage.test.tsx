import { describe, expect, it, beforeEach, vi } from "vitest";
import { toast } from "sonner";
import { http, HttpResponse } from "msw";
import { renderConProviders } from "@/test/render";
import { screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { ResumenProyectoPage } from "@/features/proyectos/pages/ResumenProyectoPage";
import { useSesionStore } from "@/features/auth/sesion";
import { problema } from "@/test/handlers";
import { server } from "@/test/server";
import { usuarioFixture } from "@/test/fixtures/auth";
import { presupuestoFixture } from "@/test/fixtures/presupuesto";
import { PROYECTO_1, parametrosFixture } from "@/test/fixtures/proyectos";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe("ResumenProyectoPage", () => {
  beforeEach(() => {
    useSesionStore.setState({ usuario: usuarioFixture, cargando: false });
  });

  // Plan 062 §2: el aviso se calcula en el cliente desde los parámetros del
  // proyecto. Antes venía de un `alertas: ["CI_NO_CONFIGURADO"]` que sólo
  // existía en el fixture: el banner no podía salir nunca en producción.
  const conPorcentajeIndirecto = (valor: number | null) =>
    server.use(
      http.get(`*/api/v1/proyectos/:id/parametros`, () =>
        HttpResponse.json({ ...parametrosFixture, porcentajeIndirecto: valor }),
      ),
    );

  it("avisa del %CI sin configurar con enlace a parámetros", async () => {
    conPorcentajeIndirecto(null);
    renderConProviders(
      <Routes>
        <Route path="/proyectos/:id" element={<ResumenProyectoPage />} />
      </Routes>,
      { ruta: `/proyectos/${PROYECTO_1}` },
    );

    await waitFor(() => {
      expect(screen.getByText(/indirectos no configurado/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/configurar ahora/i).closest("a")).toHaveAttribute(
      "href",
      `/proyectos/${PROYECTO_1}/parametros`,
    );
  });

  // Un %CI puesto a 0 es una decisión válida del usuario, no un hueco.
  it("no avisa cuando el %CI está configurado, ni siquiera si es 0", async () => {
    conPorcentajeIndirecto(0);
    renderConProviders(
      <Routes>
        <Route path="/proyectos/:id" element={<ResumenProyectoPage />} />
      </Routes>,
      { ruta: `/proyectos/${PROYECTO_1}` },
    );

    await waitFor(() => {
      expect(screen.getByText("Puente Ambato")).toBeInTheDocument();
    });
    expect(screen.queryByText(/indirectos no configurado/i)).not.toBeInTheDocument();
  });

  it("si el borrado falla, lo dice y no abandona el proyecto", async () => {
    server.use(
      http.delete(`*/api/v1/proyectos/:id`, () =>
        problema(500, "servidor", "Error interno del servidor"),
      ),
    );
    const { user } = renderConProviders(
      <Routes>
        <Route path="/proyectos" element={<p>Listado</p>} />
        <Route path="/proyectos/:id" element={<ResumenProyectoPage />} />
      </Routes>,
      { ruta: `/proyectos/${PROYECTO_1}` },
    );

    await user.click(await screen.findByLabelText("Más acciones"));
    await user.click(await screen.findByRole("menuitem", { name: /eliminar/i }));
    await user.click(await screen.findByRole("button", { name: "Eliminar" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Error interno del servidor"));
    expect(screen.queryByText("Listado")).not.toBeInTheDocument();
  });

  it("muestra el nombre del proyecto", async () => {
    renderConProviders(
      <Routes>
        <Route path="/proyectos/:id" element={<ResumenProyectoPage />} />
      </Routes>,
      { ruta: "/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001" },
    );

    await waitFor(() => {
      expect(screen.getByText("Puente Ambato")).toBeInTheDocument();
    });
  });

  it("cuenta los rubros de cada capítulo con los de sus subcapítulos, a cualquier nivel", async () => {
    // El 1.2, con su rubro, pasa a estar dentro del 1.1.
    const [preliminares, obra] = presupuestoFixture.capitulos;
    const [campamento, cerramiento] = preliminares.subcapitulos;
    const anidado = {
      ...preliminares,
      subcapitulos: [{ ...campamento, subcapitulos: [cerramiento] }],
    };
    server.use(
      http.get(`*/api/v1/presupuestos/:id`, () =>
        HttpResponse.json({ ...presupuestoFixture, capitulos: [anidado, obra] }),
      ),
    );
    renderConProviders(
      <Routes>
        <Route path="/proyectos/:id" element={<ResumenProyectoPage />} />
      </Routes>,
      { ruta: `/proyectos/${PROYECTO_1}` },
    );

    // «Preliminares» no tiene rubros propios: 2 están en su subcapítulo y 1 en el de este.
    expect(await screen.findByRole("row", { name: /^1 Preliminares 3 / })).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /^2 Obra civil 1 / })).toBeInTheDocument();
  });

  it("mientras llega el presupuesto no dice que falten capítulos", async () => {
    let responder!: () => void;
    const espera = new Promise<void>((resolve) => {
      responder = resolve;
    });
    server.use(
      http.get("*/api/v1/presupuestos/:id", async () => {
        await espera;
        return HttpResponse.json({ ...presupuestoFixture, capitulos: [] });
      }),
    );
    renderConProviders(
      <Routes>
        <Route path="/proyectos/:id" element={<ResumenProyectoPage />} />
      </Routes>,
      { ruta: `/proyectos/${PROYECTO_1}` },
    );

    expect(await screen.findByText(/Versión 2/)).toBeInTheDocument();
    expect(screen.queryByText(/aún no tiene capítulos/)).not.toBeInTheDocument();
    expect(screen.queryByText(/no hay desglose/)).not.toBeInTheDocument();
    responder();
    expect(await screen.findByText(/aún no tiene capítulos/)).toBeInTheDocument();
  });

  // Plan 067: el botón Editar navegaba a `?editar=true` y nadie leía el
  // parámetro — el diálogo existía sin estar montado en ninguna parte.
  it("abre el diálogo de edición con ?editar=true", async () => {
    renderConProviders(
      <Routes>
        <Route path="/proyectos/:id" element={<ResumenProyectoPage />} />
      </Routes>,
      { ruta: `/proyectos/${PROYECTO_1}?editar=true` },
    );

    expect(await screen.findByRole("heading", { name: "Editar proyecto" })).toBeInTheDocument();
  });

  it("no monta el diálogo de edición sin el parámetro", async () => {
    renderConProviders(
      <Routes>
        <Route path="/proyectos/:id" element={<ResumenProyectoPage />} />
      </Routes>,
      { ruta: `/proyectos/${PROYECTO_1}` },
    );

    await waitFor(() => {
      expect(screen.getByText("Puente Ambato")).toBeInTheDocument();
    });
    expect(screen.queryByRole("heading", { name: "Editar proyecto" })).not.toBeInTheDocument();
  });
});
