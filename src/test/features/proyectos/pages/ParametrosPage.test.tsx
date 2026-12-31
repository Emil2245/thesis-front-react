import { describe, expect, it, beforeEach } from "vitest";
import { renderConProviders } from "@/test/render";
import { screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { ParametrosPage } from "@/features/proyectos/pages/ParametrosPage";
import { useSesionStore } from "@/features/auth/sesion";
import { usuarioFixture } from "@/test/fixtures/auth";
import { server } from "@/test/server";
import { http, HttpResponse } from "msw";
import { parametrosCiFixture, parametrosFixture } from "@/test/fixtures/proyectos";

const API = "*/api/v1";

describe("ParametrosPage", () => {
  beforeEach(() => {
    useSesionStore.setState({ usuario: usuarioFixture, cargando: false });
  });

  it("renderiza los parámetros del proyecto", async () => {
    renderConProviders(
      <Routes>
        <Route path="/proyectos/:id/parametros" element={<ParametrosPage />} />
      </Routes>,
      { ruta: "/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001/parametros" },
    );

    await waitFor(() => {
      expect(screen.getByText(/% Herramienta menor/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/CI del proyecto/i)).toBeInTheDocument();
    });
  });

  it("explica que el CI se administra por separado", async () => {
    renderConProviders(
      <Routes>
        <Route path="/proyectos/:id/parametros" element={<ParametrosPage />} />
      </Routes>,
      { ruta: "/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001/parametros" },
    );

    await waitFor(() => {
      expect(
        screen.getByText(/de cada APU están en la tarjeta «Costos indirectos del proyecto»/),
      ).toBeInTheDocument();
    });
  });

  it("muestra el porcentaje numérico del backend como entero", async () => {
    renderConProviders(
      <Routes>
        <Route path="/proyectos/:id/parametros" element={<ParametrosPage />} />
      </Routes>,
      { ruta: "/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001/parametros" },
    );

    await waitFor(() => {
      expect(screen.getByDisplayValue("5")).toBeInTheDocument();
    });
  });

  it("envía fracción numérica en el PUT al guardar", async () => {
    let sentBody: unknown = null;
    server.use(
      http.put(`${API}/proyectos/:id/parametros`, async ({ request }) => {
        sentBody = await request.json();
        return HttpResponse.json(parametrosFixture);
      }),
    );
    const { user } = renderConProviders(
      <Routes>
        <Route path="/proyectos/:id/parametros" element={<ParametrosPage />} />
      </Routes>,
      { ruta: "/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001/parametros" },
    );

    const hm = await screen.findByDisplayValue("5");
    await user.clear(hm);
    await user.type(hm, "7");
    await user.click(screen.getByRole("button", { name: /guardar parámetros/i }));

    await waitFor(() => {
      expect(sentBody).toMatchObject({
        porcentajeHerramientaMenor: 0.07,
        porcentajeIndirecto: parametrosFixture.porcentajeIndirecto,
      });
    });
  });

  // H-8.6: guardar el CI recarga los parámetros y reiniciaba todo el formulario.
  it("guardar el CI no borra lo editado en el resto de parámetros", async () => {
    let ci = parametrosFixture.porcentajeIndirecto;
    let enviado: unknown = null;
    server.use(
      http.put(`${API}/proyectos/:id/parametros`, async ({ request }) => {
        enviado = await request.json();
        return HttpResponse.json(parametrosFixture);
      }),
      http.get(`${API}/proyectos/:id/parametros`, () =>
        HttpResponse.json({ ...parametrosFixture, porcentajeIndirecto: ci }),
      ),
      http.put(`${API}/proyectos/:id/ci`, async ({ request }) => {
        const cuerpo = (await request.json()) as { porcentajeIndirecto: number };
        ci = cuerpo.porcentajeIndirecto;
        return HttpResponse.json({ ...parametrosCiFixture, porcentajeIndirecto: ci });
      }),
    );
    const { user, client } = renderConProviders(
      <Routes>
        <Route path="/proyectos/:id/parametros" element={<ParametrosPage />} />
      </Routes>,
      { ruta: "/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001/parametros" },
    );
    const hm = await screen.findByDisplayValue("5");
    await user.clear(hm);
    await user.type(hm, "7");
    const vacias = screen.getAllByRole("switch").at(-1)!;
    const antes = vacias.getAttribute("aria-checked");
    await user.click(vacias);

    const campoCi = await screen.findByLabelText(/CI del proyecto/i);
    await user.clear(campoCi);
    await user.type(campoCi, "22");
    await user.click(screen.getByRole("button", { name: "Guardar CI" }));
    const conservar = screen.queryByRole("button", { name: /conservar|preservar/i });
    if (conservar) await user.click(conservar);

    await waitFor(() =>
      expect(
        client
          .getQueryCache()
          .findAll()
          .some(
            (q) =>
              (q.state.data as { porcentajeIndirecto?: number } | undefined)
                ?.porcentajeIndirecto === 0.22 && q.queryKey.includes("parametros"),
          ),
      ).toBe(true),
    );
    expect(hm).toHaveValue("7");
    expect(vacias.getAttribute("aria-checked")).not.toBe(antes);

    // Lo que no se editó sí se actualiza: con el CI anterior, el servidor rechazaría el guardado.
    await user.click(screen.getByRole("button", { name: /guardar parámetros/i }));
    await waitFor(() =>
      expect(enviado).toMatchObject({
        porcentajeHerramientaMenor: 0.07,
        porcentajeIndirecto: 0.22,
      }),
    );
  });

  // Con CI 0 % guardado, mandar `null` es pedir un cambio de CI y el backend lo
  // rechaza con 400: ese cambio sólo se admite en PUT /proyectos/{id}/ci.
  it("conserva un CI de 0 % al guardar el resto de parámetros", async () => {
    let sentBody: unknown = null;
    server.use(
      http.get(`${API}/proyectos/:id/parametros`, () =>
        HttpResponse.json({ ...parametrosFixture, porcentajeIndirecto: 0 }),
      ),
      http.put(`${API}/proyectos/:id/parametros`, async ({ request }) => {
        sentBody = await request.json();
        return HttpResponse.json(parametrosFixture);
      }),
    );
    const { user } = renderConProviders(
      <Routes>
        <Route path="/proyectos/:id/parametros" element={<ParametrosPage />} />
      </Routes>,
      { ruta: "/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001/parametros" },
    );

    await screen.findByDisplayValue("5");
    await user.click(screen.getByRole("button", { name: /guardar parámetros/i }));

    await waitFor(() => expect(sentBody).toMatchObject({ porcentajeIndirecto: 0 }));
  });

  // El backend guarda la fracción a 6 decimales: con más de 4 en el porcentaje da 400.
  it("rechaza porcentajes con más de cuatro decimales antes de enviarlos", async () => {
    const puts: string[] = [];
    server.use(
      http.put(`${API}/proyectos/:id/:recurso`, ({ params }) => {
        puts.push(String(params.recurso));
        return HttpResponse.json(parametrosFixture);
      }),
    );
    const { user } = renderConProviders(
      <Routes>
        <Route path="/proyectos/:id/parametros" element={<ParametrosPage />} />
      </Routes>,
      { ruta: "/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001/parametros" },
    );

    const ci = await screen.findByLabelText(/CI del proyecto/i);
    await user.clear(ci);
    await user.type(ci, "12.79981");
    await user.click(screen.getByRole("button", { name: /guardar CI/i }));
    const hm = await screen.findByDisplayValue("5");
    await user.clear(hm);
    await user.type(hm, "7.12345");
    await user.click(screen.getByRole("button", { name: /guardar parámetros/i }));

    expect(await screen.findAllByText(/máximo 4 decimales/i)).toHaveLength(2);
    expect(puts).toEqual([]);
  });

  it("incluye Presentación y Codificación en el cuerpo del PUT (plan 039)", async () => {
    let sentBody: Record<string, unknown> = {};
    server.use(
      http.put(`${API}/proyectos/:id/parametros`, async ({ request }) => {
        sentBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(parametrosFixture);
      }),
    );
    const { user } = renderConProviders(
      <Routes>
        <Route path="/proyectos/:id/parametros" element={<ParametrosPage />} />
      </Routes>,
      { ruta: "/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001/parametros" },
    );

    await screen.findByDisplayValue("5");
    await user.click(screen.getByRole("button", { name: /guardar parámetros/i }));

    await waitFor(() => {
      expect(sentBody).toMatchObject({
        mostrarNombreProyectoHeader: parametrosFixture.mostrarNombreProyectoHeader,
        modoCodigoRubro: parametrosFixture.modoCodigoRubro,
        enumerarApus: parametrosFixture.enumerarApus,
      });
    });
  });

  it("los interruptores de Presentación tienen nombre y cambian al pulsar su texto", async () => {
    const { user } = renderConProviders(
      <Routes>
        <Route path="/proyectos/:id/parametros" element={<ParametrosPage />} />
      </Routes>,
      { ruta: "/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001/parametros" },
    );
    await screen.findByDisplayValue("5");
    for (const nombre of [
      "Mostrar secciones vacías",
      "Sufijos de sección activos",
      "Subtotales por sección",
      "Subtotales al pie",
      "Nombre del proyecto en header",
      "Enumerar APUs",
    ]) {
      const interruptor = screen.getByRole("switch", { name: nombre });
      const antes = interruptor.getAttribute("aria-checked");
      await user.click(screen.getByText(nombre));
      expect(interruptor).toHaveAttribute("aria-checked", antes === "true" ? "false" : "true");
    }
  });

  it("permite cambiar o vaciar el mensaje al pie, de 200 caracteres como máximo", async () => {
    const enviados: unknown[] = [];
    const guardado = { ...parametrosFixture, mensajeFooter: "Este precio no incluye IVA" };
    server.use(
      http.get(`${API}/proyectos/:id/parametros`, () => HttpResponse.json(guardado)),
      http.put(`${API}/proyectos/:id/parametros`, async ({ request }) => {
        enviados.push(((await request.json()) as Record<string, unknown>).mensajeFooter);
        return HttpResponse.json(guardado);
      }),
    );
    const { user } = renderConProviders(
      <Routes>
        <Route path="/proyectos/:id/parametros" element={<ParametrosPage />} />
      </Routes>,
      { ruta: "/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001/parametros" },
    );
    const campo = await screen.findByLabelText("Mensaje al pie");
    await waitFor(() => expect(campo).toHaveValue("Este precio no incluye IVA"));
    const guardar = screen.getByRole("button", { name: /guardar parámetros/i });

    await user.clear(campo);
    await user.paste("a".repeat(201));
    await user.click(guardar);
    expect(await screen.findByText("Máximo 200 caracteres")).toBeInTheDocument();
    expect(enviados).toEqual([]);

    await user.clear(campo);
    await user.click(guardar);
    await waitFor(() => expect(enviados).toEqual([""]));
  });

  // Los campos de porcentaje son de texto, no `type="number"`: ese input delega
  // el separador decimal al locale del NAVEGADOR y en un Chrome en español
  // pinta «7,5» donde el requisito es punto. jsdom no reproduce esa
  // localización, así que lo que se fija aquí es lo que sí depende de nosotros:
  // el campo acepta el punto y manda la fracción correcta.
  it("requiere una decisión explícita antes de cambiar CI cuando existen overrides", async () => {
    let sentBody: unknown;
    server.use(
      http.get(`${API}/proyectos/:id/ci`, () =>
        HttpResponse.json({
          proyectoId: "01927f4e-1a2b-7c3d-8e4f-000000000001",
          porcentajeIndirecto: 0.15,
          ciIndividualHabilitado: true,
          cantidadOverrides: 3,
        }),
      ),
      http.put(`${API}/proyectos/:id/ci`, async ({ request }) => {
        sentBody = await request.json();
        return HttpResponse.json({
          proyectoId: "01927f4e-1a2b-7c3d-8e4f-000000000001",
          porcentajeIndirecto: 0.2,
          ciIndividualHabilitado: true,
          cantidadOverrides: 0,
        });
      }),
    );
    const { user } = renderConProviders(
      <Routes>
        <Route path="/proyectos/:id/parametros" element={<ParametrosPage />} />
      </Routes>,
      { ruta: "/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001/parametros" },
    );

    const ci = await screen.findByLabelText(/CI del proyecto/i);
    await user.clear(ci);
    await user.type(ci, "20");
    await user.click(screen.getByRole("button", { name: /guardar CI/i }));

    expect(await screen.findByRole("dialog")).toHaveTextContent("3 APU");
    expect(sentBody).toBeUndefined();
    await user.click(screen.getByRole("button", { name: /restablecer todos/i }));

    await waitFor(() =>
      expect(sentBody).toEqual({
        porcentajeIndirecto: 0.2,
        ciIndividualHabilitado: true,
        politicaOverrides: "RESTABLECER",
      }),
    );
  });

  it.each([
    ["7.5", 0.075],
    ["7,5", 0.075],
  ])("acepta %s tecleado y manda la fracción %s", async (tecleado, esperado) => {
    let sentBody: unknown = null;
    server.use(
      http.put(`${API}/proyectos/:id/parametros`, async ({ request }) => {
        sentBody = await request.json();
        return HttpResponse.json(parametrosFixture);
      }),
    );
    const { user } = renderConProviders(
      <Routes>
        <Route path="/proyectos/:id/parametros" element={<ParametrosPage />} />
      </Routes>,
      { ruta: "/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001/parametros" },
    );

    const hm = await screen.findByDisplayValue("5");
    await user.clear(hm);
    await user.type(hm, tecleado);
    await user.click(screen.getByRole("button", { name: /guardar parámetros/i }));

    await waitFor(() => {
      expect(sentBody).toMatchObject({ porcentajeHerramientaMenor: esperado });
    });
  });
});
