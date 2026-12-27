import { describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { screen, waitFor, within } from "@testing-library/react";
import { PestanaInsumos } from "@/features/workspace/components/PestanaInsumos";
import { apuDetalleFixture } from "@/test/fixtures/apu";
import { renderConProviders } from "@/test/render";
import { server } from "@/test/server";

describe("PestanaInsumos", () => {
  it("loads the selected APU and derives rows from its details", async () => {
    let observedPath = "";
    server.use(
      http.get("*/api/v1/apus/:id", ({ request }) => {
        observedPath = new URL(request.url).pathname;
        return HttpResponse.json(apuDetalleFixture);
      }),
    );

    renderConProviders(
      <PestanaInsumos
        apuId={apuDetalleFixture.id}
        proyectoId="proyecto-1"
        presupuestoId="presupuesto-1"
      />,
    );

    expect(await screen.findByText("Retroexcavadora")).toBeInTheDocument();
    expect(screen.getByText("Albañil")).toBeInTheDocument();
    expect(observedPath).toBe(`/api/v1/apus/${apuDetalleFixture.id}`);
  });

  const albanil = apuDetalleFixture.secciones
    .flatMap((s) => s.detalles)
    .find((d) => d.descripcion === "Albañil")!;
  const uso = (apuId: string, override: boolean) => ({
    apuId,
    codigo: "A",
    descripcion: "APU",
    bloque: "N",
    override,
  });

  function preparar(usos: ReturnType<typeof uso>[]) {
    const guardado = vi.fn();
    const insumo = {
      id: albanil.insumoId!,
      codigo: "MO-1",
      tipo: "MANO_OBRA",
      descripcion: "Albañil",
      unidad: "h",
      precioUnitario: 4.28,
      fechaActualizacion: "2026-12-01T00:00:00Z",
      desactualizado: false,
    };
    const ruta = "*/api/v1/proyectos/proyecto-1/insumos/:id";
    server.use(
      http.get("*/api/v1/apus/:id", () => HttpResponse.json(apuDetalleFixture)),
      http.get(`${ruta}/usos`, () => HttpResponse.json(usos)),
      http.get(ruta, () => HttpResponse.json(insumo)),
      http.put(ruta, async ({ request, params }) => {
        guardado(params.id, await request.json());
        return HttpResponse.json({ ...insumo, precioUnitario: 5 });
      }),
    );
    return {
      guardado,
      ...renderConProviders(
        <PestanaInsumos
          apuId={apuDetalleFixture.id}
          proyectoId="proyecto-1"
          presupuestoId="presupuesto-1"
        />,
      ),
    };
  }

  it("avisa cuántos APU cambian y guarda el insumo del proyecto", async () => {
    const { user, guardado } = preparar([uso("a", false), uso("b", false), uso("c", true)]);
    await user.click(await screen.findByRole("button", { name: "Editar insumo Albañil" }));
    const dialogo = await screen.findByRole("dialog", { name: "Editar insumo" });
    expect(await within(dialogo).findByText(/Se usa en 3 APU/)).toHaveTextContent(
      "se aplicará en 2; el otro tiene precio manual",
    );
    const precio = within(dialogo).getByLabelText("Jornal/hr");
    await user.clear(precio);
    await user.type(precio, "5");
    await user.click(within(dialogo).getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(guardado).toHaveBeenCalledWith(albanil.insumoId, {
      descripcion: "Albañil",
      unidad: "h",
      precioUnitario: 5,
    });
  });

  it("si el APU abierto tiene precio manual dice cómo cambiarlo", async () => {
    const { user } = preparar([uso(apuDetalleFixture.id, true)]);
    await user.click(await screen.findByRole("button", { name: "Editar insumo Albañil" }));
    expect(await screen.findByText(/no cambiará/)).toBeInTheDocument();
    expect(screen.getByText(/usa «Editar APU»/)).toBeInTheDocument();
  });
});
