import { describe, expect, it, beforeEach } from "vitest";
import { renderConProviders } from "@/test/render";
import { act, screen, waitFor, within } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { ParametrosPage } from "@/features/proyectos/pages/ParametrosPage";
import { useSesionStore } from "@/features/auth/sesion";
import { usuarioFixture } from "@/test/fixtures/auth";
import { server } from "@/test/server";
import { http, HttpResponse } from "msw";
import { PROYECTO_1, parametrosCiFixture, parametrosFixture } from "@/test/fixtures/proyectos";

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
        screen.getByText(/los costos indirectos se guardan con su propio botón/i),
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
      "Letra de cada sección (M, N, O, P)",
      "Subtotales por sección",
      "Subtotales al pie",
      "Nombre del proyecto en el encabezado",
      "Numerar los APU",
    ]) {
      const interruptor = screen.getByRole("switch", { name: nombre });
      const antes = interruptor.getAttribute("aria-checked");
      await user.click(screen.getByText(nombre));
      expect(interruptor).toHaveAttribute("aria-checked", antes === "true" ? "false" : "true");
    }
  });

  it("agrupa las opciones por lo que cambian, con sus títulos en orden", async () => {
    renderConProviders(
      <Routes>
        <Route path="/proyectos/:id/parametros" element={<ParametrosPage />} />
      </Routes>,
      { ruta: `/proyectos/${PROYECTO_1}/parametros` },
    );
    await screen.findByDisplayValue("5");

    const opciones = (bloque: string) =>
      within(screen.getByRole("region", { name: bloque }))
        .getAllByRole("heading", { level: 3 })
        .map((h) => h.textContent);
    expect(opciones("Cambian los precios")).toEqual([
      "Cálculo",
      "Costos indirectos (CI)",
      "Redondeo de los cálculos",
    ]);
    expect(opciones("Cambian solo los documentos")).toEqual(["Presentación"]);
    expect(opciones("Cambia solo los APU nuevos")).toEqual(["Codificación"]);
    expect(screen.getAllByRole("heading").map((h) => h.tagName)).toEqual([
      ...["H1", "H2", "H3", "H3", "H3", "H2", "H3", "H2", "H3"],
    ]);
  });

  it("cada opción tiene nombre y una ayuda enlazada", async () => {
    renderConProviders(
      <Routes>
        <Route path="/proyectos/:id/parametros" element={<ParametrosPage />} />
      </Routes>,
      { ruta: `/proyectos/${PROYECTO_1}/parametros` },
    );
    await screen.findByLabelText(/CI del proyecto/i);
    await screen.findByRole("combobox", { name: "Perfil de redondeo" });

    for (const rol of ["textbox", "combobox", "switch"]) {
      for (const control of screen.getAllByRole(rol)) {
        expect(control).toHaveAccessibleName();
        expect(control).toHaveAccessibleDescription();
      }
    }
    expect(screen.getByLabelText(/^IVA/)).toHaveAccessibleDescription(/no cambia los precios/);
    expect(screen.getByRole("combobox", { name: "Moneda" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Código de los APU nuevos" })).toBeInTheDocument();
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

  describe("CI cambiado y sin guardar", () => {
    const AVISO = /cambiaste los costos indirectos y no los has guardado/i;

    async function montar(ci: Partial<typeof parametrosCiFixture> = {}) {
      const enviados = { ci: [] as unknown[], parametros: [] as unknown[] };
      let guardado = { ...parametrosCiFixture, ...ci };
      server.use(
        http.get(`${API}/proyectos/:id/parametros`, () =>
          HttpResponse.json({
            ...parametrosFixture,
            porcentajeIndirecto: guardado.porcentajeIndirecto,
          }),
        ),
        http.get(`${API}/proyectos/:id/ci`, () => HttpResponse.json(guardado)),
        http.put(`${API}/proyectos/:id/ci`, async ({ request }) => {
          const { politicaOverrides: _, ...cuerpo } = (await request.json()) as Record<
            string,
            unknown
          >;
          enviados.ci.push(cuerpo);
          guardado = { ...guardado, ...cuerpo };
          return HttpResponse.json(guardado);
        }),
        http.put(`${API}/proyectos/:id/parametros`, async ({ request }) => {
          enviados.parametros.push(await request.json());
          return HttpResponse.json(parametrosFixture);
        }),
      );
      const { user, client } = renderConProviders(
        <Routes>
          <Route path="/proyectos/:id/parametros" element={<ParametrosPage />} />
          <Route path="/proyectos/:id" element={<p>Resumen del proyecto</p>} />
        </Routes>,
        { ruta: `/proyectos/${PROYECTO_1}/parametros` },
      );
      const campo = await screen.findByLabelText(/CI del proyecto/i);
      const escribir = async (texto: string) => {
        await user.clear(campo);
        if (texto) await user.type(campo, texto);
      };
      const guardar = () => user.click(screen.getByRole("button", { name: "Guardar parámetros" }));
      /** El servidor cambia por otro lado y la consulta se repite, como al recuperar la conexión. */
      const recargarCon = async (cambio: Partial<typeof parametrosCiFixture>) => {
        guardado = { ...guardado, ...cambio };
        await act(() => client.invalidateQueries());
      };
      return { user, enviados, campo, escribir, guardar, recargarCon };
    }

    it("no guarda ni sale: avisa, lleva el foco a «Guardar CI» y conserva lo demás", async () => {
      const { user, enviados, escribir, guardar } = await montar();
      const hm = screen.getByDisplayValue("5");
      await user.clear(hm);
      await user.type(hm, "7");
      await escribir("22");
      expect(screen.queryByText(AVISO)).not.toBeInTheDocument();
      await guardar();

      expect(await screen.findByText(AVISO)).toHaveRole("alert");
      const guardarCi = screen.getByRole("button", { name: "Guardar CI" });
      expect(guardarCi).toHaveFocus();
      expect(enviados).toEqual({ ci: [], parametros: [] });

      await user.click(guardarCi);
      await waitFor(() => expect(screen.queryByText(AVISO)).not.toBeInTheDocument());
      await waitFor(() => expect(guardarCi).toBeEnabled());
      await guardar();
      expect(await screen.findByText("Resumen del proyecto")).toBeInTheDocument();
      expect(enviados.ci).toEqual([{ porcentajeIndirecto: 0.22, ciIndividualHabilitado: false }]);
      expect(enviados.parametros).toEqual([
        expect.objectContaining({ porcentajeHerramientaMenor: 0.07, porcentajeIndirecto: 0.22 }),
      ]);
    });

    it("también cuenta el permiso de CI individual, y deshacerlo quita el aviso", async () => {
      const { user, enviados, guardar } = await montar();
      const permiso = screen.getByRole("switch", { name: /CI individual por APU/ });
      await user.click(permiso);
      await guardar();
      expect(await screen.findByText(AVISO)).toBeInTheDocument();

      await user.click(permiso);
      expect(screen.queryByText(AVISO)).not.toBeInTheDocument();
      // Otro cambio no avisa hasta que se vuelva a pulsar «Guardar parámetros».
      await user.click(permiso);
      expect(screen.queryByText(AVISO)).not.toBeInTheDocument();
      await user.click(permiso);
      await guardar();
      await waitFor(() => expect(enviados.parametros).toHaveLength(1));
    });

    it.each([
      [0.12, "12.0"],
      [0.12, "12,0"],
      [null, ""],
      [0, "0.00"],
    ])("con %s guardado, escribir «%s» es el mismo valor", async (porcentajeIndirecto, texto) => {
      const { enviados, escribir, guardar } = await montar({ porcentajeIndirecto });
      await escribir("3");
      await escribir(texto);
      await guardar();
      await waitFor(() => expect(enviados.parametros).toHaveLength(1));
    });

    it.each([
      [0, ""],
      [null, "0"],
      [0.15, "quince"],
    ])("con %s guardado, escribir «%s» es un cambio", async (porcentajeIndirecto, texto) => {
      const { enviados, escribir, guardar } = await montar({ porcentajeIndirecto });
      await escribir(texto);
      await guardar();
      expect(await screen.findByText(AVISO)).toBeInTheDocument();
      expect(enviados.parametros).toEqual([]);
    });

    it("volver a cargar el CI no pisa lo escrito, y sin tocarlo sí se actualiza", async () => {
      const { campo, escribir, recargarCon } = await montar();
      await recargarCon({ porcentajeIndirecto: 0.18 });
      await waitFor(() => expect(campo).toHaveValue("18"));

      await escribir("22");
      await recargarCon({ porcentajeIndirecto: 0.19, ciIndividualHabilitado: true });
      await waitFor(() =>
        expect(screen.getByRole("switch", { name: /CI individual por APU/ })).toBeChecked(),
      );
      expect(campo).toHaveValue("22");
    });

    it("«Cancelar» sigue saliendo sin guardar", async () => {
      const { user, enviados, escribir } = await montar();
      await escribir("22");
      await user.click(screen.getByRole("button", { name: "Cancelar" }));
      expect(await screen.findByText("Resumen del proyecto")).toBeInTheDocument();
      expect(enviados).toEqual({ ci: [], parametros: [] });
    });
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
