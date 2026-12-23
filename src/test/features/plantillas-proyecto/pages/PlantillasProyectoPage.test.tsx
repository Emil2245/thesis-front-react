import { describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { toast } from "sonner";
import { server } from "@/test/server";
import { proyectoDetalleFixture } from "@/test/fixtures/proyectos";
import { renderConProviders } from "@/test/render";
import { screen, waitFor } from "@testing-library/react";
import { useLocation } from "react-router-dom";
import { PlantillasProyectoPage } from "@/features/plantillas-proyecto/pages/PlantillasProyectoPage";
import { espiar } from "@/test/espia";
import { problema, PROYECTO_DESDE_PLANTILLA } from "@/test/handlers";

/** Como en la lista: sin contenido. El detalle lo sirve el handler. */
const PLANTILLA_PERSONAL = {
  id: "018f8a60-0000-7000-8000-000000000001",
  nombre: "Plantilla proyecto",
  tipo: "PERSONAL",
  fechaCreacion: "2026-01-01T00:00:00Z",
};

/** Sonda de navegación: el destino de `navigate()` es la aserción, no un detalle. */
function RutaActual() {
  return <span data-testid="ruta">{useLocation().pathname}</span>;
}

describe("PlantillasProyectoPage", () => {
  it("lista plantillas de proyecto", async () => {
    renderConProviders(<PlantillasProyectoPage />);

    await waitFor(() => {
      expect(screen.getByText("Plantilla proyecto")).toBeInTheDocument();
    });
    expect(screen.getByText("Plantilla de prueba")).toBeInTheDocument();
  });

  // El id de plantilla es un UUID string: el diálogo se abría con el centinela
  // numérico `usarId > 0`, que con strings nunca es cierto. Que el diálogo
  // aparezca al pulsar es lo que fija el arreglo.
  it("abre el diálogo al pulsar sobre una plantilla con id UUID", async () => {
    const { user } = renderConProviders(<PlantillasProyectoPage />);

    await waitFor(() => {
      expect(screen.getByText("Plantilla proyecto")).toBeInTheDocument();
    });

    await user.click(screen.getByTitle("Crear proyecto desde esta plantilla"));
    expect(screen.getByText("Crear proyecto desde plantilla")).toBeInTheDocument();
  });

  // El backend devuelve `{proyecto, advertencias?}`, no el proyecto a secas.
  // Sin desenvolver, esto navegaba a /proyectos/undefined.
  it("crea un proyecto desde la plantilla y navega al proyecto creado", async () => {
    const { user } = renderConProviders(
      <>
        <PlantillasProyectoPage />
        <RutaActual />
      </>,
    );

    await waitFor(() => {
      expect(screen.getByText("Plantilla proyecto")).toBeInTheDocument();
    });

    await user.click(screen.getByTitle("Crear proyecto desde esta plantilla"));
    await user.type(screen.getByLabelText(/Nombre/), "Proyecto nuevo");
    await user.click(screen.getByText("Crear proyecto"));

    await waitFor(() => {
      expect(screen.getByTestId("ruta")).toHaveTextContent(
        `/proyectos/${PROYECTO_DESDE_PLANTILLA}`,
      );
    });
    expect(screen.queryByText("Crear proyecto desde plantilla")).not.toBeInTheDocument();
  });

  // H-8.7: sin este aviso nadie sabe que hay costos incompletos.
  it("avisa de los insumos que quedaron sin precio", async () => {
    const aviso = vi.spyOn(toast, "warning").mockClear();
    server.use(
      http.post("*/api/v1/proyectos/desde-plantilla/:id", () =>
        HttpResponse.json({
          proyecto: { ...proyectoDetalleFixture, id: PROYECTO_DESDE_PLANTILLA },
          advertencias: ["MAT-001", "MAT-002", "MAT-001"].map((insumoCodigo) => ({
            insumoCodigo,
            motivo: "no-existe-en-base-proyecto",
            mensaje: "Completar el precio o agregar el insumo correspondiente",
          })),
        }),
      ),
    );
    const { user } = renderConProviders(<PlantillasProyectoPage />);
    await user.click(await screen.findByTitle("Crear proyecto desde esta plantilla"));
    await user.type(screen.getByLabelText(/Nombre/), "Proyecto nuevo");
    await user.click(screen.getByText("Crear proyecto"));

    await waitFor(() => expect(aviso).toHaveBeenCalledOnce());
    const [titulo, opciones] = aviso.mock.calls[0];
    expect(titulo).toMatch(/2 insumos/);
    expect(opciones?.description).toMatch(/MAT-001, MAT-002/);
  });

  it("no llama «sin precio» a los insumos que sí lo tienen", async () => {
    const aviso = vi.spyOn(toast, "warning").mockClear();
    server.use(
      http.post("*/api/v1/proyectos/desde-plantilla/:id", () =>
        HttpResponse.json({
          proyecto: { ...proyectoDetalleFixture, id: PROYECTO_DESDE_PLANTILLA },
          advertencias: [
            {
              insumoCodigo: "REV-C",
              motivo: "insumo-con-codigo-derivado",
              mensaje: "Se usó «Martillo» (h), a 5.10, con el código REV-C (2)",
            },
          ],
        }),
      ),
    );
    const { user } = renderConProviders(<PlantillasProyectoPage />);
    await user.click(await screen.findByTitle("Crear proyecto desde esta plantilla"));
    await user.type(screen.getByLabelText(/Nombre/), "Proyecto nuevo");
    await user.click(screen.getByText("Crear proyecto"));

    await waitFor(() => expect(aviso).toHaveBeenCalledOnce());
    const [titulo, opciones] = aviso.mock.calls[0];
    expect(titulo).toBe("1 insumo de la plantilla se agregó con otro código");
    expect(opciones?.description).toBe(
      "REV-C: Se usó «Martillo» (h), a 5.10, con el código REV-C (2)",
    );
  });

  it("no envía crear proyecto si el nombre está vacío", async () => {
    const { user } = renderConProviders(<PlantillasProyectoPage />);

    await waitFor(() => {
      expect(screen.getByText("Plantilla proyecto")).toBeInTheDocument();
    });

    await user.click(screen.getByTitle("Crear proyecto desde esta plantilla"));
    expect(screen.getByText("Crear proyecto desde plantilla")).toBeInTheDocument();

    await user.click(screen.getByText("Crear proyecto"));

    expect(screen.getByText("Crear proyecto desde plantilla")).toBeInTheDocument();
  });

  // Antes el botón siempre estaba habilitado: al pulsarlo con el nombre vacío
  // no pasaba nada, sin aviso ni foco (plan 071, defecto 4).
  it("Crear proyecto está deshabilitado con el nombre vacío y se habilita al escribirlo", async () => {
    const { user } = renderConProviders(<PlantillasProyectoPage />);

    await waitFor(() => {
      expect(screen.getByText("Plantilla proyecto")).toBeInTheDocument();
    });

    await user.click(screen.getByTitle("Crear proyecto desde esta plantilla"));
    const boton = screen.getByRole("button", { name: "Crear proyecto" });
    expect(boton).toBeDisabled();

    await user.type(screen.getByLabelText(/Nombre/), "Proyecto nuevo");
    expect(boton).toBeEnabled();

    await user.clear(screen.getByLabelText(/Nombre/));
    await user.type(screen.getByLabelText(/Nombre/), "   ");
    expect(boton).toBeDisabled();
  });

  it("elimina una plantilla tras confirmación", async () => {
    const { user } = renderConProviders(<PlantillasProyectoPage />);

    await waitFor(() => {
      expect(screen.getByText("Plantilla proyecto")).toBeInTheDocument();
    });

    const deleteBtn = document.querySelector("button.text-destructive") as HTMLElement;
    await user.click(deleteBtn);

    await waitFor(() => {
      expect(screen.getByText("Eliminar plantilla")).toBeInTheDocument();
    });

    await user.click(screen.getByText("Eliminar"));

    await waitFor(() => {
      expect(screen.queryByText("Eliminar plantilla")).not.toBeInTheDocument();
    });
  });

  // bugs-pendientes §6: las de sistema se ven y se usan, no se borran (404).
  it("la pestaña Sistema permite ver y usar pero no eliminar", async () => {
    const { user } = renderConProviders(<PlantillasProyectoPage />);

    await user.click(await screen.findByRole("tab", { name: "Sistema" }));
    expect(await screen.findByText("Edificio tipo")).toBeInTheDocument();
    expect(screen.getByTitle("Crear proyecto desde esta plantilla")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Eliminar plantilla" })).not.toBeInTheDocument();
  });

  it("la vista previa dibuja el árbol del snapshot", async () => {
    const { user } = renderConProviders(<PlantillasProyectoPage />);

    await user.click(await screen.findByRole("tab", { name: "Sistema" }));
    await user.click(await screen.findByRole("button", { name: "Ver plantilla" }));

    expect(await screen.findByText("Obras preliminares")).toBeInTheDocument();
    expect(screen.getByText("Replanteo y nivelación")).toBeInTheDocument();
    expect(screen.getByText(/1 capítulos · 1 rubros/)).toBeInTheDocument();
  });

  it("la vista previa pide el detalle al abrirse", async () => {
    const peticiones = espiar();
    const { user } = renderConProviders(<PlantillasProyectoPage />);
    const ver = await screen.findByRole("button", { name: "Ver plantilla" });
    const detalles = () => peticiones.filter((p) => /\/plantillas-proyecto\/./.test(p.ruta));
    expect(detalles()).toHaveLength(0);

    await user.click(ver);
    expect(await screen.findByText("Preliminares")).toBeInTheDocument();
    expect(detalles().map((p) => p.ruta.split("/").at(-1))).toEqual([PLANTILLA_PERSONAL.id]);
  });

  it("también funciona si la lista aún trae el contenido", async () => {
    server.use(
      http.get("*/api/v1/plantillas-proyecto", () =>
        HttpResponse.json([{ ...PLANTILLA_PERSONAL, snapshotEstructura: { capitulos: [] } }]),
      ),
    );
    const { user } = renderConProviders(<PlantillasProyectoPage />);
    await user.click(await screen.findByRole("button", { name: "Ver plantilla" }));
    expect(await screen.findByText("Preliminares")).toBeInTheDocument();
  });

  it("si el detalle falla, lo dice y se puede reintentar", async () => {
    server.use(
      http.get(
        "*/api/v1/plantillas-proyecto/:id",
        () => problema(500, "servidor", "Error interno del servidor"),
        { once: true },
      ),
    );
    const { user } = renderConProviders(<PlantillasProyectoPage />);
    await user.click(await screen.findByRole("button", { name: "Ver plantilla" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo cargar la plantilla.");
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Preliminares")).toBeInTheDocument();
  });
});
