import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { Route, Routes, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { useSesionStore } from "@/features/auth/sesion";
import { ListaProyectosPage } from "@/features/proyectos/pages/ListaProyectosPage";
import { ProyectosEjemploPage } from "@/features/proyectos/pages/ProyectosEjemploPage";
import { espiar } from "@/test/espia";
import { usuarioFixture } from "@/test/fixtures/auth";
import {
  EJEMPLO_1,
  EJEMPLO_2,
  proyectoDetalleFixture,
  proyectosEjemploFixture,
} from "@/test/fixtures/proyectos";
import { problema, PROYECTO_COPIADO } from "@/test/handlers";
import { renderConProviders } from "@/test/render";
import { server } from "@/test/server";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const API = "*/api/v1";
const AVISO = "Revisa cantidades y precios antes de usarla en una oferta.";

const Ruta = () => <p data-testid="ruta">{useLocation().pathname}</p>;

const abrir = (ruta: "/proyectos" | "/proyectos-ejemplo") =>
  renderConProviders(
    <>
      <Ruta />
      <Routes>
        <Route path="/proyectos" element={<ListaProyectosPage />} />
        <Route path="/proyectos-ejemplo" element={<ProyectosEjemploPage />} />
        <Route path="/proyectos/:id" element={<p>Resumen</p>} />
      </Routes>
    </>,
    { ruta },
  );

const sinProyectos = () =>
  server.use(
    http.get(`${API}/proyectos`, () =>
      HttpResponse.json({ items: [], page: 0, size: 25, total: 0, totalPaginas: 0 }),
    ),
  );
const sinEjemplos = () =>
  server.use(http.get(`${API}/proyectos-ejemplo`, () => HttpResponse.json([])));

const ficha = async (nombre: string) =>
  within((await screen.findByRole("heading", { name: nombre })).closest("li")!);
const botonCopiar = (nombre: string) =>
  screen.findByRole("button", { name: `Crear mi copia de ${nombre}` });
const copias = (peticiones: ReturnType<typeof espiar>) =>
  peticiones.filter((p) => p.metodo === "POST" && p.ruta.endsWith("/copias"));

describe("proyectos de ejemplo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSesionStore.setState({ usuario: usuarioFixture, cargando: false });
  });

  describe("fichas", () => {
    it("muestran nombre, código, total, APU, versiones y duración", async () => {
      abrir("/proyectos-ejemplo");
      const cubiertas = await ficha("Cubiertas del campus universitario");
      expect(cubiertas.getByText("CUB-2026-004")).toBeInTheDocument();
      expect(cubiertas.getByText("$603,591.86")).toBeInTheDocument();
      expect(cubiertas.getByText("11")).toBeInTheDocument();
      expect(cubiertas.getByText("Versiones").nextSibling).toHaveTextContent("2");
      expect(cubiertas.getByText("1 mes")).toBeInTheDocument();
      expect((await ficha("Mercado municipal")).getByText("12 meses")).toBeInTheDocument();
    });

    it("con una sola versión no la cuenta, y sin duración no deja el hueco", async () => {
      abrir("/proyectos-ejemplo");
      const vereda = await ficha("Vereda peatonal");
      expect(vereda.queryByText("Versiones")).not.toBeInTheDocument();
      expect(vereda.queryByText("Duración")).not.toBeInTheDocument();
    });

    it("avisa mientras cargan", async () => {
      abrir("/proyectos-ejemplo");
      expect(
        screen.getByRole("status", { name: "Cargando proyectos de ejemplo" }),
      ).toBeInTheDocument();
      await botonCopiar("Mercado municipal");
    });

    it("si fallan, lo dice y se puede reintentar", async () => {
      server.use(
        http.get(
          `${API}/proyectos-ejemplo`,
          () => problema(500, "servidor", "Error interno del servidor"),
          { once: true },
        ),
      );
      const { user } = abrir("/proyectos-ejemplo");
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "No se pudieron cargar los ejemplos",
      );
      await user.click(screen.getByRole("button", { name: "Reintentar" }));
      expect(await botonCopiar("Mercado municipal")).toBeInTheDocument();
    });

    it("sin ejemplos publicados, la página lo dice", async () => {
      sinEjemplos();
      abrir("/proyectos-ejemplo");
      expect(await screen.findByText("No hay proyectos de ejemplo")).toBeInTheDocument();
    });
  });

  describe("acceso desde la lista de proyectos", () => {
    it("con proyectos, un botón lleva a los ejemplos", async () => {
      const { user } = abrir("/proyectos");
      await user.click(await screen.findByRole("link", { name: "Proyectos de ejemplo" }));
      expect(screen.getByTestId("ruta")).toHaveTextContent("/proyectos-ejemplo");
      expect(await botonCopiar("Mercado municipal")).toBeInTheDocument();
    });

    it("sin proyectos, las fichas están en la propia lista", async () => {
      sinProyectos();
      abrir("/proyectos");
      expect(
        await screen.findByRole("heading", { name: "O empieza con un proyecto de ejemplo" }),
      ).toBeInTheDocument();
      expect(await botonCopiar("Mercado municipal")).toBeInTheDocument();
    });

    it("sin ejemplos no queda el botón", async () => {
      sinEjemplos();
      const { client } = abrir("/proyectos");
      await screen.findByText("Puente Ambato");
      await waitFor(() => expect(client.isFetching()).toBe(0));
      expect(screen.queryByRole("link", { name: "Proyectos de ejemplo" })).not.toBeInTheDocument();
    });

    it("sin ejemplos ni proyectos no queda el título suelto", async () => {
      sinProyectos();
      sinEjemplos();
      abrir("/proyectos");
      expect(await screen.findByText("No hay proyectos")).toBeInTheDocument();
      await waitFor(() =>
        expect(screen.queryByText("O empieza con un proyecto de ejemplo")).not.toBeInTheDocument(),
      );
    });
  });

  describe("copiar", () => {
    it("propone el nombre del original, avisa de lo que hay que revisar y abre la copia", async () => {
      const peticiones = espiar();
      const { user } = abrir("/proyectos-ejemplo");
      await user.click(await botonCopiar("Mercado municipal"));

      const nombre = screen.getByLabelText("Nombre de la copia");
      expect(nombre).toHaveValue("Mercado municipal");
      expect(screen.getByText(AVISO)).toBeInTheDocument();
      await user.clear(nombre);
      await user.type(nombre, "  Mercado de Ibarra {Enter}");

      expect(await screen.findByText("Resumen")).toBeInTheDocument();
      expect(screen.getByTestId("ruta")).toHaveTextContent(`/proyectos/${PROYECTO_COPIADO}`);
      const [copia] = copias(peticiones);
      expect(copia.ruta).toMatch(new RegExp(`/proyectos-ejemplo/${EJEMPLO_2}/copias$`));
      expect(copia.cuerpo).toEqual({ nombre: "Mercado de Ibarra", contenido: "TODO" });
      expect(toast.success).toHaveBeenCalledWith("Copia creada");
    });

    it("sin cambiar el nombre no lo manda: el del original no tiene tope", async () => {
      const peticiones = espiar();
      const { user } = abrir("/proyectos-ejemplo");
      await user.click(await botonCopiar("Mercado municipal"));
      await user.click(screen.getByRole("button", { name: "Crear mi copia" }));
      expect(await screen.findByText("Resumen")).toBeInTheDocument();
      expect(copias(peticiones)[0].cuerpo).toEqual({ contenido: "TODO" });
    });

    it("explica que los precios son los vigentes y deja copiar solo la estructura", async () => {
      const peticiones = espiar();
      const { user } = abrir("/proyectos-ejemplo");
      await user.click(await botonCopiar("Mercado municipal"));

      expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
        /precios serán los vigentes de la base del sistema/,
      );
      expect(screen.getByRole("radio", { name: "Todo" })).toBeChecked();
      const estructura = screen.getByRole("radio", { name: "Solo estructura y precios" });
      expect(estructura).toHaveAccessibleDescription(/en cero y sin cronograma/);
      expect(screen.queryByText(/firmantes/)).not.toBeInTheDocument();
      await user.click(estructura);
      await user.click(screen.getByRole("button", { name: "Crear mi copia" }));

      expect(await screen.findByText("Resumen")).toBeInTheDocument();
      expect(copias(peticiones)[0].cuerpo).toEqual({ contenido: "ESTRUCTURA" });
    });

    it.each([
      [
        12,
        5,
        "12 precios cambiaron respecto al original. 5 insumos conservan el precio del ejemplo.",
      ],
      [1, 1, "1 precio cambió respecto al original. 1 insumo conserva el precio del ejemplo."],
      [3, 0, "3 precios cambiaron respecto al original."],
      [0, 4, "4 insumos conservan el precio del ejemplo."],
      [0, 0, undefined],
    ])(
      "con %i precios cambiados y %i sin base, avisa lo justo",
      async (cambiados, sinBase, aviso) => {
        server.use(
          http.post(`${API}/proyectos-ejemplo/:id/copias`, () =>
            HttpResponse.json(
              {
                proyecto: { ...proyectoDetalleFixture, id: PROYECTO_COPIADO },
                preciosActualizados: cambiados,
                insumosSinBaseCentral: sinBase,
              },
              { status: 201 },
            ),
          ),
        );
        const { user } = abrir("/proyectos-ejemplo");
        await user.click(await botonCopiar("Mercado municipal"));
        await user.click(screen.getByRole("button", { name: "Crear mi copia" }));

        expect(await screen.findByText("Resumen")).toBeInTheDocument();
        expect(toast.success).toHaveBeenCalledTimes(1);
        if (aviso)
          expect(toast.success).toHaveBeenCalledWith("Copia creada", {
            description: aviso,
            duration: 10_000,
          });
        else expect(toast.success).toHaveBeenCalledWith("Copia creada");
      },
    );

    it("no deja copiar sin nombre", async () => {
      const { user } = abrir("/proyectos-ejemplo");
      await user.click(await botonCopiar("Mercado municipal"));
      await user.clear(screen.getByLabelText("Nombre de la copia"));
      expect(screen.getByRole("button", { name: "Crear mi copia" })).toBeDisabled();
    });

    // Al recargarse, la lista deja de estar vacía y las fichas desaparecen de ella.
    it("desde la lista vacía también termina en la copia", async () => {
      sinProyectos();
      const { user } = abrir("/proyectos");
      await user.click(await botonCopiar("Mercado municipal"));
      server.resetHandlers();
      await user.click(screen.getByRole("button", { name: "Crear mi copia" }));
      expect(await screen.findByText("Resumen")).toBeInTheDocument();
    });

    it("mientras copia lo muestra, no se cierra y no crea dos", async () => {
      let terminar = () => {};
      const espera = new Promise<void>((resolver) => (terminar = resolver));
      const peticiones = espiar();
      server.use(
        http.post(`${API}/proyectos-ejemplo/:id/copias`, async () => {
          await espera;
        }),
      );
      const { user } = abrir("/proyectos-ejemplo");
      await user.click(await botonCopiar("Mercado municipal"));
      await user.dblClick(screen.getByRole("button", { name: "Crear mi copia" }));

      expect(await screen.findByRole("button", { name: "Copiando…" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();
      await user.type(screen.getByLabelText("Nombre de la copia"), "{Enter}");
      await user.keyboard("{Escape}");
      expect(screen.getByRole("dialog")).toBeInTheDocument();

      terminar();
      expect(await screen.findByText("Resumen")).toBeInTheDocument();
      expect(copias(peticiones)).toHaveLength(1);
    });

    it("si falla, conserva lo escrito y permite repetir", async () => {
      server.use(
        http.post(
          `${API}/proyectos-ejemplo/:id/copias`,
          () => problema(500, "servidor", "Error interno del servidor"),
          { once: true },
        ),
      );
      const { user } = abrir("/proyectos-ejemplo");
      await user.click(await botonCopiar("Mercado municipal"));
      await user.type(screen.getByLabelText("Nombre de la copia"), " 2");
      await user.click(screen.getByRole("button", { name: "Crear mi copia" }));

      await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Error interno del servidor"));
      expect(screen.getByLabelText("Nombre de la copia")).toHaveValue("Mercado municipal 2");
      await user.click(screen.getByRole("button", { name: "Crear mi copia" }));
      expect(await screen.findByText("Resumen")).toBeInTheDocument();
    });

    it("si lo retiraron mientras tanto, lo explica y recarga la lista", async () => {
      const { user } = abrir("/proyectos-ejemplo");
      await user.click(await botonCopiar("Mercado municipal"));
      server.use(
        http.get(`${API}/proyectos-ejemplo`, () =>
          HttpResponse.json(proyectosEjemploFixture.filter((e) => e.id === EJEMPLO_1)),
        ),
        http.post(`${API}/proyectos-ejemplo/:id/copias`, () =>
          problema(404, "no-encontrado", "Proyecto de ejemplo no encontrado"),
        ),
      );
      await user.click(screen.getByRole("button", { name: "Crear mi copia" }));

      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      expect(toast.error).toHaveBeenCalledWith("Este ejemplo ya no está disponible", {
        description: "El administrador lo retiró. La lista se ha actualizado.",
      });
      await waitFor(() =>
        expect(screen.queryByRole("heading", { name: "Mercado municipal" })).toBeNull(),
      );
      expect(await botonCopiar("Cubiertas del campus universitario")).toBeInTheDocument();
    });
  });
});
