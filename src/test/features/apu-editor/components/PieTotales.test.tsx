import { describe, expect, it, vi } from "vitest";
import { renderConProviders } from "@/test/render";
import { screen, waitFor } from "@testing-library/react";
import { ApiError } from "@/api/problem";
import { PieTotales } from "@/features/apu-editor/components/PieTotales";
import { apuDetalleFixture } from "@/test/fixtures/apu";
import { perfilesRedondeoFixture } from "@/test/fixtures/proyectos";
import type { ApuResponse } from "@/api/contract";

function apuConPorcentajePropio(): ApuResponse {
  return {
    ...apuDetalleFixture,
    porcentajeIndirecto: 0.2,
    porcentajeIndirectoEfectivo: 0.2,
  };
}

describe("PieTotales", () => {
  it("muestra CD, CI y CT normales", () => {
    renderConProviders(
      <PieTotales
        apu={apuDetalleFixture}
        onEditarPorcentajeCi={() => Promise.resolve()}
        onAbrirDesglose={() => {}}
      />,
    );
    expect(screen.getByText("Costo Directo")).toBeInTheDocument();
    expect(screen.getByText("Costo Indirecto")).toBeInTheDocument();
    expect(screen.getByText("Costo Total")).toBeInTheDocument();
  });

  it("guarda un % de herramienta menor propio y permite volver al del proyecto", async () => {
    const onEditarPorcentajeHm = vi.fn(() => Promise.resolve());
    const { user } = renderConProviders(
      <PieTotales
        apu={{
          ...apuDetalleFixture,
          porcentajeHerramientaMenor: 0.08,
          porcentajeHerramientaMenorEfectivo: 0.08,
        }}
        onEditarPorcentajeCi={() => Promise.resolve()}
        onEditarPorcentajeHm={onEditarPorcentajeHm}
        onAbrirDesglose={() => {}}
      />,
    );

    await user.click(
      screen.getByRole("button", { name: /editar porcentaje de herramienta menor/i }),
    );
    const campo = screen.getByRole("textbox", { name: "% Herramienta menor" });
    expect(campo).toHaveValue("8");
    await user.clear(campo);
    await user.type(campo, "16");
    await user.click(screen.getByRole("button", { name: "OK" }));
    expect(onEditarPorcentajeHm).toHaveBeenLastCalledWith("0.160000");

    await user.click(screen.getByRole("button", { name: "Usar valor del proyecto" }));
    expect(onEditarPorcentajeHm).toHaveBeenLastCalledWith(null);
  });

  it("muestra el error si no se puede guardar el % de herramienta menor", async () => {
    const { user } = renderConProviders(
      <PieTotales
        apu={apuDetalleFixture}
        onEditarPorcentajeCi={() => Promise.resolve()}
        onEditarPorcentajeHm={() =>
          Promise.reject(new Error("porcentajeHerramientaMenor supera el máximo permitido"))
        }
        onAbrirDesglose={() => {}}
      />,
    );

    await user.click(
      screen.getByRole("button", { name: /editar porcentaje de herramienta menor/i }),
    );
    await user.type(screen.getByRole("textbox"), "50{Enter}");
    expect(await screen.findByRole("alert")).not.toBeEmptyDOMElement();
  });

  it("nunca muestra CD Ajustado (el backend no expone ese campo)", () => {
    renderConProviders(
      <PieTotales
        apu={apuDetalleFixture}
        onEditarPorcentajeCi={() => Promise.resolve()}
        onAbrirDesglose={() => {}}
      />,
    );
    expect(screen.queryByText("CD Ajustado")).not.toBeInTheDocument();
  });

  it("edita y guarda el porcentaje propio como puntos porcentuales sin cambiar su valor", async () => {
    const onEditarPorcentajeCi = vi.fn(() => Promise.resolve());
    const { user } = renderConProviders(
      <PieTotales
        apu={apuConPorcentajePropio()}
        onEditarPorcentajeCi={onEditarPorcentajeCi}
        onAbrirDesglose={() => {}}
        ciIndividualHabilitado
      />,
    );

    await user.click(screen.getByRole("button", { name: /editar porcentaje de indirectos/i }));
    expect(screen.getByRole("textbox")).toHaveValue("20");
    await user.click(screen.getByRole("button", { name: "OK" }));

    expect(onEditarPorcentajeCi).toHaveBeenCalledWith("0.200000");
  });

  // Core guarda 0 como valor propio y `null` como «heredar»: son dos cosas.
  it.each([
    ["0", "0.000000"],
    ["", null],
  ])("al escribir «%s» manda %s", async (texto, esperado) => {
    const onEditarPorcentajeCi = vi.fn(() => Promise.resolve());
    const { user } = renderConProviders(
      <PieTotales
        apu={apuConPorcentajePropio()}
        onEditarPorcentajeCi={onEditarPorcentajeCi}
        onAbrirDesglose={() => {}}
        ciIndividualHabilitado
      />,
    );

    await user.click(screen.getByRole("button", { name: /editar porcentaje de indirectos/i }));
    await user.clear(screen.getByRole("textbox"));
    if (texto) await user.type(screen.getByRole("textbox"), texto);
    await user.click(screen.getByRole("button", { name: "OK" }));

    expect(onEditarPorcentajeCi).toHaveBeenCalledWith(esperado);
  });

  it("rechaza más de cuatro decimales y conserva la edición si el backend falla", async () => {
    const onEditarPorcentajeCi = vi.fn(() =>
      Promise.reject(
        new ApiError({ codigo: "ci-individual-deshabilitado", mensaje: "CI deshabilitado" }, 409),
      ),
    );
    const { user } = renderConProviders(
      <PieTotales
        apu={apuConPorcentajePropio()}
        onEditarPorcentajeCi={onEditarPorcentajeCi}
        onAbrirDesglose={() => {}}
        ciIndividualHabilitado
      />,
    );

    await user.click(screen.getByRole("button", { name: /editar porcentaje de indirectos/i }));
    await user.type(screen.getByRole("textbox"), ".12345");
    await user.click(screen.getByRole("button", { name: "OK" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Máximo 4 decimales");
    expect(onEditarPorcentajeCi).not.toHaveBeenCalled();

    await user.type(screen.getByRole("textbox"), "{Backspace}");
    await user.click(screen.getByRole("button", { name: "OK" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("CI deshabilitado"));
    expect(screen.getByRole("textbox")).toHaveValue("20.1234");
  });

  it("el enlace de vuelta enseña el CI del proyecto, no el del APU", () => {
    renderConProviders(
      <PieTotales
        apu={apuConPorcentajePropio()}
        onEditarPorcentajeCi={() => Promise.resolve()}
        onAbrirDesglose={() => {}}
        ciIndividualHabilitado
        porcentajeCiProyecto={0.18}
      />,
    );
    expect(screen.getByRole("button", { name: /usar valor del proyecto/i })).toHaveTextContent(
      "18.00%",
    );
  });

  it("muestra badge Valor propio cuando porcentajeIndirecto no es null", () => {
    renderConProviders(
      <PieTotales
        apu={apuConPorcentajePropio()}
        onEditarPorcentajeCi={() => Promise.resolve()}
        onAbrirDesglose={() => {}}
        ciIndividualHabilitado
      />,
    );
    expect(screen.getByText("Valor propio")).toBeInTheDocument();
  });

  // `ApuResponse` lleva @JsonInclude(NON_NULL) en el backend: cuando el APU
  // hereda el %CI del proyecto la clave `porcentajeIndirecto` NO viene en el
  // JSON, así que en TS es `undefined`, no `null`. Con `!== null` la insignia
  // salía en TODOS los APU. La fixture debe OMITIR la clave, no ponerla a
  // `null`: ponerla a `null` hace pasar el test en falso y es justo lo que
  // enmascaraba el bug.
  it("no muestra Valor propio ni el enlace al valor del proyecto cuando el APU hereda", () => {
    expect(apuDetalleFixture).not.toHaveProperty("porcentajeIndirecto");

    renderConProviders(
      <PieTotales
        apu={apuDetalleFixture}
        onEditarPorcentajeCi={() => Promise.resolve()}
        onAbrirDesglose={() => {}}
      />,
    );

    expect(screen.queryByText("Valor propio")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /usar valor del proyecto/i }),
    ).not.toBeInTheDocument();
  });

  it("ofrece volver al valor del proyecto cuando el APU tiene override propio", () => {
    renderConProviders(
      <PieTotales
        apu={{ ...apuDetalleFixture, porcentajeIndirecto: 0.22 }}
        onEditarPorcentajeCi={() => Promise.resolve()}
        onAbrirDesglose={() => {}}
        ciIndividualHabilitado
      />,
    );

    expect(screen.getByText("Valor propio")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /usar valor del proyecto/i })).toBeInTheDocument();
  });

  it("mantiene CI efectivo en solo lectura cuando CI individual está deshabilitado", () => {
    renderConProviders(
      <PieTotales
        apu={apuConPorcentajePropio()}
        onEditarPorcentajeCi={() => Promise.resolve()}
        onAbrirDesglose={() => {}}
        ciIndividualHabilitado={false}
      />,
    );
    expect(screen.getByText("Valor propio")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /editar porcentaje de indirectos/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /usar valor del proyecto/i }),
    ).not.toBeInTheDocument();
  });

  // El descuento de rubro no está pendiente: fue retirado (plan backend 015 y
  // rollout docs 2026-08-31, P-24/S-24 WITHDRAWN). Dejar el botón deshabilitado
  // prometía algo que el backend decidió no tener.
  it("no ofrece ningún control de descuento del rubro", () => {
    renderConProviders(
      <PieTotales
        apu={apuDetalleFixture}
        onEditarPorcentajeCi={() => Promise.resolve()}
        onAbrirDesglose={() => {}}
      />,
    );
    expect(screen.queryByRole("button", { name: /descuento/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/El descuento se aplica al costo directo/)).not.toBeInTheDocument();
  });

  // Plan 052 rebanada 3: el endpoint `GET /apus/{apuId}/calculo` existía ya,
  // pero la forma del DTO no casaba y por eso el botón seguía apagado. El plan
  // 059 alineó `ApuCalculoResponse` (e182d2a), así que el gate ya no describe
  // nada: queda encenderlo.
  it("Desglose está habilitado e invoca onAbrirDesglose", async () => {
    const abrir = vi.fn();
    const { user } = renderConProviders(
      <PieTotales
        apu={apuDetalleFixture}
        onEditarPorcentajeCi={() => Promise.resolve()}
        onAbrirDesglose={abrir}
      />,
    );

    const boton = screen.getByRole("button", { name: /desglose/i });
    expect(boton).toBeEnabled();

    await user.click(boton);
    expect(abrir).toHaveBeenCalled();
  });

  it("acepta 12.7998 % y lo muestra sin ceros de más", async () => {
    const onEditarPorcentajeCi = vi.fn(() => Promise.resolve());
    const { user } = renderConProviders(
      <PieTotales
        apu={{
          ...apuDetalleFixture,
          porcentajeIndirecto: 0.127998,
          porcentajeIndirectoEfectivo: 0.127998,
          porcentajeHerramientaMenorEfectivo: 0.05,
        }}
        onEditarPorcentajeCi={onEditarPorcentajeCi}
        onAbrirDesglose={() => {}}
        ciIndividualHabilitado
      />,
    );

    expect(screen.getByText("12.7998%")).toBeInTheDocument();
    expect(screen.getByText("5.00%")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /editar porcentaje de indirectos/i }));
    expect(screen.getByRole("textbox")).toHaveValue("12.7998");
    await user.click(screen.getByRole("button", { name: "OK" }));
    expect(onEditarPorcentajeCi).toHaveBeenCalledWith("0.127998");
  });

  it("separa el costo total del precio unitario cuando la regla los hace distintos", () => {
    renderConProviders(
      <PieTotales
        apu={{ ...apuDetalleFixture, costoTotal: 15.424996, precioUnitario: 15.425 }}
        regla={perfilesRedondeoFixture[5].reglaRedondeo}
        onEditarPorcentajeCi={() => Promise.resolve()}
        onAbrirDesglose={() => {}}
      />,
    );
    expect(screen.getByText("Costo Total")).toBeInTheDocument();
    expect(screen.getByText("$15.424996")).toBeInTheDocument();
    expect(screen.getByText("Precio unitario")).toBeInTheDocument();
    expect(screen.getByText("$15.42500")).toBeInTheDocument();
  });
});
