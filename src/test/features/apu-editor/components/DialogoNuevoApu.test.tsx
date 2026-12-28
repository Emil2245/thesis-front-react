import { describe, expect, it, vi } from "vitest";
import { renderConProviders } from "@/test/render";
import { screen, waitFor } from "@testing-library/react";
import { DialogoNuevoApu } from "@/features/apu-editor/components/DialogoNuevoApu";
import { server } from "@/test/server";
import { http, HttpResponse } from "msw";
import { parametrosFixture } from "@/test/fixtures/proyectos";
import { apuDetalleFixture } from "@/test/fixtures/apu";
import { avisoMartillo, bibliotecaFixture, muebleTulcan } from "@/test/fixtures/biblioteca";
import { espiar, ultima } from "@/test/espia";
import { toast } from "sonner";

const API = "*/api/v1";

const servirBusqueda = (items: typeof bibliotecaFixture) =>
  http.get(`${API}/plantillas-apu/busqueda`, () =>
    HttpResponse.json({ items, total: items.length, page: 0, size: 20, totalPaginas: 1 }),
  );

describe("DialogoNuevoApu", () => {
  const onClose = vi.fn();
  const onCreate = vi.fn();

  it("renders dialog title", async () => {
    renderConProviders(
      <DialogoNuevoApu
        abierto
        onClose={onClose}
        presupuestoId="0198c1a0-0000-7000-8000-000000000011"
        proyectoId={"01927f4e-1a2b-7c3d-8e4f-000000000001"}
        onCreate={onCreate}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText(/Nuevo APU/)).toBeInTheDocument();
    });
  });

  it("renders tabs for creation modes", async () => {
    renderConProviders(
      <DialogoNuevoApu
        abierto
        onClose={onClose}
        presupuestoId="0198c1a0-0000-7000-8000-000000000011"
        proyectoId={"01927f4e-1a2b-7c3d-8e4f-000000000001"}
        onCreate={onCreate}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText(/Desde cero/)).toBeInTheDocument();
      expect(screen.getByText(/Desde plantilla/)).toBeInTheDocument();
    });
  });

  it("renders input fields for creación", async () => {
    renderConProviders(
      <DialogoNuevoApu
        abierto
        onClose={onClose}
        presupuestoId="0198c1a0-0000-7000-8000-000000000011"
        proyectoId={"01927f4e-1a2b-7c3d-8e4f-000000000001"}
        onCreate={onCreate}
      />,
    );
    await waitFor(() => {
      expect(screen.getByLabelText(/Código/)).toBeInTheDocument();
      expect(screen.getByLabelText(/Descripción/)).toBeInTheDocument();
      expect(screen.getByLabelText(/Unidad/)).toBeInTheDocument();
    });
  });

  it("has a Cancel and Crear button", async () => {
    renderConProviders(
      <DialogoNuevoApu
        abierto
        onClose={onClose}
        presupuestoId="0198c1a0-0000-7000-8000-000000000011"
        proyectoId={"01927f4e-1a2b-7c3d-8e4f-000000000001"}
        onCreate={onCreate}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText(/Cancelar/)).toBeInTheDocument();
      expect(screen.getByText(/Crear APU/)).toBeInTheDocument();
    });
  });

  it("template path shows 'valores referenciales' notice when template selected", async () => {
    server.use(
      http.get(`${API}/proyectos/:id/parametros`, () =>
        HttpResponse.json({
          modoCodigoRubro: "MANUAL",
          porcentajeHerramientaMenor: "0.050000",
          iva: "0.120000",
          moneda: "USD",
          mostrarSeccionesVacias: true,
          sufijosSeccionActivos: false,
          mostrarSubtotalesSeccion: true,
          mostrarSubtotalesPie: true,
          mostrarNombreProyectoHeader: false,
          enumerarApus: false,
        }),
      ),
    );

    const { user } = renderConProviders(
      <DialogoNuevoApu
        abierto
        onClose={onClose}
        presupuestoId="0198c1a0-0000-7000-8000-000000000011"
        proyectoId={"01927f4e-1a2b-7c3d-8e4f-000000000001"}
        onCreate={onCreate}
      />,
    );

    await user.click(screen.getByText(/Desde plantilla/));
    await user.click(await screen.findByText(/Excavación típica/));

    await waitFor(() => {
      expect(screen.getByText((c) => c.includes("referenciales"))).toBeInTheDocument();
    });
  });

  it("renders template list without crashing", async () => {
    const { user } = renderConProviders(
      <DialogoNuevoApu
        abierto
        onClose={onClose}
        presupuestoId="0198c1a0-0000-7000-8000-000000000011"
        proyectoId={"01927f4e-1a2b-7c3d-8e4f-000000000001"}
        onCreate={onCreate}
      />,
    );

    await user.click(screen.getByText(/Desde plantilla/));
    expect(await screen.findByText(/Excavación típica/)).toBeInTheDocument();
  });

  it("fills descripcion and unidad from detalle when template selected", async () => {
    const { user } = renderConProviders(
      <DialogoNuevoApu
        abierto
        onClose={onClose}
        presupuestoId="0198c1a0-0000-7000-8000-000000000011"
        proyectoId={"01927f4e-1a2b-7c3d-8e4f-000000000001"}
        onCreate={onCreate}
      />,
    );

    await user.click(screen.getByText(/Desde plantilla/));
    await user.click(await screen.findByText(/Excavación típica/));

    expect(await screen.findByDisplayValue("Plantilla base para excavaciones")).toBeInTheDocument();
    expect(await screen.findByDisplayValue("m3")).toBeInTheDocument();
  });

  it("shows template tipo instead of a price", async () => {
    const { user } = renderConProviders(
      <DialogoNuevoApu
        abierto
        onClose={onClose}
        presupuestoId="0198c1a0-0000-7000-8000-000000000011"
        proyectoId={"01927f4e-1a2b-7c3d-8e4f-000000000001"}
        onCreate={onCreate}
      />,
    );

    await user.click(screen.getByText(/Desde plantilla/));
    // En la fila, no en el filtro «Sistema» de al lado.
    expect(await screen.findByRole("button", { name: "Usar Excavación típica" })).toHaveTextContent(
      "Sistema",
    );
    expect(screen.queryByText(/\$/)).not.toBeInTheDocument();
  });

  it("MANUAL mode shows editable codigo field", async () => {
    server.use(
      http.get(`${API}/proyectos/:id/parametros`, () =>
        HttpResponse.json({
          modoCodigoRubro: "MANUAL",
          porcentajeHerramientaMenor: "0.050000",
          iva: "0.120000",
          moneda: "USD",
          mostrarSeccionesVacias: true,
          sufijosSeccionActivos: false,
          mostrarSubtotalesSeccion: true,
          mostrarSubtotalesPie: true,
          mostrarNombreProyectoHeader: false,
          enumerarApus: false,
        }),
      ),
    );

    renderConProviders(
      <DialogoNuevoApu
        abierto
        onClose={onClose}
        presupuestoId="0198c1a0-0000-7000-8000-000000000011"
        proyectoId={"01927f4e-1a2b-7c3d-8e4f-000000000001"}
        onCreate={onCreate}
      />,
    );
    await waitFor(() => {
      const codigoInput = screen.getByLabelText(/Código/) as HTMLInputElement;
      expect(codigoInput).not.toBeDisabled();
    });
  });

  it("AUTOGENERADO mode shows disabled codigo field", async () => {
    server.use(
      http.get(`${API}/proyectos/:id/parametros`, () =>
        // Sólo se cambia lo que este caso prueba. Escrito a mano mandaba
        // `porcentajeHerramientaMenor` e `iva` como **string** y sin
        // `proyectoId` ni `mensajeFooter`, y `parametrosProyectoSchema`
        // (`.strict()`, números) lo rechazaba: `useParametros` no devolvía
        // datos, `modoAuto` quedaba en `false` y el campo nunca se
        // deshabilitaba. El test decía «AUTOGENERADO» y probaba el camino de
        // error.
        HttpResponse.json({ ...parametrosFixture, modoCodigoRubro: "AUTOGENERADO" }),
      ),
    );

    renderConProviders(
      <DialogoNuevoApu
        abierto
        onClose={onClose}
        presupuestoId="0198c1a0-0000-7000-8000-000000000011"
        proyectoId={"01927f4e-1a2b-7c3d-8e4f-000000000001"}
        onCreate={onCreate}
      />,
    );
    await waitFor(() => {
      const codigoInput = screen.getByLabelText(/Código/) as HTMLInputElement;
      expect(codigoInput).toBeDisabled();
    });
  });

  it("el aviso de la plantilla dice de qué código habla cada mensaje", async () => {
    const aviso = vi.spyOn(toast, "warning").mockClear();
    server.use(
      http.post(`${API}/presupuestos/:id/apus`, () =>
        HttpResponse.json(
          {
            ...apuDetalleFixture,
            advertencias: [
              {
                insumoCodigo: "REV-C",
                motivo: "insumo-con-codigo-derivado",
                mensaje: "Se usó «Martillo» (h), a 5.10, con el código REV-C (2)",
              },
            ],
          },
          { status: 201 },
        ),
      ),
    );
    const { user } = renderConProviders(
      <DialogoNuevoApu
        abierto
        onClose={onClose}
        presupuestoId="0198c1a0-0000-7000-8000-000000000011"
        proyectoId={"01927f4e-1a2b-7c3d-8e4f-000000000001"}
        onCreate={onCreate}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Crear APU" }));

    await waitFor(() =>
      expect(aviso).toHaveBeenCalledWith(
        "Plantilla aplicada con 1 advertencia(s)",
        expect.objectContaining({
          description: "REV-C: Se usó «Martillo» (h), a 5.10, con el código REV-C (2)",
        }),
      ),
    );
  });

  const renderDialogo = () =>
    renderConProviders(
      <DialogoNuevoApu
        abierto
        onClose={onClose}
        presupuestoId="0198c1a0-0000-7000-8000-000000000011"
        proyectoId={"01927f4e-1a2b-7c3d-8e4f-000000000001"}
        onCreate={onCreate}
      />,
    );

  it("busca las plantillas por páginas, y solo al abrir su pestaña", async () => {
    server.use(servirBusqueda(bibliotecaFixture));
    const peticiones = espiar();
    const { user } = renderDialogo();

    await screen.findByLabelText("Código");
    expect(peticiones.filter((p) => p.ruta.includes("/plantillas-apu"))).toEqual([]);

    await user.click(screen.getByRole("tab", { name: "Desde plantilla" }));
    // Las dos se llaman igual: solo la obra las distingue.
    expect(
      await screen.findByRole("button", {
        name: "Usar Desalojo de escombros (Centro Médico Tulcán)",
      }),
    ).toHaveTextContent("Centro Médico Tulcán");
    expect(
      screen.getByRole("button", {
        name: "Usar Desalojo de escombros (Estancia académica UPEC)",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: /Seleccionar/ })).not.toBeInTheDocument();

    const pedidas = peticiones.filter((p) => p.ruta.includes("/plantillas-apu"));
    expect(pedidas.map((p) => p.ruta)).toEqual(["/api/v1/plantillas-apu/busqueda"]);
    expect(pedidas[0]?.url.searchParams.get("size")).toBe("20");
  });

  it("sin descripción usa el nombre, también si pasa de 200 caracteres, y un 200 con avisos crea el APU", async () => {
    const aviso = vi.spyOn(toast, "warning").mockClear();
    const error = vi.spyOn(toast, "error").mockClear();
    onCreate.mockClear();
    server.use(
      servirBusqueda(bibliotecaFixture),
      http.post(`${API}/presupuestos/:id/apus`, () =>
        HttpResponse.json({ ...apuDetalleFixture, advertencias: [avisoMartillo] }, { status: 200 }),
      ),
    );
    const peticiones = espiar();
    const { user } = renderDialogo();

    await user.click(screen.getByRole("tab", { name: "Desde plantilla" }));
    await user.click(await screen.findByRole("button", { name: /^Usar Mueble en tablero/ }));
    expect(screen.getByLabelText("Descripción")).toHaveValue(muebleTulcan.nombre);
    expect(screen.getByLabelText("Unidad")).toHaveValue("m");
    await user.click(screen.getByRole("button", { name: "Crear APU" }));

    await waitFor(() => expect(onCreate).toHaveBeenCalledWith(apuDetalleFixture.id));
    expect(ultima(peticiones, "POST", /\/apus$/)?.cuerpo).toEqual({
      codigo: "",
      descripcion: muebleTulcan.nombre,
      unidad: "m",
      plantillaId: muebleTulcan.id,
    });
    expect(error).not.toHaveBeenCalled();
    expect(aviso).toHaveBeenCalledWith(
      "1 insumo ya estaba en tu proyecto a otro precio",
      expect.objectContaining({ description: expect.stringContaining("$6.125 en tu proyecto") }),
    );
  });

  it("al volver a «Desde cero» no usa la plantilla elegida ni sus datos", async () => {
    onCreate.mockClear();
    server.use(servirBusqueda(bibliotecaFixture));
    const peticiones = espiar();
    const { user } = renderDialogo();

    await user.type(await screen.findByLabelText("Descripción"), "Muro de piedra");
    await user.click(screen.getByRole("tab", { name: "Desde plantilla" }));
    await user.click(await screen.findByRole("button", { name: /^Usar Mueble en tablero/ }));
    await user.click(screen.getByRole("tab", { name: "Desde cero" }));

    expect(screen.getByLabelText("Descripción")).toHaveValue("Muro de piedra");
    expect(screen.getByLabelText("Unidad")).toHaveValue("");
    // Si cambia de idea, la plantilla sigue elegida.
    await user.click(screen.getByRole("tab", { name: "Desde plantilla" }));
    expect(screen.getByLabelText("Descripción")).toHaveValue(muebleTulcan.nombre);
    await user.click(screen.getByRole("tab", { name: "Desde cero" }));
    await user.type(screen.getByLabelText("Unidad"), "m3");
    await user.click(screen.getByRole("button", { name: "Crear APU" }));

    await waitFor(() => expect(onCreate).toHaveBeenCalled());
    expect(ultima(peticiones, "POST", /\/apus$/)?.cuerpo).toEqual({
      codigo: "",
      descripcion: "Muro de piedra",
      unidad: "m3",
    });
  });

  it("si no encuentra nada, dice cómo buscar mejor", async () => {
    server.use(servirBusqueda([]));
    const { user } = renderDialogo();

    await user.click(screen.getByRole("tab", { name: "Desde plantilla" }));
    // El espacio del final no cuenta: antes dejaba la lista en «Actualizando resultados…».
    await user.type(screen.getByRole("searchbox", { name: "Buscar plantillas" }), "excav ");

    expect(
      await screen.findByText(
        "No hay plantillas con «excav». Escribe palabras completas o prueba con menos.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Actualizando resultados…")).not.toBeInTheDocument();
  });
});
