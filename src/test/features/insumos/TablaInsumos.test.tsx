import { describe, expect, it, beforeEach } from "vitest";
import { renderConProviders } from "@/test/render";
import { screen, waitFor, within } from "@testing-library/react";
import { TablaInsumos } from "@/features/insumos/components/TablaInsumos";
import { server } from "@/test/server";
import { http, HttpResponse } from "msw";
import { pagina } from "@/test/handlers";
import { useSesionStore } from "@/features/auth/sesion";
import { usuarioFixture } from "@/test/fixtures/auth";
import { importResultadoConErroresFixture, insumosFixture } from "@/test/fixtures/insumos";

const API = "*/api/v1";

describe("TablaInsumos", () => {
  beforeEach(() => {
    useSesionStore.setState({ usuario: usuarioFixture, cargando: false });
  });

  it("renders rows", async () => {
    renderConProviders(<TablaInsumos proyectoId={"01927f4e-1a2b-7c3d-8e4f-000000000001"} />);

    await waitFor(() => {
      expect(screen.getByText("Cemento Portland Tipo I")).toBeInTheDocument();
    });

    expect(screen.getByText("Albañil")).toBeInTheDocument();
    expect(screen.getByText("Retroexcavadora")).toBeInTheDocument();
  });

  it("muestra el precio importado con todos sus decimales", async () => {
    server.use(
      http.get(`${API}/proyectos/:id/insumos`, () =>
        HttpResponse.json(pagina([{ ...insumosFixture[0], precioUnitario: 6.125 }])),
      ),
    );
    renderConProviders(<TablaInsumos proyectoId={"01927f4e-1a2b-7c3d-8e4f-000000000001"} />);

    expect(await screen.findByText("$6.125")).toBeInTheDocument();
  });

  it("un precio antiguo muestra su fecha, y uno reciente, nada", async () => {
    renderConProviders(<TablaInsumos proyectoId={"01927f4e-1a2b-7c3d-8e4f-000000000001"} />);

    await waitFor(() => {
      // Arena fina is desactualizado=true
      expect(screen.getByText("Arena fina")).toBeInTheDocument();
    });

    expect(screen.getByRole("row", { name: /Arena fina/ })).toHaveTextContent(
      "Precio de noviembre de 2025",
    );
    expect(screen.getByRole("row", { name: /Cemento Portland Tipo I/ })).not.toHaveTextContent(
      "Precio de",
    );
  });

  it("Ver uso no está deshabilitado y abre el diálogo con los APUs que lo usan (plan 071)", async () => {
    const { user } = renderConProviders(
      <TablaInsumos proyectoId={"01927f4e-1a2b-7c3d-8e4f-000000000001"} />,
    );

    await waitFor(() => {
      expect(screen.getByText("Cemento Portland Tipo I")).toBeInTheDocument();
    });

    const filas = screen.getAllByRole("row");
    const fila = filas.find((row) => row.textContent?.includes("Cemento Portland Tipo I"))!;
    await user.click(
      within(fila).getByRole("button", { name: "Acciones de Cemento Portland Tipo I" }),
    );

    const verUso = await screen.findByRole("menuitem", { name: /ver uso/i });
    expect(verUso).not.toHaveAttribute("aria-disabled");
    await user.click(verUso);

    await waitFor(() => {
      expect(screen.getByText("APU-001")).toBeInTheDocument();
      expect(screen.getByText("APU-002")).toBeInTheDocument();
    });
  });

  it("sin insumos, sugiere copiar una base o crear el primero", async () => {
    server.use(http.get(`${API}/proyectos/:id/insumos`, () => HttpResponse.json(pagina([]))));

    const { user } = renderConProviders(
      <TablaInsumos proyectoId={"01927f4e-1a2b-7c3d-8e4f-000000000001"} />,
    );

    await waitFor(() => {
      expect(screen.getByText(/No hay insumos/i)).toBeInTheDocument();
      expect(screen.getByText(/Nuevo insumo/i)).toBeInTheDocument();
    });
    await user.click(screen.getByRole("button", { name: "Copiar una base" }));
    expect(
      await screen.findByRole("dialog", { name: "Copiar base de insumos" }),
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");

    // Con un filtro puesto no es que falten insumos: es que ninguno coincide.
    await user.click(screen.getByRole("tab", { name: "Equipo" }));
    expect(
      await screen.findByText("No se encontraron insumos con esos filtros."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Copiar una base" })).not.toBeInTheDocument();
  });

  it("al volver a abrir la importación empieza de cero", async () => {
    server.use(
      http.post(`${API}/proyectos/:id/insumos/importar`, () =>
        HttpResponse.json(importResultadoConErroresFixture),
      ),
    );
    const { user } = renderConProviders(
      <TablaInsumos proyectoId={"01927f4e-1a2b-7c3d-8e4f-000000000001"} />,
    );
    await screen.findByText("Cemento Portland Tipo I");

    await user.click(screen.getByRole("button", { name: /Importar CSV/ }));
    await user.upload(
      screen.getByLabelText(/Archivo CSV/i),
      new File(["codigo,tipo,descripcion,unidad,precio\nM-1,MATERIAL,Cal,kg,1"], "insumos.csv", {
        type: "text/csv",
      }),
    );
    await user.click(await screen.findByRole("button", { name: "Importar" }));
    expect(await screen.findByText(/Fila 3/)).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: /Importar CSV/ }));

    expect(await screen.findByText(/Paso 1 de 2/)).toBeInTheDocument();
    expect(screen.queryByText(/Fila 3/)).not.toBeInTheDocument();
  });
});
