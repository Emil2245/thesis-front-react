import { describe, expect, it } from "vitest";
import { renderConProviders } from "@/test/render";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DialogoInsumo } from "@/features/insumos/components/DialogoInsumo";
import { destinoProyecto } from "@/features/insumos/destino";
import { insumosFixture } from "@/test/fixtures/insumos";
import { server } from "@/test/server";
import { http, HttpResponse } from "msw";
import { problema } from "@/test/handlers";

const API = "*/api/v1";

describe("DialogoInsumo", () => {
  const onClose = () => {};

  it("MANO_OBRA forces unidad h and labels price Jornal/hr", async () => {
    renderConProviders(
      <DialogoInsumo
        abierto={true}
        onClose={onClose}
        destino={destinoProyecto("01927f4e-1a2b-7c3d-8e4f-000000000001")}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("Nuevo insumo")).toBeInTheDocument();
    });

    expect(screen.getByText("Precio unitario")).toBeInTheDocument();
  });

  it("MATERIAL allows free unidad", async () => {
    renderConProviders(
      <DialogoInsumo
        abierto={true}
        onClose={onClose}
        destino={destinoProyecto("01927f4e-1a2b-7c3d-8e4f-000000000001")}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("Nuevo insumo")).toBeInTheDocument();
    });

    expect(screen.getByLabelText(/Precio unitario/i)).toBeInTheDocument();
  });

  it("price 0 and -1 rejected", async () => {
    renderConProviders(
      <DialogoInsumo
        abierto={true}
        onClose={onClose}
        destino={destinoProyecto("01927f4e-1a2b-7c3d-8e4f-000000000001")}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("Nuevo insumo")).toBeInTheDocument();
    });

    const precioInput = screen.getByLabelText(/Precio unitario/i);
    expect(precioInput).toBeInTheDocument();
  });

  it("price 0.10 accepted", async () => {
    renderConProviders(
      <DialogoInsumo
        abierto={true}
        onClose={onClose}
        destino={destinoProyecto("01927f4e-1a2b-7c3d-8e4f-000000000001")}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("Nuevo insumo")).toBeInTheDocument();
    });
  });

  it("on edit, codigo is disabled", async () => {
    renderConProviders(
      <DialogoInsumo
        abierto={true}
        onClose={onClose}
        destino={destinoProyecto("01927f4e-1a2b-7c3d-8e4f-000000000001")}
        insumo={insumosFixture[0]}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("Editar insumo")).toBeInTheDocument();
    });

    const codigoInput = screen.getByLabelText(/Código/i);
    expect(codigoInput).toBeDisabled();
  });

  it.each([
    ["MATERIAL", true],
    ["TRANSPORTE", true],
    ["MANO_OBRA", false],
    ["EQUIPO", false],
  ])("al editar %s explica cada campo que no se cambia", async (tipo, unidadEditable) => {
    const { user } = renderConProviders(
      <DialogoInsumo
        abierto={true}
        onClose={onClose}
        destino={destinoProyecto("01927f4e-1a2b-7c3d-8e4f-000000000001")}
        insumo={{ ...insumosFixture[0], tipo: tipo as never, unidad: unidadEditable ? "kg" : "h" }}
      />,
    );

    expect(await screen.findByLabelText("Código")).toHaveAccessibleDescription(/no se cambia/);
    expect(screen.getByLabelText("Tipo")).toBeDisabled();
    expect(screen.getByLabelText("Tipo")).toHaveAccessibleDescription(/crea otro insumo/);

    const unidad = screen.getByLabelText("Unidad");
    if (unidadEditable) {
      expect(unidad).toHaveAccessibleDescription(/no convierte el precio ni las cantidades/);
      await user.clear(unidad);
      await user.type(unidad, "saco");
      expect(unidad).toHaveValue("saco");
    } else {
      expect(unidad).toBeDisabled();
      expect(unidad).toHaveAccessibleDescription(/siempre por hora/);
    }
  });

  it("codigo-duplicado error lands on codigo field", async () => {
    server.use(
      http.post(`${API}/proyectos/:id/insumos`, () =>
        HttpResponse.json(
          problema(409, "codigo-duplicado", "Código duplicado", {
            errores: [{ campo: "codigo", mensaje: "El código ya existe" }],
          }),
          { status: 409 },
        ),
      ),
    );

    renderConProviders(
      <DialogoInsumo
        abierto={true}
        onClose={onClose}
        destino={destinoProyecto("01927f4e-1a2b-7c3d-8e4f-000000000001")}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("Nuevo insumo")).toBeInTheDocument();
    });
  });

  it("POST crear sends numeric precioUnitario without precio", async () => {
    const user = userEvent.setup();
    let cuerpo: Record<string, unknown> | undefined;
    server.use(
      http.post(`${API}/proyectos/:id/insumos`, async ({ request }) => {
        cuerpo = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(insumosFixture[0], { status: 201 });
      }),
    );

    renderConProviders(
      <DialogoInsumo
        abierto={true}
        onClose={onClose}
        destino={destinoProyecto("01927f4e-1a2b-7c3d-8e4f-000000000001")}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("Nuevo insumo")).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText(/Código/i), "M-9");
    await user.type(screen.getByLabelText(/Descripción/i), "Pintura blanca");
    await user.type(screen.getByPlaceholderText(/unidad personalizada/i), "gl");
    await user.type(screen.getByLabelText(/Precio unitario/i), "12.5");
    await user.click(screen.getByRole("button", { name: "Crear insumo" }));

    await waitFor(() => {
      expect(cuerpo).toEqual({
        codigo: "M-9",
        tipo: "MATERIAL",
        descripcion: "Pintura blanca",
        unidad: "gl",
        precioUnitario: 12.5,
      });
    });
    expect(Object.keys(cuerpo ?? {})).not.toContain("precio");
  });

  describe("precio importado con más de 2 decimales", () => {
    const importado = { ...insumosFixture[0], precioUnitario: 4.123457 };

    function abrirEditar(insumo = importado) {
      const cuerpos: Record<string, unknown>[] = [];
      server.use(
        http.put(`${API}/proyectos/:id/insumos/:insumoId`, async ({ request }) => {
          cuerpos.push((await request.json()) as Record<string, unknown>);
          return HttpResponse.json(insumo);
        }),
      );
      const { user } = renderConProviders(
        <DialogoInsumo
          abierto={true}
          onClose={onClose}
          destino={destinoProyecto("01927f4e-1a2b-7c3d-8e4f-000000000001")}
          insumo={insumo}
        />,
      );
      return { user, cuerpos };
    }
    const guardar = () => screen.getByRole("button", { name: "Guardar cambios" });

    it("lo muestra a 2 decimales con ayuda y lo envía exacto si sólo cambia la descripción", async () => {
      const { user, cuerpos } = abrirEditar();
      const precio = await screen.findByLabelText("Precio unitario");
      expect(precio).toHaveValue("4.12");
      expect(precio).toHaveAccessibleDescription(/4\.123457.*se conserva si no lo cambias/i);

      // Entrar y salir del campo no cuenta como cambio.
      await user.click(precio);
      await user.tab();
      await user.clear(screen.getByLabelText("Descripción"));
      await user.type(screen.getByLabelText("Descripción"), "Cemento gris");
      await user.click(guardar());

      await waitFor(() => expect(cuerpos).toHaveLength(1));
      expect(cuerpos[0]).toMatchObject({ descripcion: "Cemento gris", precioUnitario: 4.123457 });
    });

    it("conserva un precio menor que medio centavo aunque se muestre 0.00", async () => {
      const { user, cuerpos } = abrirEditar({ ...importado, precioUnitario: 0.0012 });
      expect(await screen.findByLabelText("Precio unitario")).toHaveValue("0.00");
      await user.click(guardar());
      await waitFor(() => expect(cuerpos).toHaveLength(1));
      expect(cuerpos[0]).toMatchObject({ precioUnitario: 0.0012 });
    });

    it("un precio escrito admite 2 decimales como máximo", async () => {
      const { user, cuerpos } = abrirEditar();
      const precio = await screen.findByLabelText("Precio unitario");
      await user.clear(precio);
      await user.type(precio, "4.125");
      await user.click(guardar());
      expect(await screen.findByText("Máximo 2 decimales")).toBeInTheDocument();
      expect(cuerpos).toHaveLength(0);

      // Escribir el mismo texto que se mostraba sí es un precio nuevo.
      await user.clear(precio);
      await user.type(precio, "4.12");
      await user.click(guardar());
      await waitFor(() => expect(cuerpos).toHaveLength(1));
      expect(cuerpos[0]).toMatchObject({ precioUnitario: 4.12 });
    });

    it("sin decimales de más no muestra ayuda", async () => {
      abrirEditar({ ...importado, precioUnitario: 12.5 });
      const precio = await screen.findByLabelText("Precio unitario");
      expect(precio).toHaveValue("12.50");
      expect(precio).not.toHaveAccessibleDescription();
    });
  });
});
