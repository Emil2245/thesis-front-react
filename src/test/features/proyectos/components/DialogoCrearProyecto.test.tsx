import { describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { Route, Routes } from "react-router-dom";
import { renderConProviders } from "@/test/render";
import { server } from "@/test/server";
import { PROYECTO_1, proyectoDetalleFixture } from "@/test/fixtures/proyectos";
import { DialogoCrearProyecto } from "@/features/proyectos/components/DialogoCrearProyecto";
import { DialogoEditarProyecto } from "@/features/proyectos/components/DialogoEditarProyecto";

const API = "*/api/v1";

/** Responde `proyecto` y guarda el cuerpo de la petición de crear o editar. */
function capturar(proyecto = proyectoDetalleFixture) {
  const peticion: { cuerpo?: Record<string, unknown> } = {};
  const responder = async ({ request }: { request: Request }) => {
    peticion.cuerpo = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json(proyecto);
  };
  server.use(
    http.post(`${API}/proyectos`, responder),
    http.put(`${API}/proyectos/:id`, responder),
    http.get(`${API}/proyectos/:id`, () => HttpResponse.json(proyecto)),
  );
  return peticion;
}

describe("DialogoCrearProyecto", () => {
  it("muestra todos los campos juntos, con el año actual y los obligatorios marcados", () => {
    renderConProviders(<DialogoCrearProyecto abierto onClose={() => {}} />);

    expect(screen.getByLabelText("Año")).toHaveValue(new Date().getFullYear());
    expect(screen.getByRole("radio", { name: "Meses" })).toBeChecked();
    for (const nombre of ["Nombre del proyecto", "Año", "Entidad contratante", "Duración"]) {
      expect(screen.getByLabelText(nombre)).toHaveAttribute("aria-required", "true");
    }
    for (const nombre of ["Código del proceso", "Dependencia", "Descripción"]) {
      expect(screen.getByLabelText(nombre)).not.toHaveAttribute("aria-required");
    }
  });

  it("no envía nada si falta un obligatorio y señala cuáles", async () => {
    const peticion = capturar();
    const { user } = renderConProviders(<DialogoCrearProyecto abierto onClose={() => {}} />);

    await user.click(screen.getByRole("button", { name: "Crear proyecto" }));

    expect(await screen.findByText("El nombre es obligatorio")).toBeInTheDocument();
    expect(screen.getByText("La entidad contratante es obligatoria")).toBeInTheDocument();
    expect(screen.getByText("La duración es obligatoria")).toBeInTheDocument();
    expect(peticion.cuerpo).toBeUndefined();
  });

  it("crea el proyecto en semanas y con Intro", async () => {
    const peticion = capturar();
    const { user } = renderConProviders(<DialogoCrearProyecto abierto onClose={() => {}} />);

    await user.type(screen.getByLabelText("Nombre del proyecto"), "Puente Tulcán");
    await user.type(screen.getByLabelText("Entidad contratante"), "Dirección de Obras");
    await user.click(screen.getByRole("radio", { name: "Semanas" }));
    expect(screen.getByText("semanas")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Duración"), "12{Enter}");

    await waitFor(() => expect(peticion.cuerpo).toBeDefined());
    // Los opcionales vacíos no viajan.
    expect(peticion.cuerpo).toEqual({
      nombreProyecto: "Puente Tulcán",
      anio: new Date().getFullYear(),
      plazoEjecucion: 12,
      plazoUnidad: "SEMANA",
      direccionInstitucional: "Dirección de Obras",
    });
  });
});

describe("DialogoEditarProyecto", () => {
  const abrir = () =>
    renderConProviders(
      <Routes>
        <Route
          path="/proyectos/:id"
          element={<DialogoEditarProyecto abierto onClose={() => {}} />}
        />
      </Routes>,
      { ruta: `/proyectos/${PROYECTO_1}` },
    );

  // El código es opcional al crear: exigirlo aquí dejaba esos proyectos sin poder editarse.
  it("guarda un proyecto sin código", async () => {
    const peticion = capturar({ ...proyectoDetalleFixture, codigo: "" });
    const { user } = abrir();

    const nombre = await screen.findByLabelText("Nombre del proyecto");
    await user.clear(nombre);
    await user.type(nombre, "Puente nuevo");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => expect(peticion.cuerpo?.nombreProyecto).toBe("Puente nuevo"));
    expect(peticion.cuerpo).not.toHaveProperty("codigo");
  });

  it("al quitar la fecha de inicio, la borra también en el servidor", async () => {
    const peticion = capturar(); // 15 de enero de 2026
    const { user } = abrir();

    await user.click(await screen.findByLabelText("Fecha de inicio"));
    await user.click(screen.getByRole("button", { name: "Quitar fecha" }));
    // Se cierra el calendario, no solo se va el botón.
    expect(screen.queryByRole("button", { name: "Mes siguiente" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Fecha de inicio")).toHaveTextContent("Elegir fecha");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => expect(peticion.cuerpo).toHaveProperty("fechaInicio", null));
  });

  it("las flechas del calendario dicen adónde llevan", async () => {
    const { user } = abrir(); // 15 de enero de 2026

    await user.click(await screen.findByLabelText("Fecha de inicio"));
    expect(screen.getByRole("button", { name: /15 de enero.*seleccionado/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Mes siguiente" }));
    await user.click(screen.getByRole("button", { name: "febrero 2026" }));
    await user.click(screen.getByRole("button", { name: "febrero 2026" }));
    await user.click(screen.getByRole("button", { name: "12 años después" }));
    await user.click(screen.getByRole("button", { name: "12 años antes" }));
    await user.click(screen.getByRole("button", { name: "2026" }));
    await user.click(screen.getByRole("button", { name: "Mes anterior" }));
    await user.click(screen.getByRole("button", { name: "Enero" }));
    await user.click(screen.getByRole("button", { name: /20 de enero/ }));
    expect(screen.getByLabelText("Fecha de inicio")).toHaveTextContent("20 de enero de 2026");
  });

  it("avisa si se borra la entidad contratante", async () => {
    const peticion = capturar();
    const { user } = abrir();

    await user.clear(await screen.findByLabelText("Entidad contratante"));
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByText("La entidad contratante es obligatoria")).toBeInTheDocument();
    expect(peticion.cuerpo).toBeUndefined();
  });

  it("calcula cuándo terminaría según la fecha de inicio y la duración", async () => {
    capturar(); // 15 de enero de 2026, 8 meses
    const { user } = abrir();

    expect(await screen.findByText("Terminaría el 15 de septiembre de 2026.")).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Semanas" }));
    expect(screen.getByText("Terminaría el 12 de marzo de 2026.")).toBeInTheDocument();
  });
});
