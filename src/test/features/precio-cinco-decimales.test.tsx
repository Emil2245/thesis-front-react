import { http, HttpResponse } from "msw";
import { render, screen } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { EditorApu } from "@/features/apu-editor/components/EditorApu";
import { ListaApusPage } from "@/features/apu-editor/pages/ListaApusPage";
import { CronogramaValorizado } from "@/features/cronograma/components/CronogramaValorizado";
import { PresupuestoPage } from "@/features/presupuesto/pages/PresupuestoPage";
import { PestanaApu } from "@/features/workspace/components/PestanaApu";
import { PresupuestoCompacto } from "@/features/workspace/components/PresupuestoCompacto";
import {
  APU_1,
  apuCalculoFixture,
  apuDetalleFixture,
  apuResumenFixture,
} from "@/test/fixtures/apu";
import { cronogramaVistasFixture } from "@/test/fixtures/cronograma";
import { presupuestoFixture } from "@/test/fixtures/presupuesto";
import { parametrosFixture, perfilesRedondeoFixture, PROYECTO_1 } from "@/test/fixtures/proyectos";
import { pagina } from "@/test/handlers";
import { renderConProviders } from "@/test/render";
import { server } from "@/test/server";

const API = "*/api/v1";
const regla = perfilesRedondeoFixture[5].reglaRedondeo;
const apu = { ...apuDetalleFixture, costoTotal: 15.424996, precioUnitario: 15.425 };

/** Sustituye el precio de todos los rubros, a cualquier nivel del árbol. */
const conPrecio = <T,>(valor: T): T =>
  JSON.parse(
    JSON.stringify(valor, (clave, v: unknown) => (clave === "precioUnitario" ? "15.425000" : v)),
  ) as T;

describe("con precio a 5 decimales, cada pantalla lo muestra completo", () => {
  beforeEach(() => {
    server.use(
      http.get(`${API}/proyectos/:id/parametros`, () =>
        HttpResponse.json({
          ...parametrosFixture,
          reglaRedondeo: regla,
          perfilRedondeo: "PRECIO_A_5",
        }),
      ),
      http.get(`${API}/apus/:id`, () => HttpResponse.json(apu)),
      http.get(`${API}/apus/:id/calculo`, () =>
        HttpResponse.json({
          ...apuCalculoFixture,
          resumen: { cd: 13.41, ci: 2.014996, ct: 15.424996, pu: 15.425 },
        }),
      ),
    );
  });

  it("editor de APU y su desglose", async () => {
    const { user } = renderConProviders(<EditorApu apuId={APU_1} proyectoId={PROYECTO_1} />);

    expect(await screen.findByText("$15.42500")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Desglose" }));
    const dialogo = await screen.findByRole("dialog");
    expect(await screen.findByText("$2.014996")).toBeInTheDocument();
    expect(dialogo).toHaveTextContent("Precio unitario$15.42500");
  });

  it("listado de APU", async () => {
    server.use(
      http.get(`${API}/presupuestos/:id/apus`, () =>
        HttpResponse.json(
          pagina([{ ...apuResumenFixture[0], costoTotal: 15.424996, precioUnitario: 15.425 }]),
        ),
      ),
    );
    renderConProviders(
      <Routes>
        <Route path="/proyectos/:id/apus" element={<ListaApusPage />} />
      </Routes>,
      { ruta: `/proyectos/${PROYECTO_1}/apus` },
    );

    expect(await screen.findByText("$15.42500")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Precio unitario" })).toBeInTheDocument();
  });

  it("presupuesto", async () => {
    server.use(
      http.get(`${API}/presupuestos/:id`, () => HttpResponse.json(conPrecio(presupuestoFixture))),
    );
    const { user } = renderConProviders(
      <Routes>
        <Route path="/proyectos/:id/presupuesto" element={<PresupuestoPage />} />
      </Routes>,
      { ruta: `/proyectos/${PROYECTO_1}/presupuesto` },
    );

    // Los capítulos llegan plegados: se abren hasta que aparecen los rubros.
    for (const nombre of [/expandir/i, /expandir/i]) {
      const botones = await screen.findAllByRole("button", { name: nombre });
      for (const boton of botones) await user.click(boton);
      if (screen.queryAllByText("$15.42500").length > 0) break;
    }
    expect(screen.getAllByText("$15.42500").length).toBeGreaterThan(0);
  });

  it("espacio de trabajo", async () => {
    renderConProviders(
      <>
        <PresupuestoCompacto
          presupuesto={conPrecio(presupuestoFixture)}
          regla={regla}
          busqueda="a"
        />
        <PestanaApu apuId={APU_1} proyectoId={PROYECTO_1} />
      </>,
    );

    expect((await screen.findAllByText("$15.42500")).length).toBeGreaterThan(0);
    expect((await screen.findByText("PU")).closest("div")).toHaveTextContent("15.42500");
  });

  it("cronograma valorizado", () => {
    const { rerender } = render(
      <CronogramaValorizado
        valorizado={conPrecio(cronogramaVistasFixture.valorizado)}
        regla={regla}
        unidadTiempo="SEMANA"
      />,
    );
    expect(screen.getAllByText("$15.42500").length).toBeGreaterThan(0);

    rerender(
      <CronogramaValorizado
        valorizado={conPrecio(cronogramaVistasFixture.valorizado)}
        regla={{ ...regla, precioUnitario: 2 }}
        unidadTiempo="SEMANA"
      />,
    );
    expect(screen.queryByText("$15.42500")).not.toBeInTheDocument();
  });
});
