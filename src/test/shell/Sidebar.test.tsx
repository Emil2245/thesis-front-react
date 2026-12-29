import { describe, expect, it, beforeEach } from "vitest";
import { renderConProviders } from "@/test/render";
import { screen, waitFor, within } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/shell/Sidebar";
import { useSesionStore } from "@/features/auth/sesion";
import { usuarioFixture, adminFixture } from "@/test/fixtures/auth";
import { espiar } from "@/test/espia";

describe("AppSidebar", () => {
  beforeEach(() => {
    useSesionStore.setState({ usuario: null, cargando: false });
  });

  it("oculta la sección Admin para USUARIO", () => {
    useSesionStore.setState({ usuario: usuarioFixture, cargando: false });
    renderConProviders(
      <SidebarProvider>
        <Routes>
          <Route path="/" element={<AppSidebar />} />
        </Routes>
      </SidebarProvider>,
      { ruta: "/" },
    );
    expect(screen.queryByText("Usuarios")).not.toBeInTheDocument();
  });

  it("muestra la sección Admin para SUPER_ADMIN", () => {
    useSesionStore.setState({ usuario: adminFixture, cargando: false });
    renderConProviders(
      <SidebarProvider>
        <Routes>
          <Route path="/" element={<AppSidebar />} />
        </Routes>
      </SidebarProvider>,
      { ruta: "/" },
    );
    expect(screen.getByText("Usuarios")).toBeInTheDocument();
  });

  // El gate era por página (plan 050): dentro de «admin» convivía una pantalla
  // con backend completo (Bases) con cuatro sin él. El plan 081 retiró esas
  // cuatro claves de MODULOS_SIN_BACKEND porque sus backends ya existen
  // (planes 077-080), así que ninguna entrada de Admin queda pendiente.
  it("dentro de Admin, ninguna entrada muestra la insignia pendiente", () => {
    useSesionStore.setState({ usuario: adminFixture, cargando: false });
    renderConProviders(
      <SidebarProvider>
        <Routes>
          <Route path="/" element={<AppSidebar />} />
        </Routes>
      </SidebarProvider>,
      { ruta: "/" },
    );

    for (const etiqueta of [
      "Bases",
      "Usuarios",
      "Plantillas",
      "Parámetros",
      "Valores ref.",
      "Logs",
    ]) {
      const fila = screen.getByText(etiqueta).closest("a")!;
      expect(within(fila).queryByText("pronto")).not.toBeInTheDocument();
    }
  });

  it("Plantillas APU no está pendiente", () => {
    useSesionStore.setState({ usuario: usuarioFixture, cargando: false });
    renderConProviders(
      <SidebarProvider>
        <Routes>
          <Route path="/" element={<AppSidebar />} />
        </Routes>
      </SidebarProvider>,
      { ruta: "/" },
    );

    const filaPlantillas = screen.getByText("Plantillas APU").closest("a")!;
    expect(within(filaPlantillas).queryByText("pronto")).not.toBeInTheDocument();
  });

  it("Presupuesto, Cronograma, Insumos y Documentos no tienen insignia pendiente", async () => {
    useSesionStore.setState({ usuario: usuarioFixture, cargando: false });
    renderConProviders(
      <SidebarProvider>
        <Routes>
          <Route path="/proyectos/:id" element={<AppSidebar />} />
        </Routes>
      </SidebarProvider>,
      { ruta: "/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001" },
    );

    const presupuesto = await screen.findByText("Presupuesto");
    const filaPresupuesto = presupuesto.closest("a")!;
    expect(within(filaPresupuesto).queryByText("pronto")).not.toBeInTheDocument();

    const cronograma = await screen.findByText("Cronograma");
    const filaCronograma = cronograma.closest("a")!;
    expect(within(filaCronograma).queryByText("pronto")).not.toBeInTheDocument();

    // Dos entradas «Insumos»: la sección global (General) y la del proyecto.
    const insumos = await screen.findAllByText("Insumos");
    expect(insumos.map((e) => e.closest("a")!.getAttribute("href"))).toEqual([
      "/insumos",
      "/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001/insumos",
    ]);
    for (const e of insumos) {
      expect(within(e.closest("a")!).queryByText("pronto")).not.toBeInTheDocument();
    }

    // Plan 051: el backend genera la especificación técnica, así que el módulo
    // deja de estar pendiente aunque solo cubra uno de los cinco entregables.
    const documentos = await screen.findByText("Documentos");
    const filaDocumentos = documentos.closest("a")!;
    expect(within(filaDocumentos).queryByText("pronto")).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("APUs")).toBeInTheDocument();
    });
  });

  // El `id` de esa ruta es el de la base: pedirlo como proyecto dejaba un 404 en la consola.
  it("en el detalle de una base del administrador no pide ningún proyecto", async () => {
    useSesionStore.setState({ usuario: adminFixture, cargando: false });
    const peticiones = espiar();
    renderConProviders(
      <SidebarProvider>
        <Routes>
          <Route path="/admin/bases/:id" element={<AppSidebar />} />
        </Routes>
      </SidebarProvider>,
      { ruta: "/admin/bases/018f8a10-0000-7000-8000-000000000001" },
    );

    expect(await screen.findByText("Bases")).toBeInTheDocument();
    expect(screen.queryByText("Workspace")).not.toBeInTheDocument();
    expect(peticiones).toHaveLength(0);
  });
});
