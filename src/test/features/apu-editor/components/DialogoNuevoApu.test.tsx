import { describe, expect, it, vi } from "vitest";
import { renderConProviders } from "@/test/render";
import { screen, waitFor } from "@testing-library/react";
import { DialogoNuevoApu } from "@/features/apu-editor/components/DialogoNuevoApu";
import { server } from "@/test/server";
import { http, HttpResponse } from "msw";
import { parametrosFixture } from "@/test/fixtures/proyectos";
import { apuDetalleFixture } from "@/test/fixtures/apu";
import { toast } from "sonner";

const API = "*/api/v1";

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
    await user.click(screen.getByText(/Excavación típica/));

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
    expect(await screen.findByText("Sistema")).toBeInTheDocument();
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
});
