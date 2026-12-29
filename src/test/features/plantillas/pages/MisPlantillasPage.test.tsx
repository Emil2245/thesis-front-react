import { describe, expect, it } from "vitest";
import { renderConProviders } from "@/test/render";
import { screen, waitFor } from "@testing-library/react";
import { espiar, ultima } from "@/test/espia";
import { bibliotecaFixture } from "@/test/fixtures/biblioteca";
import { server } from "@/test/server";
import { http, HttpResponse } from "msw";
import { MisPlantillasPage } from "@/features/plantillas/pages/MisPlantillasPage";

// El backend sirve /plantillas-apu (PlantillaApuResource en origin/main), así
// que la ruta real ya monta la pantalla completa: no hay stub que probar
// aparte (plan 048, deroga el gate del plan 027).
const PLANTILLA_PERSONAL = "018f8a1e-0000-7000-8000-000000000002";

describe("MisPlantillasPage", () => {
  it("lista plantillas personales", async () => {
    renderConProviders(<MisPlantillasPage />);

    await waitFor(() => {
      expect(screen.getByText("Mi plantilla")).toBeInTheDocument();
    });
    expect(screen.getByText("Plantilla personal")).toBeInTheDocument();
  });

  it("tiene encabezado de tabla correcto", async () => {
    renderConProviders(<MisPlantillasPage />);

    await waitFor(() => {
      expect(screen.getByText("Nombre")).toBeInTheDocument();
      expect(screen.getByText("Descripción")).toBeInTheDocument();
      expect(screen.getByText("Fecha")).toBeInTheDocument();
    });
  });

  it("renombrar manda PUT /plantillas-apu/{id} con solo el nombre", async () => {
    const peticiones = espiar();
    const { user } = renderConProviders(<MisPlantillasPage />);

    await waitFor(() => {
      expect(screen.getByText("Mi plantilla")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: "Renombrar plantilla" }));
    const entrada = screen.getByRole("textbox");
    await user.clear(entrada);
    await user.type(entrada, "Renombrada");
    await user.click(screen.getByRole("button", { name: "Guardar nombre" }));

    // El handler valida el cuerpo con soloCampos: un campo de más sería 400.
    await waitFor(() => {
      const put = ultima(peticiones, "PUT", `/plantillas-apu/${PLANTILLA_PERSONAL}`);
      expect(put?.cuerpo).toEqual({ nombre: "Renombrada" });
    });
  });

  it("eliminar manda DELETE /plantillas-apu/{id} tras confirmar", async () => {
    const peticiones = espiar();
    const { user } = renderConProviders(<MisPlantillasPage />);

    await waitFor(() => {
      expect(screen.getByText("Mi plantilla")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: "Eliminar plantilla" }));
    await user.click(await screen.findByRole("button", { name: "Eliminar" }));

    await waitFor(() => {
      expect(ultima(peticiones, "DELETE", `/plantillas-apu/${PLANTILLA_PERSONAL}`)).toBeDefined();
    });
  });

  // bugs-pendientes §6: las SISTEMA se ven, en solo lectura. El backend
  // responde 404 a editarlas o borrarlas desde /plantillas-apu.
  it("la pestaña Sistema lista las del sistema sin renombrar ni eliminar", async () => {
    const { user } = renderConProviders(<MisPlantillasPage />);

    await user.click(await screen.findByRole("tab", { name: "Sistema" }));
    expect(
      await screen.findByText("Sistema", { selector: "[data-slot='badge']" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ver plantilla" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Renombrar plantilla" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Eliminar plantilla" })).not.toBeInTheDocument();
  });

  it("la vista previa muestra la estructura del snapshot", async () => {
    const { user } = renderConProviders(<MisPlantillasPage />);

    await user.click(await screen.findByRole("button", { name: "Ver plantilla" }));
    expect(await screen.findByText("Materiales (O)")).toBeInTheDocument();
    expect(screen.getByText("MAT-001")).toBeInTheDocument();
  });

  it("la pestaña Sistema busca y pagina en el servidor, y dice de qué obra sale cada una", async () => {
    server.use(
      http.get("*/api/v1/plantillas-apu/busqueda", ({ request }) => {
        const params = new URL(request.url).searchParams;
        const items = params.get("q") ? [] : bibliotecaFixture;
        return HttpResponse.json({
          items,
          total: items.length ? 694 : 0,
          page: Number(params.get("page")),
          size: 20,
          totalPaginas: items.length ? 35 : 0,
        });
      }),
    );
    const peticiones = espiar();
    const { user } = renderConProviders(<MisPlantillasPage />);

    await user.click(await screen.findByRole("tab", { name: "Sistema" }));
    expect(await screen.findByText("Cubiertas UPEC")).toBeInTheDocument();
    expect(screen.getByText("Página 1 de 35")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Página siguiente" }));
    expect(await screen.findByText("Página 2 de 35")).toBeInTheDocument();

    await user.type(
      screen.getByRole("searchbox", { name: "Buscar plantillas del sistema" }),
      "excav",
    );
    expect(await screen.findByText(/No hay plantillas con «excav»/)).toBeInTheDocument();

    const deSistema = peticiones.filter((p) => p.url.searchParams.get("tipo") === "SISTEMA");
    expect(deSistema.every((p) => p.ruta.endsWith("/plantillas-apu/busqueda"))).toBe(true);
    expect(deSistema.at(-1)?.url.searchParams.get("page")).toBe("0");

    // Un texto enorme no llega a la URL ni a la pantalla: el servidor solo usa el comienzo.
    await user.clear(screen.getByRole("searchbox", { name: "Buscar plantillas del sistema" }));
    await user.paste("tablero ".repeat(1000));
    expect(
      await screen.findByText(/No hay plantillas con «(tablero ){7}tabl…»/),
    ).toBeInTheDocument();
    expect(peticiones.at(-1)?.url.searchParams.get("q")).toHaveLength(300);
  });
});
