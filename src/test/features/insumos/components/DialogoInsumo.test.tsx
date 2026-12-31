import { describe, expect, it } from "vitest";
import { renderConProviders } from "@/test/render";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DialogoInsumo } from "@/features/insumos/components/DialogoInsumo";
import {
  destinoBaseCentral,
  destinoBasePersonal,
  destinoProyecto,
} from "@/features/insumos/destino";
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

  // Plan 066 del backend: el código se cambia siempre; el tipo, solo si nada usa el insumo.
  describe("al editar", () => {
    const PROYECTO = "01927f4e-1a2b-7c3d-8e4f-000000000001";
    const material = insumosFixture[0];
    const uso = { apuId: "a", codigo: "A-1", descripcion: "APU", bloque: "O", override: false };

    function abrir({
      insumo = material,
      usos = [] as unknown[],
      destino = destinoProyecto(PROYECTO),
    } = {}) {
      const cuerpos: Record<string, unknown>[] = [];
      server.use(
        http.get(`${API}/proyectos/:id/insumos/:iid/usos`, () => HttpResponse.json(usos)),
        http.put(`*${destino.ruta}/:iid`, async ({ request }) => {
          cuerpos.push((await request.json()) as Record<string, unknown>);
          return HttpResponse.json(insumo);
        }),
      );
      const { user, client } = renderConProviders(
        <DialogoInsumo abierto={true} onClose={onClose} destino={destino} insumo={insumo} />,
      );
      const elegirTipo = async (nombre: string) => {
        await waitFor(() =>
          expect(screen.getByLabelText("Tipo")).not.toHaveAttribute("aria-disabled", "true"),
        );
        await user.click(screen.getByLabelText("Tipo"));
        await user.click(await screen.findByRole("option", { name: nombre }));
      };
      const guardar = () => user.click(screen.getByRole("button", { name: "Guardar cambios" }));
      return { user, client, cuerpos, elegirTipo, guardar };
    }

    it("el código se cambia, con un aviso solo mientras es otro", async () => {
      const { user, cuerpos, guardar } = abrir({ usos: [uso] });
      const codigo = await screen.findByLabelText("Código");
      expect(codigo).not.toHaveAccessibleDescription();

      await user.type(codigo, "-B");
      expect(codigo).toHaveAccessibleDescription(
        "Si después importas un CSV con el código anterior (M-001), se creará otro insumo.",
      );
      await user.type(codigo, "{Backspace}{Backspace}");
      expect(codigo).not.toHaveAccessibleDescription();

      await user.type(codigo, "-B");
      await guardar();
      await waitFor(() => expect(cuerpos).toHaveLength(1));
      expect(cuerpos[0]).toEqual({
        codigo: "M-001-B",
        descripcion: material.descripcion,
        unidad: "kg",
        precioUnitario: 12.5,
      });
    });

    it("en uso, el tipo queda fijo y se dice qué hacer", async () => {
      const { user } = abrir({ usos: [uso] });
      expect(await screen.findByText(/Crea otro insumo con el tipo correcto/)).toBeInTheDocument();
      const tipo = screen.getByLabelText("Tipo");
      expect(tipo).toHaveAttribute("aria-disabled", "true");
      expect(tipo).toHaveAccessibleDescription(/mientras un APU lo use/);
      // Se puede llegar a él para leer el motivo, pero ni el ratón ni el teclado lo cambian.
      await user.click(tipo);
      expect(screen.queryByRole("option")).not.toBeInTheDocument();
      tipo.focus();
      await user.keyboard("e{Enter}");
      expect(screen.queryByRole("option")).not.toBeInTheDocument();
      expect(tipo).toHaveTextContent("Material");
    });

    it("sin uso, al pasar a mano de obra la unidad queda en h", async () => {
      const { cuerpos, elegirTipo, guardar } = abrir();
      await elegirTipo("Mano de obra");
      expect(screen.getByLabelText("Unidad")).toBeDisabled();
      expect(screen.getByLabelText("Unidad")).toHaveAccessibleDescription(/siempre por hora/);
      await guardar();
      await waitFor(() => expect(cuerpos).toHaveLength(1));
      expect(cuerpos[0]).toMatchObject({ tipo: "MANO_OBRA", unidad: "h" });
      expect(cuerpos[0]).not.toHaveProperty("codigo");
    });

    it("de mano de obra a material hay que elegir la unidad", async () => {
      const { user, cuerpos, elegirTipo, guardar } = abrir({
        insumo: { ...material, tipo: "MANO_OBRA", unidad: "h" },
      });
      await elegirTipo("Material");
      expect(screen.getByLabelText("Unidad")).toHaveValue("");
      await guardar();
      expect(await screen.findByText("La unidad es obligatoria")).toBeInTheDocument();
      expect(cuerpos).toHaveLength(0);

      // El error se va al corregirlo, no al guardar otra vez.
      await elegirTipo("Equipo");
      expect(screen.queryByText("La unidad es obligatoria")).not.toBeInTheDocument();
      await elegirTipo("Material");
      await guardar();
      expect(await screen.findByText("La unidad es obligatoria")).toBeInTheDocument();
      await user.type(screen.getByLabelText("Unidad"), "saco");
      expect(screen.queryByText("La unidad es obligatoria")).not.toBeInTheDocument();
      await guardar();
      await waitFor(() => expect(cuerpos).toHaveLength(1));
      expect(cuerpos[0]).toMatchObject({ tipo: "MATERIAL", unidad: "saco" });
    });

    it("volver al tipo que tenía recupera su unidad y no lo envía", async () => {
      const { cuerpos, elegirTipo, guardar } = abrir();
      await elegirTipo("Equipo");
      await elegirTipo("Material");
      expect(screen.getByLabelText("Unidad")).toHaveValue("kg");
      await guardar();
      await waitFor(() => expect(cuerpos).toHaveLength(1));
      expect(cuerpos[0]).not.toHaveProperty("tipo");
    });

    // Aquí no hay `/usos`: lo comprueba el servidor al guardar.
    it.each([
      ["central", destinoBaseCentral("01927f4e-1a2b-7c3d-8e4f-0000000000b1")],
      ["personal", destinoBasePersonal("01927f4e-1a2b-7c3d-8e4f-0000000000b2")],
    ])("en una base %s, el motivo del rechazo queda junto al tipo", async (_nombre, destino) => {
      const { elegirTipo, guardar } = abrir({ destino });
      const mensaje =
        "No se puede cambiar el tipo: el insumo se usa en 3 plantillas de APU. Crea otro insumo con el tipo correcto";
      server.use(http.put(`*${destino.ruta}/:iid`, () => problema(409, "insumo-en-uso", mensaje)));
      await elegirTipo("Transporte");
      await guardar();
      expect(await screen.findByRole("alert")).toHaveTextContent(mensaje);
      const tipo = screen.getByLabelText("Tipo");
      expect(tipo).toHaveFocus();
      expect(tipo).toBeInvalid();
      expect(tipo).toHaveAccessibleDescription(mensaje);
      await elegirTipo("Material");
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(tipo).toBeValid();
      expect(tipo).not.toHaveAccessibleDescription();
    });

    // Alguien lo agregó a un APU con el diálogo abierto.
    it("si al guardar resulta que está en uso, el tipo y la unidad vuelven a ser los suyos", async () => {
      const { cuerpos, elegirTipo, guardar } = abrir();
      const mensaje = "No se puede cambiar el tipo: el insumo se usa en 1 APU";
      await elegirTipo("Equipo");
      server.use(
        http.get(`${API}/proyectos/:id/insumos/:iid/usos`, () => HttpResponse.json([uso])),
        http.put(
          `${API}/proyectos/:id/insumos/:iid`,
          () => problema(409, "insumo-en-uso", mensaje),
          {
            once: true,
          },
        ),
      );
      await guardar();

      const tipo = screen.getByLabelText("Tipo");
      await waitFor(() => expect(tipo).toHaveAttribute("aria-disabled", "true"));
      expect(tipo).toHaveTextContent("Material");
      expect(screen.getByLabelText("Unidad")).toHaveValue("kg");
      expect(tipo).toHaveFocus();
      expect(tipo).toHaveAccessibleDescription(mensaje);

      await guardar();
      await waitFor(() => expect(cuerpos).toHaveLength(1));
      expect(cuerpos[0]).toMatchObject({ unidad: "kg" });
      expect(cuerpos[0]).not.toHaveProperty("tipo");
    });

    it("si se sabe que está en uso con otro tipo ya elegido, también", async () => {
      const { client, elegirTipo } = abrir();
      await elegirTipo("Mano de obra");
      server.use(
        http.get(`${API}/proyectos/:id/insumos/:iid/usos`, () => HttpResponse.json([uso])),
      );
      await client.invalidateQueries();
      const tipo = screen.getByLabelText("Tipo");
      await waitFor(() => expect(tipo).toHaveTextContent("Material"));
      expect(screen.getByLabelText("Unidad")).toHaveValue("kg");
      expect(tipo).toHaveAccessibleDescription(/mientras un APU lo use/);
    });

    it.each([
      ["   ", "El código es obligatorio"],
      ["x".repeat(51), "Máximo 50 caracteres"],
    ])("el código «%s» se rechaza junto al campo, sin guardar", async (malo, mensaje) => {
      const { user, cuerpos, guardar } = abrir();
      const codigo = await screen.findByLabelText("Código");
      await user.clear(codigo);
      await user.type(codigo, malo);
      await guardar();

      expect(await screen.findByRole("alert")).toHaveTextContent(mensaje);
      expect(codigo).toHaveFocus();
      expect(codigo).toBeInvalid();
      expect(codigo).toHaveAccessibleDescription(new RegExp(mensaje));
      expect(cuerpos).toHaveLength(0);
    });

    it("los espacios alrededor del código no cuentan", async () => {
      const { user, cuerpos, guardar } = abrir();
      const codigo = await screen.findByLabelText("Código");
      await user.type(codigo, "  ");
      expect(codigo).not.toHaveAccessibleDescription();
      await guardar();
      await waitFor(() => expect(cuerpos).toHaveLength(1));
      expect(cuerpos[0]).not.toHaveProperty("codigo");
    });
  });

  it.each([
    ["MATERIAL", true],
    ["TRANSPORTE", true],
    ["MANO_OBRA", false],
    ["EQUIPO", false],
  ])("al editar %s explica la unidad", async (tipo, unidadEditable) => {
    const { user } = renderConProviders(
      <DialogoInsumo
        abierto={true}
        onClose={onClose}
        destino={destinoProyecto("01927f4e-1a2b-7c3d-8e4f-000000000001")}
        insumo={{ ...insumosFixture[0], tipo: tipo as never, unidad: unidadEditable ? "kg" : "h" }}
      />,
    );

    const unidad = await screen.findByLabelText("Unidad");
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

  it.each([
    ["al crear", undefined],
    ["al editar", insumosFixture[0]],
  ])("%s, un código repetido se dice junto al campo", async (_nombre, insumo) => {
    // Lo que responde el backend: sin un código de error propio.
    const mensaje = "Código duplicado en esta base";
    const rechazo = () => problema(400, "validacion", mensaje);
    server.use(
      http.post(`${API}/proyectos/:id/insumos`, rechazo),
      http.put(`${API}/proyectos/:id/insumos/:iid`, rechazo),
    );
    const { user } = renderConProviders(
      <DialogoInsumo
        abierto={true}
        onClose={onClose}
        destino={destinoProyecto("01927f4e-1a2b-7c3d-8e4f-000000000001")}
        insumo={insumo}
      />,
    );
    const codigo = await screen.findByLabelText("Código");
    await user.type(codigo, "M-9");
    if (!insumo) {
      await user.type(screen.getByLabelText("Descripción"), "Pintura blanca");
      await user.type(screen.getByLabelText("Unidad"), "gl");
      await user.type(screen.getByLabelText("Precio unitario"), "12.5");
    }
    await user.click(screen.getByRole("button", { name: /Guardar cambios|Crear insumo/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent(mensaje);
    expect(codigo).toHaveFocus();
    expect(codigo).toBeInvalid();
    expect(codigo).toHaveAccessibleDescription(new RegExp(mensaje));
    await user.type(codigo, "0");
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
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
