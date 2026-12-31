import { render, screen, waitFor, within } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import type { SeccionTipo, UsarPrecio } from "@/api/contract";
import { FormularioApuManualCompleto } from "@/features/workspace/components/agregar-apu/FormularioApuManualCompleto";
import { crearQueryClient, renderConProviders } from "@/test/render";
import { qk } from "@/api/queryKeys";
import { server } from "@/test/server";
import { parametrosFixture } from "@/test/fixtures/proyectos";
import { apuDetalleFixture } from "@/test/fixtures/apu";
import { presupuestoFixture } from "@/test/fixtures/presupuesto";

const API = "*/api/v1";
const PROYECTO = "01927f4e-1a2b-7c3d-8e4f-000000000001";
const PRESUPUESTO = "0198c1a0-0000-7000-8000-000000000011";
const CAPITULO = "0198c1a1-0000-7000-8000-000000000010";
const IDS: Record<SeccionTipo, string> = {
  EQUIPO: "018f8a20-0000-7000-8000-000000000015",
  MANO_OBRA: "018f8a20-0000-7000-8000-000000000013",
  MATERIAL: "018f8a20-0000-7000-8000-000000000010",
  TRANSPORTE: "018f8a20-0000-7000-8000-000000000017",
};
const MATERIAL_ALTERNATIVO = "018f8a20-0000-7000-8000-000000000011";

vi.mock("@/features/apu-editor/components/SelectorInsumo", () => ({
  SelectorInsumo: ({
    abierto,
    tipo,
    onSeleccionar,
  }: {
    abierto: boolean;
    tipo: SeccionTipo;
    onSeleccionar: (
      seleccion: { seccionTipo: SeccionTipo; insumoId: string; usarPrecio?: UsarPrecio },
      insumo: { codigo: string; descripcion: string; unidad: string },
    ) => void;
  }) =>
    abierto ? (
      <div>
        <button
          type="button"
          onClick={() =>
            onSeleccionar(
              { seccionTipo: tipo, insumoId: IDS[tipo] },
              { codigo: `C-${tipo}`, descripcion: "Insumo elegido", unidad: "u" },
            )
          }
        >
          Seleccionar {tipo}
        </button>
        {tipo === "MATERIAL" && (
          <button
            type="button"
            onClick={() =>
              onSeleccionar(
                { seccionTipo: tipo, insumoId: MATERIAL_ALTERNATIVO },
                { codigo: "C-ALT", descripcion: "Insumo alternativo", unidad: "u" },
              )
            }
          >
            Seleccionar MATERIAL alternativo
          </button>
        )}
        <button
          type="button"
          onClick={() =>
            onSeleccionar(
              { seccionTipo: tipo, insumoId: IDS[tipo], usarPrecio: "ELEGIDO" },
              { codigo: `C-${tipo}`, descripcion: "Insumo central", unidad: "u" },
            )
          }
        >
          Usar el precio elegido
        </button>
      </div>
    ) : null,
}));

function renderFormulario(
  overrides: Partial<React.ComponentProps<typeof FormularioApuManualCompleto>> = {},
) {
  const props: React.ComponentProps<typeof FormularioApuManualCompleto> = {
    presupuestoId: PRESUPUESTO,
    proyectoId: PROYECTO,
    onCreado: vi.fn(),
    onCancelar: vi.fn(),
    ...overrides,
  };
  return { props, ...renderConProviders(<FormularioApuManualCompleto {...props} />) };
}

async function agregar(user: ReturnType<typeof renderConProviders>["user"], seccion: string) {
  const region = screen.getByRole("region", { name: seccion });
  await user.click(within(region).getByRole("button", { name: "Agregar insumo" }));
  await user.click(screen.getByRole("button", { name: `Seleccionar ${seccion}` }));
}

describe("FormularioApuManualCompleto", () => {
  // El selector busca en toda la base (y en las centrales); el formulario
  // resolvía el nombre contra los primeros 200 insumos del proyecto y, fuera de
  // ellos, enseñaba el UUID.
  it("nombra el insumo elegido aunque no esté en la primera página de la base", async () => {
    server.use(
      http.get(`${API}/proyectos/:id/insumos`, () =>
        HttpResponse.json({ items: [], page: 0, size: 200, total: 661, totalPaginas: 4 }),
      ),
    );
    const { user } = renderFormulario();

    await agregar(user, "MATERIAL");

    expect(screen.getByRole("region", { name: "MATERIAL" })).toHaveTextContent(
      "C-MATERIAL — Insumo elegido",
    );
  });

  it("muestra las cuatro secciones vacías, omite el código autogenerado y cancela sin enviar", async () => {
    let posts = 0;
    server.use(
      http.post(`${API}/presupuestos/:id/apus/completo`, () => {
        posts += 1;
        return HttpResponse.json({ apu: apuDetalleFixture, presupuesto: presupuestoFixture });
      }),
    );
    const { user, props } = renderFormulario();

    for (const nombre of ["EQUIPO", "MANO_OBRA", "MATERIAL", "TRANSPORTE"]) {
      expect(screen.getByRole("region", { name: nombre })).toHaveTextContent("Sin insumos");
    }
    const codigo = await screen.findByLabelText("Código");
    await waitFor(() => expect(codigo).toBeDisabled());
    expect(codigo).toHaveAttribute("placeholder", "Generado automáticamente");

    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(props.onCancelar).toHaveBeenCalledOnce();
    expect(posts).toBe(0);
  });

  it("en modo manual exige código y enfoca el primer campo inválido", async () => {
    server.use(
      http.get(`${API}/proyectos/:id/parametros`, () =>
        HttpResponse.json({ ...parametrosFixture, modoCodigoRubro: "MANUAL" }),
      ),
    );
    const { user } = renderFormulario();

    await user.click(await screen.findByRole("button", { name: "Crear APU" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Corrige los campos indicados");
    expect(screen.getByText("El código es obligatorio")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("Código")).toHaveFocus());
  });

  it("bloquea override y submit si falla el refetch con un opt-in habilitado en caché", async () => {
    const client = crearQueryClient();
    client.setQueryData(qk.parametrosProyectoCi(PROYECTO), {
      proyectoId: PROYECTO,
      porcentajeIndirecto: 0.15,
      ciIndividualHabilitado: true,
      cantidadOverrides: 1,
    });
    let comenzar!: () => void;
    const requestIniciada = new Promise<void>((resolve) => {
      comenzar = resolve;
    });
    let liberar!: () => void;
    const respuesta = new Promise<void>((resolve) => {
      liberar = resolve;
    });
    server.use(
      http.get(`${API}/proyectos/:id/ci`, async () => {
        comenzar();
        await respuesta;
        return HttpResponse.json({ codigo: "fallo", mensaje: "No disponible" }, { status: 500 });
      }),
    );
    render(
      <QueryClientProvider client={client}>
        <FormularioApuManualCompleto
          presupuestoId={PRESUPUESTO}
          proyectoId={PROYECTO}
          onCreado={vi.fn()}
          onCancelar={vi.fn()}
        />
      </QueryClientProvider>,
    );

    await requestIniciada;
    expect(screen.queryByLabelText("Porcentaje indirecto (%)")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Crear APU" })).toBeDisabled();
    liberar();
    await waitFor(() =>
      expect(client.getQueryState(qk.parametrosProyectoCi(PROYECTO))?.status).toBe("error"),
    );
    expect(screen.queryByLabelText("Porcentaje indirecto (%)")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Crear APU" })).toBeDisabled();
  });

  it("oculta la entrada de CI cuando el opt-in del proyecto está apagado", async () => {
    const { user } = renderFormulario();
    await waitFor(() => expect(screen.getByRole("button", { name: "Crear APU" })).toBeEnabled());
    expect(screen.queryByLabelText("Porcentaje indirecto (%)")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Descripción"), "APU heredado");
    await user.type(screen.getByLabelText("Unidad"), "u");
    await agregar(user, "MATERIAL");
    await user.click(screen.getByRole("button", { name: "Crear APU" }));
    expect(screen.queryByLabelText("Porcentaje indirecto (%)")).not.toBeInTheDocument();
  });

  it("valida cantidades y rendimientos positivos en las secciones aplicables", async () => {
    const { user } = renderFormulario();
    await agregar(user, "EQUIPO");
    await agregar(user, "MATERIAL");
    await user.type(screen.getByLabelText("Descripción"), "Excavación manual");
    await user.type(screen.getByLabelText("Unidad"), "m3");
    await user.clear(screen.getByLabelText("Cantidad de EQUIPO 1"));
    await user.type(screen.getByLabelText("Cantidad de EQUIPO 1"), "0");

    await user.click(screen.getByRole("button", { name: "Crear APU" }));

    expect(screen.getByText("La cantidad debe ser mayor que cero")).toBeInTheDocument();
    expect(screen.getByText("El rendimiento debe ser mayor que cero")).toBeInTheDocument();
    expect(screen.queryByLabelText("Rendimiento de MATERIAL 1")).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("Cantidad de EQUIPO 1")).toHaveFocus());

    const material = screen.getByRole("region", { name: "MATERIAL" });
    await user.click(within(material).getByRole("button", { name: "Eliminar insumo 1" }));
    expect(within(material).queryByLabelText("Cantidad de MATERIAL 1")).not.toBeInTheDocument();
    expect(material).toHaveTextContent("Sin insumos");
  });

  it("envía el body editable exacto, conserva el orden y omite rendimientos no aplicables", async () => {
    server.use(
      http.get(`${API}/proyectos/:id/parametros`, () =>
        HttpResponse.json({ ...parametrosFixture, modoCodigoRubro: "MANUAL" }),
      ),
      http.get(`${API}/proyectos/:id/ci`, () =>
        HttpResponse.json({
          proyectoId: PROYECTO,
          porcentajeIndirecto: 0.15,
          ciIndividualHabilitado: true,
          cantidadOverrides: 0,
        }),
      ),
    );
    let body: unknown;
    server.use(
      http.post(`${API}/presupuestos/:id/apus/completo`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(
          { apu: apuDetalleFixture, presupuesto: presupuestoFixture },
          { status: 201 },
        );
      }),
    );
    const onCreado = vi.fn();
    const { user } = renderFormulario({ capituloId: CAPITULO, onCreado });

    await user.type(await screen.findByLabelText("Código"), "MAN-001");
    await user.type(screen.getByLabelText("Descripción"), "Hormigón manual");
    await user.type(screen.getByLabelText("Unidad"), "m3");
    await user.type(screen.getByLabelText("Porcentaje indirecto (%)"), "15");
    await agregar(user, "EQUIPO");
    await agregar(user, "MANO_OBRA");
    await agregar(user, "MATERIAL");
    const material = screen.getByRole("region", { name: "MATERIAL" });
    await user.click(within(material).getByRole("button", { name: "Agregar insumo" }));
    await user.click(screen.getByRole("button", { name: "Seleccionar MATERIAL alternativo" }));
    await agregar(user, "TRANSPORTE");
    await user.type(screen.getByLabelText("Rendimiento de EQUIPO 1"), "2");
    await user.type(screen.getByLabelText("Rendimiento de MANO_OBRA 1"), "4.5");
    await user.click(within(material).getByRole("button", { name: "Subir insumo 2" }));
    await user.click(screen.getByRole("button", { name: "Crear APU" }));

    await waitFor(() => expect(onCreado).toHaveBeenCalledOnce());
    expect(body).toEqual({
      codigo: "MAN-001",
      descripcion: "Hormigón manual",
      unidad: "m3",
      porcentajeIndirecto: 0.15,
      capituloId: CAPITULO,
      detalles: [
        {
          seccionTipo: "EQUIPO",
          insumoId: IDS.EQUIPO,
          cantidad: "1.000000",
          rendimiento: "2.000000",
        },
        {
          seccionTipo: "MANO_OBRA",
          insumoId: IDS.MANO_OBRA,
          cantidad: "1.000000",
          rendimiento: "4.500000",
        },
        { seccionTipo: "MATERIAL", insumoId: MATERIAL_ALTERNATIVO, cantidad: "1.000000" },
        { seccionTipo: "MATERIAL", insumoId: IDS.MATERIAL, cantidad: "1.000000" },
        { seccionTipo: "TRANSPORTE", insumoId: IDS.TRANSPORTE, cantidad: "1.000000" },
      ],
    });
    expect(onCreado).toHaveBeenCalledWith({
      apu: apuDetalleFixture,
      presupuesto: presupuestoFixture,
    });
    expect(screen.getByLabelText("Descripción")).toHaveValue("");
    expect(screen.getByRole("region", { name: "MATERIAL" })).toHaveTextContent("Sin insumos");
  });

  // H-5.3: la decisión tomada en el selector tiene que llegar al backend.
  it("envía qué precio usar cuando el usuario lo eligió", async () => {
    let body: { detalles: unknown[] } | undefined;
    server.use(
      http.post(`${API}/presupuestos/:id/apus/completo`, async ({ request }) => {
        body = (await request.json()) as { detalles: unknown[] };
        return HttpResponse.json(
          { apu: apuDetalleFixture, presupuesto: presupuestoFixture },
          { status: 201 },
        );
      }),
    );
    const { user } = renderFormulario();
    await waitFor(() => expect(screen.getByRole("button", { name: "Crear APU" })).toBeEnabled());
    await user.type(screen.getByLabelText("Descripción"), "APU");
    await user.type(screen.getByLabelText("Unidad"), "u");
    const region = screen.getByRole("region", { name: "MATERIAL" });
    await user.click(within(region).getByRole("button", { name: "Agregar insumo" }));
    await user.click(screen.getByRole("button", { name: "Usar el precio elegido" }));
    await user.click(screen.getByRole("button", { name: "Crear APU" }));

    await waitFor(() =>
      expect(body?.detalles).toEqual([
        {
          seccionTipo: "MATERIAL",
          insumoId: IDS.MATERIAL,
          cantidad: "1.000000",
          usarPrecio: "ELEGIDO",
        },
      ]),
    );
  });

  it("omite el código automático, bloquea doble submit y conserva borradores ante error", async () => {
    let posts = 0;
    let body: Record<string, unknown> | undefined;
    server.use(
      http.post(`${API}/presupuestos/:id/apus/completo`, async ({ request }) => {
        posts += 1;
        body = (await request.json()) as Record<string, unknown>;
        await new Promise((resolve) => setTimeout(resolve, 30));
        return HttpResponse.json(
          { codigo: "validacion", mensaje: "No se pudo crear" },
          { status: 400 },
        );
      }),
    );
    const { user } = renderFormulario();
    await user.type(screen.getByLabelText("Descripción"), "Borrador importante");
    await user.type(screen.getByLabelText("Unidad"), "u");
    await agregar(user, "MATERIAL");
    const crear = screen.getByRole("button", { name: "Crear APU" });

    await Promise.all([user.click(crear), user.click(crear)]);

    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("No se pudo crear"));
    expect(posts).toBe(1);
    expect(body).not.toHaveProperty("codigo");
    expect(screen.getByLabelText("Descripción")).toHaveValue("Borrador importante");
    expect(screen.getByLabelText("Cantidad de MATERIAL 1")).toHaveValue("1.000000");
  });
});
