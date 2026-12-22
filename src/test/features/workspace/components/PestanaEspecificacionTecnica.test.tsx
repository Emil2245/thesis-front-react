import { describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { screen } from "@testing-library/react";
import { PestanaEspecificacionTecnica } from "@/features/workspace/components/PestanaEspecificacionTecnica";
import { apuDetalleFixture } from "@/test/fixtures/apu";
import { renderConProviders } from "@/test/render";
import { server } from "@/test/server";

const etUrl = "*/api/v1/apus/:id/especificacion-tecnica";

describe("PestanaEspecificacionTecnica", () => {
  it.each([null, ""])("renders the empty specification state for %s", async (contenido) => {
    server.use(http.get(etUrl, ({ params }) => HttpResponse.json({ apuId: params.id, contenido })));
    renderConProviders(
      <PestanaEspecificacionTecnica apuId={apuDetalleFixture.id} presupuestoId="presupuesto-1" />,
    );
    expect(await screen.findByText("Sin especificación técnica")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  // H-8.3: la pestaña se tragaba el error y el panel descartaba el borrador.
  it("conserva el texto escrito si el servidor no puede guardarlo", async () => {
    server.use(
      http.get(etUrl, ({ params }) =>
        HttpResponse.json({ apuId: params.id, contenido: "Texto original" }),
      ),
      http.put(etUrl, () =>
        HttpResponse.json({ codigo: "error-interno", mensaje: "Error interno" }, { status: 500 }),
      ),
    );
    const { user } = renderConProviders(
      <PestanaEspecificacionTecnica apuId={apuDetalleFixture.id} presupuestoId="presupuesto-1" />,
    );
    const campo = await screen.findByRole("textbox", { name: "Especificación técnica" });
    await user.clear(campo);
    await user.type(campo, "Texto nuevo");
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    expect((await screen.findAllByRole("alert")).length).toBeGreaterThan(0);
    expect(screen.getByRole("textbox", { name: "Especificación técnica" })).toHaveValue(
      "Texto nuevo",
    );
  });
});
