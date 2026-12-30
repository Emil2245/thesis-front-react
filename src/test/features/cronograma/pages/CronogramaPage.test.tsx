import { describe, it, expect, beforeEach } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { espiar, ultima } from "@/test/espia";
import { renderConProviders } from "@/test/render";
import { Route, Routes, useLocation } from "react-router-dom";
import { useSesionStore } from "@/features/auth/sesion";
import { usuarioFixture } from "@/test/fixtures/auth";
import {
  cronogramaBorradorFixture,
  cronogramaDesactualizadoFixture,
  cronogramaVistasFixture,
} from "@/test/fixtures/cronograma";
import { proyectoDetalleFixture } from "@/test/fixtures/proyectos";
import { problema } from "@/test/handlers";
import { server } from "@/test/server";
import { CronogramaPage } from "@/features/cronograma/pages/CronogramaPage";

const API = "*/api/v1";

beforeEach(() => {
  useSesionStore.setState({ usuario: usuarioFixture, cargando: false });
});

function UbicacionActual() {
  const location = useLocation();
  return (
    <span data-testid="ubicacion-actual" hidden>{`${location.pathname}${location.search}`}</span>
  );
}

async function setupCronogramaPage(
  version = "0198c1a0-0000-7000-8000-000000000011",
  vista?: string,
) {
  const result = renderConProviders(
    <Routes>
      <Route
        path="/proyectos/:id/cronograma"
        element={
          <>
            <CronogramaPage />
            <UbicacionActual />
          </>
        }
      />
    </Routes>,
    {
      ruta: `/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001/cronograma?v=${version}${vista ? `&vista=${vista}` : ""}`,
    },
  );
  await waitFor(() => expect(screen.getByText("Cronograma")).toBeInTheDocument());
  await waitFor(() =>
    expect(screen.getByRole("tablist", { name: "Vistas del cronograma" })).toBeInTheDocument(),
  );
  return { user: result.user, unmount: result.unmount };
}

describe("CronogramaPage", () => {
  it("muestra estado vacío cuando no hay cronograma", async () => {
    renderConProviders(
      <Routes>
        <Route path="/proyectos/:id/cronograma" element={<CronogramaPage />} />
      </Routes>,
      {
        ruta: "/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001/cronograma?v=0198c1a0-0000-7000-8000-0000000009f9",
      },
    );
    await waitFor(() => {
      expect(screen.getByText(/no hay cronograma/i)).toBeInTheDocument();
    });
    expect(
      screen.getByText(/se reparte por igual en todo el plazo; después ajustas los meses/i),
    ).toBeInTheDocument();
  });

  it("al crear el cronograma propone el plazo y la unidad del proyecto", async () => {
    server.use(
      http.get(`${API}/proyectos/:id`, () =>
        HttpResponse.json({ ...proyectoDetalleFixture, plazoEjecucion: 26, plazoUnidad: "SEMANA" }),
      ),
      http.get(`${API}/presupuestos/:id/cronograma`, () =>
        problema(404, "no-encontrado", "Sin cronograma"),
      ),
    );
    const { user } = renderConProviders(
      <Routes>
        <Route path="/proyectos/:id/cronograma" element={<CronogramaPage />} />
      </Routes>,
      {
        ruta: "/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001/cronograma?v=0198c1a0-0000-7000-8000-0000000009f9",
      },
    );
    const boton = () => screen.getByRole("button", { name: "Crear cronograma" });
    await waitFor(() => expect(boton()).toBeEnabled());
    await user.click(boton());

    await waitFor(() => expect(screen.getByLabelText("Número de períodos")).toHaveValue(26));
    expect(screen.getByRole("combobox", { name: "Unidad de tiempo" })).toHaveTextContent("Semana");
  });

  it("muestra la tabla de actividades con datos del fixture", async () => {
    await setupCronogramaPage();
    await waitFor(() => {
      expect(screen.getAllByText("Excavación a máquina").length).toBeGreaterThan(0);
      expect(screen.getAllByText("Hormigón simple").length).toBeGreaterThan(0);
    });
  });

  it("muestra el Gantt jerárquico", async () => {
    await setupCronogramaPage();
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Gantt jerárquico" })).toBeInTheDocument();
      expect(screen.getByText("Obras preliminares")).toBeInTheDocument();
    });
  });

  it("muestra períodos y peso en el Gantt jerárquico", async () => {
    await setupCronogramaPage();
    await waitFor(() => {
      expect(screen.getByText("Peso (%)")).toBeInTheDocument();
      expect(screen.getByText("M1")).toBeInTheDocument();
      expect(screen.getByText("M4")).toBeInTheDocument();
    });
  });

  it("abre diálogo de reconfiguración", async () => {
    const { user } = await setupCronogramaPage();
    await user.click(screen.getByRole("button", { name: "Cambiar plazo" }));
    await waitFor(() => {
      expect(screen.getByRole("dialog", { name: "Cambiar plazo" })).toBeInTheDocument();
    });
  });

  it("cierra el diálogo al cancelar", async () => {
    const { user } = await setupCronogramaPage();
    await user.click(screen.getByRole("button", { name: "Cambiar plazo" }));
    await user.click(screen.getByRole("button", { name: /cancelar/i }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("reconfigura el cronograma desde el diálogo", async () => {
    const { user } = await setupCronogramaPage();
    await user.click(screen.getByRole("button", { name: "Cambiar plazo" }));
    await user.click(screen.getByRole("button", { name: "Cambiar plazo" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("al día no muestra el aviso ni ofrece marcarlo como revisado", async () => {
    await setupCronogramaPage();
    expect(screen.queryByText("Desactualizado")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /revis/i })).not.toBeInTheDocument();
  });

  it("muestra 'Crear cronograma' cuando no existe uno", async () => {
    renderConProviders(
      <Routes>
        <Route path="/proyectos/:id/cronograma" element={<CronogramaPage />} />
      </Routes>,
      {
        ruta: "/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001/cronograma?v=0198c1a0-0000-7000-8000-0000000009f9",
      },
    );
    await waitFor(() => {
      expect(screen.getByText(/no hay cronograma/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /crear cronograma/i })).toBeInTheDocument();
    });
  });

  it("los períodos del Gantt usan etiquetas del backend", async () => {
    await setupCronogramaPage();
    await waitFor(() => {
      expect(screen.getByText("M1")).toBeInTheDocument();
      expect(screen.getByText("M4")).toBeInTheDocument();
    });
  });

  // El camino completo del 409 de configuración: reducir períodos sin
  // confirmar → 409 con `perdidas[]` → el diálogo las pinta. Antes leía
  // `periodosAfectados`, que no existe, y se confirmaba a ciegas.
  it("el 409 de reconfiguración abre el diálogo con las pérdidas del backend", async () => {
    const { user } = await setupCronogramaPage();

    await user.click(screen.getByRole("button", { name: "Cambiar plazo" }));
    const periodos = screen.getByLabelText("Número de períodos");
    await user.clear(periodos);
    await user.type(periodos, "2");
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Cambiar plazo" }),
    );

    await waitFor(() => expect(screen.getByText(/se borrarán/i)).toBeInTheDocument());
    const confirmacion = within(screen.getByRole("dialog"));
    expect(confirmacion.getByText("25.2253 %")).toBeInTheDocument();
    expect(confirmacion.getByText("5.4054 %")).toBeInTheDocument();
  });

  it.each([
    { caso: "solo se reduce", semanas: false, periodos: "2", borra: true },
    { caso: "solo cambia la unidad", semanas: true, periodos: "4", borra: false },
    { caso: "cambian las dos cosas", semanas: true, periodos: "2", borra: true },
  ])("al cambiar el plazo dice lo que pasa si $caso", async ({ semanas, periodos, borra }) => {
    const peticiones = espiar();
    const { user } = await setupCronogramaPage();
    await user.click(screen.getByRole("button", { name: "Cambiar plazo" }));
    const conservan = /conservan su número: el mes 1 pasa a ser la semana 1.*revisa/i;
    expect(screen.queryByText(conservan)).not.toBeInTheDocument();
    if (semanas) {
      await user.click(screen.getByRole("combobox", { name: "Unidad de tiempo" }));
      await user.click(screen.getByRole("option", { name: "Semana" }));
      expect(screen.getByText(conservan)).toBeInTheDocument();
    }
    await user.clear(screen.getByLabelText("Número de períodos"));
    await user.type(screen.getByLabelText("Número de períodos"), periodos);
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Cambiar plazo" }),
    );

    const aviso = within(await screen.findByRole("dialog", { name: "Confirmar cambio de plazo" }));
    expect(aviso.queryAllByText(conservan)).toHaveLength(semanas ? 1 : 0);
    expect(aviso.queryAllByText(/se borrarán/i)).toHaveLength(borra ? 1 : 0);
    expect(aviso.queryAllByText(/no se borra ningún avance/i)).toHaveLength(borra ? 0 : 1);
    expect(aviso.queryAllByRole("table")).toHaveLength(borra ? 1 : 0);

    await user.click(aviso.getByRole("button", { name: "Confirmar" }));
    await waitFor(() =>
      expect(ultima(peticiones, "PUT", /configuracion$/)?.cuerpo).toEqual({
        unidadTiempo: semanas ? "SEMANA" : "MES",
        numeroPeriodos: Number(periodos),
        confirmarPerdida: true,
      }),
    );
  });

  it("marca la distribución incompleta cuando el estado es BORRADOR", async () => {
    server.use(
      http.get(`${API}/presupuestos/:id/cronograma`, () =>
        HttpResponse.json(cronogramaBorradorFixture),
      ),
    );
    renderConProviders(
      <Routes>
        <Route path="/proyectos/:id/cronograma" element={<CronogramaPage />} />
      </Routes>,
      {
        ruta: "/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001/cronograma?v=0198c1a0-0000-7000-8000-000000000011",
      },
    );

    await waitFor(() => {
      expect(screen.getByText("Distribución incompleta")).toBeInTheDocument();
    });
  });

  it("si el presupuesto cambió, dice qué hacer y se quita al marcarlo como revisado", async () => {
    server.use(
      http.get(`${API}/presupuestos/:id/cronograma`, () =>
        HttpResponse.json(cronogramaDesactualizadoFixture),
      ),
    );
    const { user } = renderConProviders(
      <Routes>
        <Route path="/proyectos/:id/cronograma" element={<CronogramaPage />} />
      </Routes>,
      {
        ruta: "/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001/cronograma?v=0198c1a0-0000-7000-8000-000000000011",
      },
    );
    await waitFor(() => {
      expect(screen.getByText("Desactualizado")).toBeInTheDocument();
      expect(
        screen.getByText(/presupuesto cambió.*ya están al día; comprueba que los meses/i),
      ).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: "Marcar como revisado" }));

    await waitFor(() => expect(screen.queryByText("Desactualizado")).not.toBeInTheDocument());
    expect(screen.queryByText(/presupuesto cambió/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /revis/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cambiar plazo" })).toHaveFocus();
  });

  it("si no se pudo marcar como revisado, el foco sigue en el botón para repetirlo", async () => {
    server.use(
      http.get(`${API}/presupuestos/:id/cronograma`, () =>
        HttpResponse.json(cronogramaDesactualizadoFixture),
      ),
      http.post(`${API}/cronogramas/:id/revisado`, () =>
        problema(500, "servidor", "Error interno"),
      ),
    );
    const { user } = await setupCronogramaPage();
    const boton = await screen.findByRole("button", { name: "Marcar como revisado" });
    await user.click(boton);
    await waitFor(() => expect(boton).toHaveAttribute("aria-disabled", "false"));
    expect(boton).toBeEnabled();
    expect(boton).toHaveFocus();
  });

  it("muestra tres vistas y deja Gantt seleccionado por defecto", async () => {
    await setupCronogramaPage();

    const tabs = within(screen.getByRole("tablist", { name: "Vistas del cronograma" }));
    expect(tabs.getAllByRole("tab")).toHaveLength(3);
    expect(tabs.getByRole("tab", { name: "Gantt" })).toHaveAttribute("aria-selected", "true");
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Gantt jerárquico" })).toBeInTheDocument(),
    );
    expect(
      screen.queryByRole("heading", { name: "Cronograma valorizado" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("figure", { name: "Curva S" })).not.toBeInTheDocument();
    expect(screen.getByText("Sin actividad")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Segmento 2–2 de Transporte material" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Segmento 4–4 de Transporte material" }),
    ).toBeInTheDocument();
  });

  it("cambia de vista sin perder la versión de la URL", async () => {
    const version = "0198c1a0-0000-7000-8000-000000000011";
    const { user } = await setupCronogramaPage(version);

    await user.click(screen.getByRole("tab", { name: "Cronograma valorizado" }));

    expect(screen.getByRole("heading", { name: "Cronograma valorizado" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Gantt jerárquico" })).not.toBeInTheDocument();
    expect(screen.getByTestId("ubicacion-actual")).toHaveTextContent(
      `?v=${version}&vista=valorizado`,
    );
  });

  it("permite recorrer las vistas con el teclado", async () => {
    const { user } = await setupCronogramaPage();
    const gantt = screen.getByRole("tab", { name: "Gantt" });
    gantt.focus();

    await user.keyboard("{ArrowRight}");

    await waitFor(() =>
      expect(screen.getByRole("tab", { name: "Cronograma valorizado" })).toHaveAttribute(
        "aria-selected",
        "true",
      ),
    );
    expect(screen.getByTestId("ubicacion-actual")).toHaveTextContent("vista=valorizado");
  });

  it("abre una vista compartida desde la URL y normaliza valores inválidos", async () => {
    const { user, unmount } = await setupCronogramaPage(undefined, "curva-s");
    await waitFor(() =>
      expect(screen.getByRole("figure", { name: "Curva S" })).toBeInTheDocument(),
    );
    expect(screen.queryByRole("heading", { name: "Gantt jerárquico" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Gantt" }));
    expect(screen.getByTestId("ubicacion-actual")).toHaveTextContent("vista=gantt");
    unmount();

    const invalidResult = renderConProviders(
      <Routes>
        <Route
          path="/proyectos/:id/cronograma"
          element={
            <>
              <CronogramaPage />
              <UbicacionActual />
            </>
          }
        />
      </Routes>,
      {
        ruta: "/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001/cronograma?v=0198c1a0-0000-7000-8000-000000000011&vista=invalida",
      },
    );
    await waitFor(() =>
      expect(screen.getByRole("tab", { name: "Gantt" })).toHaveAttribute("aria-selected", "true"),
    );
    await waitFor(() =>
      expect(screen.getByTestId("ubicacion-actual")).not.toHaveTextContent("vista=invalida"),
    );
    invalidResult.unmount();
  });

  it("no repite GET /vistas al cambiar entre tabs", async () => {
    let peticiones = 0;
    server.use(
      http.get(`${API}/cronogramas/:id/vistas`, () => {
        peticiones += 1;
        return HttpResponse.json(cronogramaVistasFixture);
      }),
    );
    const { user } = await setupCronogramaPage();
    expect(peticiones).toBe(1);

    await user.click(screen.getByRole("tab", { name: "Cronograma valorizado" }));
    await user.click(screen.getByRole("tab", { name: "Curva S" }));
    await user.click(screen.getByRole("tab", { name: "Gantt" }));

    expect(peticiones).toBe(1);
  });

  it("mantiene visible el estado de carga de las vistas", async () => {
    let liberar!: () => void;
    const pendiente = new Promise<void>((resolve) => {
      liberar = resolve;
    });
    server.use(
      http.get(`${API}/cronogramas/:id/vistas`, async () => {
        await pendiente;
        return HttpResponse.json(cronogramaVistasFixture);
      }),
    );
    const resultado = renderConProviders(
      <Routes>
        <Route path="/proyectos/:id/cronograma" element={<CronogramaPage />} />
      </Routes>,
      {
        ruta: "/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001/cronograma?v=0198c1a0-0000-7000-8000-000000000011",
      },
    );

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(/cargando vistas/i));
    liberar();
    await waitFor(() => expect(screen.getByText("Curva S")).toBeInTheDocument());
    resultado.unmount();
  });

  it("distingue la vista 404 del cronograma existente", async () => {
    server.use(
      http.get(`${API}/cronogramas/:id/vistas`, () =>
        HttpResponse.json({ codigo: "no-encontrado", mensaje: "No existe" }, { status: 404 }),
      ),
    );
    await setupCronogramaPage();

    await waitFor(() =>
      expect(
        screen.getByText("No hay vistas disponibles para este cronograma."),
      ).toBeInTheDocument(),
    );
  });

  it("muestra error de vistas sin ocultar el flujo de edición", async () => {
    server.use(
      http.get(`${API}/cronogramas/:id/vistas`, () =>
        HttpResponse.json({ codigo: "servidor", mensaje: "fallo" }, { status: 500 }),
      ),
    );
    await setupCronogramaPage();

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(/no se pudieron cargar/i),
    );
    expect(screen.getByRole("button", { name: "Cambiar plazo" })).toBeInTheDocument();
  });

  it("cada gesto del Gantt guarda y pide las vistas una sola vez", async () => {
    const { user } = await setupCronogramaPage();
    const celda = await screen.findByRole("button", { name: "Agregar M1 a Transporte material" });
    const peticiones = espiar();
    await user.click(celda);

    // El indicador pasa a «guardado» cuando ya llegó la última respuesta.
    expect(await screen.findByText("Cambios guardados", {}, { timeout: 3000 })).toBeInTheDocument();
    expect(peticiones.filter((p) => p.metodo === "PATCH")).toHaveLength(1);
    expect(peticiones.filter((p) => p.ruta.endsWith("/vistas"))).toHaveLength(1);
  });
});
