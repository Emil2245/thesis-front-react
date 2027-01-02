import { http, HttpResponse } from "msw";
import { screen, waitFor, within } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { ParametrosProyectoResponse, ReglaRedondeo } from "@/api/contract";
import { ParametrosPage } from "@/features/proyectos/pages/ParametrosPage";
import {
  parametrosCiFixture,
  parametrosFixture,
  perfilesRedondeoFixture,
  PROYECTO_1,
} from "@/test/fixtures/proyectos";
import { renderConProviders } from "@/test/render";
import { server } from "@/test/server";

const API = "*/api/v1";
const PORCENTAJE = "% CI del proyecto (0–100 %)";

function montar(params: Partial<ParametrosProyectoResponse> = {}) {
  const enviados: { reglaRedondeo?: ReglaRedondeo }[] = [];
  server.use(
    http.get(`${API}/proyectos/:id/parametros`, () =>
      HttpResponse.json({ ...parametrosFixture, ...params }),
    ),
    http.put(`${API}/proyectos/:id/parametros`, async ({ request }) => {
      enviados.push((await request.json()) as { reglaRedondeo?: ReglaRedondeo });
      return HttpResponse.json(parametrosFixture);
    }),
  );
  const { user } = renderConProviders(
    <Routes>
      <Route path="/proyectos/:id/parametros" element={<ParametrosPage />} />
      <Route path="/proyectos/:id" element={<p>Resumen del proyecto</p>} />
    </Routes>,
    { ruta: `/proyectos/${PROYECTO_1}/parametros` },
  );
  const elegir = async (campo: string, opcion: string) => {
    await user.click(await screen.findByRole("combobox", { name: campo }));
    await user.click(await screen.findByRole("option", { name: opcion }));
  };
  const guardar = () => user.click(screen.getByRole("button", { name: "Guardar parámetros" }));
  const confirmar = () => user.click(screen.getByRole("button", { name: "Cambiar y recalcular" }));
  return { user, enviados, elegir, guardar, confirmar };
}

const pasos = () =>
  within(screen.getByLabelText("Decimales de cada paso"))
    .getAllByRole("definition")
    .map((dd) => dd.textContent);

describe("ParametrosPage — redondeo de los cálculos", () => {
  it("muestra el perfil del proyecto, su explicación y los siete pasos", async () => {
    montar();

    // El primer montaje del archivo pasa de un segundo si la máquina está ocupada.
    const perfil = await screen.findByRole(
      "combobox",
      { name: "Perfil de redondeo" },
      { timeout: 4000 },
    );
    expect(perfil).toHaveTextContent("Cada costo a 2");
    expect(perfil).toHaveAccessibleDescription(/redondea a 2 decimales antes de sumarlo/i);
    expect(pasos()).toEqual([
      "Sin redondear",
      "2 decimales",
      "Sin redondear",
      "Sin redondear",
      "2 decimales",
      "2 decimales",
      "Sin redondear",
    ]);
  });

  it("elegir un perfil conserva el modo de empate del proyecto y pide confirmar", async () => {
    const { enviados, elegir, guardar, confirmar } = montar({
      reglaRedondeo: { ...parametrosFixture.reglaRedondeo, empates: "HALF_EVEN" },
    });

    await elegir("Perfil de redondeo", "Filas a 4");
    expect(pasos()[1]).toBe("4 decimales");
    await guardar();

    expect(await screen.findByRole("dialog")).toHaveTextContent(/todas las versiones/i);
    expect(enviados).toEqual([]);
    await confirmar();

    expect(await screen.findByText("Resumen del proyecto")).toBeInTheDocument();
    expect(enviados[0].reglaRedondeo).toEqual({
      ...perfilesRedondeoFixture[2].reglaRedondeo,
      empates: "HALF_EVEN",
    });
  });

  it("cancelar no envía nada y conserva lo elegido", async () => {
    const { user, enviados, elegir, guardar } = montar();

    await elegir("Perfil de redondeo", "Solo el precio final");
    await guardar();
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Cancelar" }),
    );

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(enviados).toEqual([]);
    expect(screen.getByRole("combobox", { name: "Perfil de redondeo" })).toHaveTextContent(
      "Solo el precio final",
    );
  });

  it("personalizar parte de la regla actual y envía los ocho campos", async () => {
    const { user, enviados, elegir, guardar, confirmar } = montar();

    await elegir("Perfil de redondeo", "Personalizado");
    await elegir("Subtotales", "3 decimales");
    await elegir("Costos indirectos", "Sin redondear");
    await elegir("Si la cifra termina justo en 5", "Al par: 15.425 → 15.42");
    await user.click(screen.getByRole("combobox", { name: "Precio unitario" }));
    expect(screen.queryByRole("option", { name: "Sin redondear" })).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
    await guardar();
    await screen.findByRole("dialog");
    await confirmar();

    await waitFor(() =>
      expect(enviados[0]?.reglaRedondeo).toEqual({
        costoHora: null,
        costoFila: 2,
        subtotales: 3,
        costoDirecto: null,
        costoIndirecto: null,
        precioUnitario: 2,
        renglon: null,
        empates: "HALF_EVEN",
      }),
    );
  });

  it("un proyecto con regla propia abre en Personalizado", async () => {
    montar({
      reglaRedondeo: { ...parametrosFixture.reglaRedondeo, costoDirecto: 3 },
      perfilRedondeo: "PERSONALIZADO",
    });

    expect(await screen.findByRole("combobox", { name: "Perfil de redondeo" })).toHaveTextContent(
      "Personalizado",
    );
    expect(screen.getByRole("combobox", { name: "Costo directo" })).toHaveTextContent(
      "3 decimales",
    );
  });

  it("se puede elegir el perfil solo con el teclado", async () => {
    const { user } = montar();

    const perfil = await screen.findByRole("combobox", { name: "Perfil de redondeo" });
    perfil.focus();
    await user.keyboard("{Enter}");
    await user.keyboard("{ArrowDown}{Enter}");

    expect(perfil).toHaveTextContent("Costo hora y cada costo a 2");
  });

  describe("modelo del SERCOP de 2026", () => {
    const CUMPLE = "Modelo SERCOP 2026 (dos decimales): esta regla cumple";
    const NO_CUMPLE = "Modelo SERCOP 2026 (dos decimales): esta regla no cumple";

    it("la regla por defecto no cumple, lo dice sin alarmar y deja guardar", async () => {
      const { enviados, guardar } = montar();

      const estado = await screen.findByRole("status");
      expect(estado).toHaveTextContent(NO_CUMPLE);
      expect(screen.getByText(/anteriores a diciembre de 2026/)).toBeInTheDocument();
      const tarjeta = estado.closest<HTMLElement>("[data-slot=card]")!;
      expect(within(tarjeta).queryByRole("alert")).not.toBeInTheDocument();
      await guardar();
      await waitFor(() => expect(enviados).toHaveLength(1));
    });

    it("«Usar dos decimales» elige el perfil, conserva los empates y se guarda confirmando", async () => {
      const { user, enviados, guardar, confirmar } = montar({
        reglaRedondeo: { ...parametrosFixture.reglaRedondeo, empates: "HALF_EVEN" },
      });

      await user.click(await screen.findByRole("button", { name: "Usar dos decimales" }));

      const estado = screen.getByRole("status");
      expect(estado).toHaveTextContent(CUMPLE);
      expect(estado).toHaveFocus();
      expect(screen.queryByRole("button", { name: "Usar dos decimales" })).not.toBeInTheDocument();
      expect(screen.getByRole("combobox", { name: "Perfil de redondeo" })).toHaveTextContent(
        "Costo hora y cada costo a 2",
      );
      expect(enviados).toEqual([]);

      await guardar();
      await screen.findByRole("dialog");
      await confirmar();
      await waitFor(() =>
        expect(enviados[0]?.reglaRedondeo).toEqual({
          ...perfilesRedondeoFixture[1].reglaRedondeo,
          empates: "HALF_EVEN",
        }),
      );
    });

    it("sigue a la regla personalizada paso a paso", async () => {
      const { user, elegir } = montar({
        reglaRedondeo: perfilesRedondeoFixture[1].reglaRedondeo,
        perfilRedondeo: "COSTO_HORA_Y_CADA_COSTO_A_2",
      });
      const estado = await screen.findByRole("status");
      expect(estado).toHaveTextContent(CUMPLE);

      await elegir("Perfil de redondeo", "Personalizado");
      await elegir("Costo directo", "2 decimales");
      expect(estado).toHaveTextContent(CUMPLE);
      await elegir("Total de cada rubro", "3 decimales");
      expect(estado).toHaveTextContent(NO_CUMPLE);

      // También sale de «Personalizado», no solo cambia los decimales.
      await user.click(screen.getByRole("button", { name: "Usar dos decimales" }));
      expect(screen.getByRole("combobox", { name: "Perfil de redondeo" })).toHaveTextContent(
        "Costo hora y cada costo a 2",
      );
    });

    it("sin catálogo enseña el estado, sin un botón que no podría elegir el perfil", async () => {
      server.use(
        http.get(`${API}/config/perfiles-redondeo`, () => new HttpResponse(null, { status: 500 })),
      );
      montar();

      expect(await screen.findByRole("status")).toHaveTextContent(NO_CUMPLE);
      await screen.findByText(/no se pudieron cargar los perfiles de redondeo/i);
      expect(screen.queryByRole("button", { name: "Usar dos decimales" })).not.toBeInTheDocument();
    });
  });

  it("sin cambiar la regla guarda sin preguntar y no la envía", async () => {
    const { enviados, guardar } = montar();

    await screen.findByRole("combobox", { name: "Perfil de redondeo" });
    await guardar();

    await waitFor(() => expect(enviados).toHaveLength(1));
    expect(enviados[0]).not.toHaveProperty("reglaRedondeo");
  });

  it("si el servidor rechaza la regla, muestra el motivo y deja reintentar", async () => {
    const { elegir, guardar, confirmar } = montar();
    server.use(
      http.put(`${API}/proyectos/:id/parametros`, () =>
        HttpResponse.json(
          { codigo: "validacion", mensaje: "reglaRedondeo: falta renglon" },
          { status: 400 },
        ),
      ),
    );

    await elegir("Perfil de redondeo", "Filas a 4");
    await guardar();
    await screen.findByRole("dialog");
    await confirmar();

    expect(await screen.findByText("reglaRedondeo: falta renglon")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cambiar y recalcular" })).toBeEnabled();
  });

  it("sin catálogo enseña los decimales vigentes y explica el fallo", async () => {
    server.use(
      http.get(`${API}/config/perfiles-redondeo`, () => new HttpResponse(null, { status: 500 })),
    );
    montar();

    expect(
      await screen.findByText(/no se pudieron cargar los perfiles de redondeo/i),
    ).toBeInTheDocument();
    expect(pasos()).toHaveLength(7);
  });

  it("lee 12.7998 % del servidor y lo envía igual", async () => {
    const enviadosCi: unknown[] = [];
    const { user, enviados, guardar } = montar({
      porcentajeIndirecto: 0.127998,
      porcentajeHerramientaMenor: 0.051234,
    });
    server.use(
      http.get(`${API}/proyectos/:id/ci`, () =>
        HttpResponse.json({ ...parametrosCiFixture, porcentajeIndirecto: 0.127998 }),
      ),
      http.put(`${API}/proyectos/:id/ci`, async ({ request }) => {
        enviadosCi.push(await request.json());
        return HttpResponse.json({ ...parametrosCiFixture, porcentajeIndirecto: 0.127998 });
      }),
    );

    const ci = await screen.findByLabelText(PORCENTAJE);
    expect(ci).toHaveValue("12.7998");
    await user.clear(ci);
    await user.type(ci, "12.7998");
    await user.click(screen.getByRole("button", { name: "Guardar CI" }));
    await waitFor(() => expect(enviadosCi[0]).toMatchObject({ porcentajeIndirecto: 0.127998 }));

    expect(screen.getByDisplayValue("5.1234")).toBeInTheDocument();
    await guardar();
    await waitFor(() =>
      expect(enviados[0]).toMatchObject({
        porcentajeIndirecto: 0.127998,
        porcentajeHerramientaMenor: 0.051234,
      }),
    );
  });
});
