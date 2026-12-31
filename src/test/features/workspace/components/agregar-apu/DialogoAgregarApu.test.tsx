import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DialogoAgregarApu } from "@/features/workspace/components/DialogoAgregarApu";
import { espiar, ultima } from "@/test/espia";
import { bibliotecaFixture, picadoCubiertasDetalle } from "@/test/fixtures/biblioteca";
import { PLANTILLA_APU_1, PLANTILLA_APU_2, PLANTILLA_LOTE_ERROR } from "@/test/fixtures/apu";
import { CAPITULO_1_1, PRESUPUESTO_V2, presupuestoFixture } from "@/test/fixtures/presupuesto";
import { renderConProviders } from "@/test/render";
import { server } from "@/test/server";

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), warning: vi.fn() },
}));

const API = "*/api/v1";
const plantillaA = {
  id: PLANTILLA_APU_1,
  nombre: "Hormigón estructural",
  descripcionRubro: "Hormigón para elementos estructurales",
  unidad: "m3",
  tipo: "SISTEMA" as const,
  createdAt: "2026-07-01T00:00:00",
  updatedAt: "2026-07-01T00:00:00",
};
const plantillaB = {
  id: PLANTILLA_APU_2,
  nombre: "Acero de refuerzo",
  descripcionRubro: "Acero personal",
  unidad: "kg",
  tipo: "PERSONAL" as const,
  createdAt: "2026-07-02T00:00:00",
  updatedAt: "2026-07-02T00:00:00",
};

function pagina(items = [plantillaA, plantillaB]) {
  return { items, total: items.length, page: 0, size: 20, totalPaginas: items.length ? 1 : 0 };
}

function instalarCatalogo() {
  server.use(
    http.get(`${API}/plantillas-apu/busqueda`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      const tipos = params.getAll("tipo");
      const q = params.get("q")?.toLowerCase() ?? "";
      return HttpResponse.json(
        pagina(
          [plantillaA, plantillaB].filter(
            (plantilla) =>
              tipos.includes(plantilla.tipo) && plantilla.nombre.toLowerCase().includes(q),
          ),
        ),
      );
    }),
    http.get(`${API}/plantillas-apu/:id`, ({ params }) => {
      const plantilla = params.id === PLANTILLA_APU_2 ? plantillaB : plantillaA;
      return HttpResponse.json({
        ...plantilla,
        snapshotSecciones: {
          secciones: [
            {
              tipo: "MATERIAL",
              lineas: [
                {
                  insumoCodigo: "MAT-001",
                  insumoDescripcion: "Cemento Portland",
                  insumoUnidad: "kg",
                  cantidad: "2.000000",
                  rendimiento: "0.500000",
                },
                { insumoCodigo: "MAT-002", cantidad: "1.000000" },
              ],
            },
          ],
        },
      });
    }),
  );
}

function renderDialogo(overrides: Partial<React.ComponentProps<typeof DialogoAgregarApu>> = {}) {
  const onOpenChange = vi.fn();
  const onCrearManualmente = vi.fn();
  const result = renderConProviders(
    <DialogoAgregarApu
      open
      onOpenChange={onOpenChange}
      onCrearManualmente={onCrearManualmente}
      presupuestoId={PRESUPUESTO_V2}
      proyectoId="0198c1a3-0000-7000-8000-000000000001"
      capitulos={presupuestoFixture.capitulos}
      {...overrides}
    />,
  );
  return { ...result, onOpenChange, onCrearManualmente };
}

beforeEach(() => {
  vi.clearAllMocks();
  instalarCatalogo();
});

describe("DialogoAgregarApu", () => {
  it("consulta la primera página, filtra fuentes independientemente y debounces la búsqueda", async () => {
    const peticiones = espiar();
    const { user } = renderDialogo();

    await screen.findByRole("button", { name: /Ver detalles de Hormigón estructural/ });
    let busquedas = peticiones.filter((p) => p.url.pathname.endsWith("/plantillas-apu/busqueda"));
    expect(busquedas).toHaveLength(1);
    expect(busquedas[0]?.url.searchParams.getAll("tipo")).toEqual(["SISTEMA", "PERSONAL"]);
    expect(busquedas[0]?.url.searchParams.get("page")).toBe("0");

    await user.click(screen.getByRole("checkbox", { name: "Incluir plantillas del sistema" }));
    await waitFor(() => {
      const request = ultima(peticiones, "GET", "/plantillas-apu/busqueda");
      expect(request?.url.searchParams.getAll("tipo")).toEqual(["PERSONAL"]);
    });

    await user.click(screen.getByRole("checkbox", { name: "Incluir plantillas personales" }));
    const totalSinFuentes = peticiones.length;
    await user.type(screen.getByRole("searchbox", { name: "Buscar plantillas" }), "hor");
    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(peticiones).toHaveLength(totalSinFuentes);
    expect(screen.getByText("Selecciona al menos una fuente.")).toBeInTheDocument();

    await user.click(screen.getByRole("checkbox", { name: "Incluir plantillas del sistema" }));
    const buscador = screen.getByRole("searchbox", { name: "Buscar plantillas" });
    await user.clear(buscador);
    await user.type(buscador, "hor");
    await waitFor(
      () => {
        busquedas = peticiones.filter(
          (p) =>
            p.url.pathname.endsWith("/plantillas-apu/busqueda") &&
            p.url.searchParams.get("q") === "hor",
        );
        expect(busquedas).toHaveLength(1);
      },
      { timeout: 800 },
    );
  });

  it("mantiene activa la fila al marcar y envía los checks en orden visual, sin sumar la activa", async () => {
    const peticiones = espiar();
    const { user, onOpenChange } = renderDialogo();

    const filaB = await screen.findByRole("button", { name: /Ver detalles de Acero de refuerzo/ });
    await user.click(filaB);
    expect(await screen.findByRole("heading", { name: "Acero de refuerzo" })).toBeInTheDocument();
    expect(screen.getByText("Cemento Portland (kg)")).toBeInTheDocument();
    expect(screen.getByText("MAT-002").closest("li")).toHaveTextContent(/^MAT-002Cantidad: 1/);

    const checkboxB = screen.getByRole("checkbox", { name: "Seleccionar Acero de refuerzo" });
    expect(filaB).not.toContainElement(checkboxB);
    expect(filaB.closest("li")).toContainElement(checkboxB);
    await user.click(checkboxB);
    await user.click(screen.getByRole("checkbox", { name: "Seleccionar Hormigón estructural" }));
    expect(filaB).toHaveAttribute("aria-current", "true");

    await user.click(screen.getByRole("button", { name: "Agregar plantillas" }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(
      peticiones.filter(
        (peticion) =>
          peticion.metodo === "POST" &&
          peticion.ruta.endsWith(`/presupuestos/${PRESUPUESTO_V2}/rubros/desde-plantillas`),
      ),
    ).toHaveLength(1);
    expect(
      ultima(peticiones, "POST", `/presupuestos/${PRESUPUESTO_V2}/rubros/desde-plantillas`)?.cuerpo,
    ).toEqual({
      plantillaIds: [PLANTILLA_APU_1, PLANTILLA_APU_2],
    });
  });

  it("dice cuántas van elegidas y deja verlas y quitarlas aunque la búsqueda no las muestre", async () => {
    const peticiones = espiar();
    const { user } = renderDialogo();
    expect(screen.getByRole("status")).toHaveTextContent("Entran con cantidad 1");

    await user.click(
      await screen.findByRole("checkbox", { name: "Seleccionar Hormigón estructural" }),
    );
    await user.click(screen.getByRole("checkbox", { name: "Seleccionar Acero de refuerzo" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "2 plantillas elegidas. Entrarán con cantidad 1",
    );

    await user.type(screen.getByRole("searchbox", { name: "Buscar plantillas" }), "acero");
    await waitFor(() =>
      expect(
        screen.queryByRole("checkbox", { name: "Seleccionar Hormigón estructural" }),
      ).not.toBeInTheDocument(),
    );
    const elegidas = screen.getByRole("list", { name: "Plantillas elegidas" });
    expect(within(elegidas).getByText("Hormigón estructural")).toBeInTheDocument();
    await user.click(within(elegidas).getByRole("button", { name: "Quitar Hormigón estructural" }));
    expect(screen.getByRole("status")).toHaveTextContent("1 plantilla elegida. Entrará");

    await user.click(screen.getByRole("button", { name: "Agregar plantillas" }));
    await waitFor(() =>
      expect(
        ultima(peticiones, "POST", `/presupuestos/${PRESUPUESTO_V2}/rubros/desde-plantillas`)
          ?.cuerpo,
      ).toEqual({ plantillaIds: [PLANTILLA_APU_2] }),
    );
  });

  it("sin capítulos no deja agregar y dice qué falta", async () => {
    const { user } = renderDialogo({ capitulos: [] });
    await user.click(
      await screen.findByRole("checkbox", { name: "Seleccionar Hormigón estructural" }),
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Este presupuesto no tiene capítulos. Crea uno para poder agregar APUs.",
    );
    expect(screen.getByRole("button", { name: "Agregar plantillas" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Crear manualmente" })).toBeDisabled();
  });

  it("usa solo la fila activa y preserva el capítulo contextual válido", async () => {
    const peticiones = espiar();
    const { user } = renderDialogo({ defaultCapituloId: CAPITULO_1_1 });

    await user.click(
      await screen.findByRole("button", { name: /Ver detalles de Hormigón estructural/ }),
    );
    expect(screen.getByRole("combobox", { name: "Capítulo de destino" })).toHaveTextContent(
      "1.1 · Instalación de campamento",
    );
    await user.click(screen.getByRole("button", { name: "Agregar plantillas" }));

    await waitFor(() =>
      expect(
        ultima(peticiones, "POST", `/presupuestos/${PRESUPUESTO_V2}/rubros/desde-plantillas`)
          ?.cuerpo,
      ).toEqual({ capituloId: CAPITULO_1_1, plantillaIds: [PLANTILLA_APU_1] }),
    );
  });

  it("mantiene diálogo y selección ante fallo atómico, y anuncia la plantilla", async () => {
    server.use(
      http.get(`${API}/plantillas-apu/busqueda`, () =>
        HttpResponse.json(
          pagina([{ ...plantillaA, id: PLANTILLA_LOTE_ERROR, nombre: "Plantilla conflictiva" }]),
        ),
      ),
      http.post(`${API}/presupuestos/:id/rubros/desde-plantillas`, () =>
        HttpResponse.json(
          {
            codigo: "no-encontrado",
            mensaje: "No se pudo aplicar la plantilla en la posición 1",
            detalles: { indice: 0, plantillaId: PLANTILLA_LOTE_ERROR },
          },
          { status: 404 },
        ),
      ),
    );
    const { user, onOpenChange } = renderDialogo();

    await user.click(
      await screen.findByRole("checkbox", { name: "Seleccionar Plantilla conflictiva" }),
    );
    await user.click(screen.getByRole("button", { name: "Agregar plantillas" }));

    const alerta = await screen.findByRole("alert");
    expect(alerta).toHaveTextContent("Plantilla conflictiva");
    expect(screen.getByRole("dialog", { name: "Agregar APU" })).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "Seleccionar Plantilla conflictiva" }),
    ).toBeChecked();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it("omite capituloId para Al final, agrupa advertencias y cierra solo tras éxito", async () => {
    server.use(
      http.post(`${API}/presupuestos/:id/rubros/desde-plantillas`, async ({ request }) => {
        const body = await request.json();
        return HttpResponse.json(
          {
            presupuesto: presupuestoFixture,
            resultados: [
              {
                plantillaId: PLANTILLA_APU_1,
                plantillaNombre: plantillaA.nombre,
                apuId: "018f8a40-0000-7000-8000-000000000099",
                codigo: "APU-099",
                advertencias: [
                  {
                    insumoCodigo: "MAT-001",
                    motivo: "insumo-con-codigo-derivado",
                    mensaje: "Se usó «Martillo» (h), a 5.10, con el código MAT-001 (2)",
                  },
                  {
                    insumoCodigo: "MAT-002",
                    motivo: "no-existe-en-base-proyecto",
                    mensaje: "Completar el precio",
                  },
                ],
              },
            ],
          },
          { status: body ? 201 : 500 },
        );
      }),
    );
    const peticiones = espiar();
    const { user, onOpenChange } = renderDialogo();

    await user.click(
      await screen.findByRole("button", { name: /Ver detalles de Hormigón estructural/ }),
    );
    await user.click(screen.getByRole("button", { name: "Agregar plantillas" }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(
      ultima(peticiones, "POST", `/presupuestos/${PRESUPUESTO_V2}/rubros/desde-plantillas`)?.cuerpo,
    ).toEqual({
      plantillaIds: [PLANTILLA_APU_1],
    });
    expect(toast.warning).toHaveBeenCalledWith(
      "Plantilla agregada al presupuesto",
      expect.objectContaining({ description: "Insumos: 1 sin precio · 1 con otro código" }),
    );
  });

  it("si varias plantillas traen advertencias, muestra un solo aviso", async () => {
    vi.mocked(toast.warning).mockClear();
    server.use(
      http.post(`${API}/presupuestos/:id/rubros/desde-plantillas`, () =>
        HttpResponse.json(
          {
            presupuesto: presupuestoFixture,
            resultados: [plantillaA, plantillaB].map(({ id, nombre }, i) => ({
              plantillaId: id,
              plantillaNombre: nombre,
              apuId: `018f8a40-0000-7000-8000-00000000009${i}`,
              codigo: `APU-09${i}`,
              advertencias: [
                {
                  insumoCodigo: `MAT-00${i}`,
                  motivo: "no-existe-en-base-proyecto",
                  mensaje: "Completar el precio",
                },
              ],
            })),
          },
          { status: 201 },
        ),
      ),
    );
    const { user, onOpenChange } = renderDialogo();

    await user.click(
      await screen.findByRole("checkbox", { name: "Seleccionar Hormigón estructural" }),
    );
    await user.click(screen.getByRole("checkbox", { name: "Seleccionar Acero de refuerzo" }));
    await user.click(screen.getByRole("button", { name: "Agregar plantillas" }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(toast.warning).toHaveBeenCalledOnce();
    expect(toast.warning).toHaveBeenCalledWith(
      "Plantillas agregadas al presupuesto",
      expect.objectContaining({ description: "Insumos: 2 sin precio" }),
    );
  });

  it("mantiene visibles las acciones del selector y del formulario manual", async () => {
    const { user, onCrearManualmente } = renderDialogo();

    expect(screen.getByRole("button", { name: "Crear manualmente" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Agregar plantillas" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeVisible();

    const filaA = await screen.findByRole("button", {
      name: /Ver detalles de Hormigón estructural/,
    });
    filaA.focus();
    await user.keyboard("{Enter}");
    await screen.findByRole("heading", { name: "Hormigón estructural" });

    await user.keyboard("{ArrowDown}");
    expect(
      screen.getByRole("button", { name: /Ver detalles de Acero de refuerzo/ }),
    ).toHaveAttribute("aria-current", "true");
    expect(
      screen.getByRole("checkbox", { name: "Seleccionar Acero de refuerzo" }),
    ).not.toBeChecked();

    filaA.focus();
    await user.keyboard(" ");
    expect(filaA).toHaveAttribute("aria-current", "true");
    const detalle = screen.getByRole("region", { name: "Detalle de plantilla" });
    expect(within(detalle).getByText("Materiales (O)")).toBeInTheDocument();
    expect(within(detalle).getByText("MAT-001")).toBeInTheDocument();
    expect(within(detalle).getByText(/Cantidad: 2.000000/)).toBeInTheDocument();
    expect(within(detalle).queryByText(/precio|subtotal|costo/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Crear manualmente" }));
    expect(onCrearManualmente).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Crear APU" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeVisible();
  });

  it("mantiene fijos los filtros y separa los scrolls de lista y detalle", async () => {
    renderDialogo();

    await screen.findByRole("button", { name: /Ver detalles de Hormigón estructural/ });

    const lista = screen.getByRole("region", { name: "Plantillas disponibles" });
    const detalle = screen.getByRole("region", { name: "Detalle de plantilla" });
    const cuerpo = lista.parentElement?.parentElement;

    expect(screen.getByRole("searchbox", { name: "Buscar plantillas" })).toBeVisible();
    expect(screen.getByRole("combobox", { name: "Capítulo de destino" })).toBeVisible();
    expect(cuerpo).toHaveClass("overflow-hidden");
    expect(cuerpo).not.toHaveClass("overflow-y-auto");
    expect(lista).toHaveClass("overflow-hidden");
    expect(within(lista).getByRole("list")).toBeInTheDocument();
    expect(detalle).toHaveClass("overflow-y-auto");
  });

  it("crea un capítulo desde el selector cuando el presupuesto está vacío", async () => {
    const peticiones = espiar();
    const nuevoCapitulo = {
      ...presupuestoFixture.capitulos[0]!,
      id: "0198c1a1-0000-7000-8000-000000000099",
      item: "1",
      descripcion: "Capítulo nuevo",
      subcapitulos: [],
      rubros: [],
    };
    server.use(
      http.post(`${API}/presupuestos/:id/capitulos`, async ({ request, params }) => {
        expect(params.id).toBe(PRESUPUESTO_V2);
        expect(await request.json()).toEqual({ descripcion: "Capítulo nuevo" });
        return HttpResponse.json({ ...presupuestoFixture, capitulos: [nuevoCapitulo] });
      }),
    );

    const { user } = renderDialogo({ capitulos: [] });
    await user.click(await screen.findByRole("button", { name: "Crear capítulo" }));

    const dialogo = await screen.findByRole("dialog", { name: "Crear capítulo" });
    await user.type(
      within(dialogo).getByRole("textbox", { name: "Nombre del capítulo" }),
      "Capítulo nuevo",
    );
    await user.click(within(dialogo).getByRole("button", { name: "Guardar" }));

    await waitFor(() => {
      expect(
        ultima(peticiones, "POST", `/presupuestos/${PRESUPUESTO_V2}/capitulos`)?.cuerpo,
      ).toEqual({ descripcion: "Capítulo nuevo" });
      expect(screen.queryByRole("dialog", { name: "Crear capítulo" })).not.toBeInTheDocument();
    });
    expect(screen.getByRole("dialog", { name: "Agregar APU" })).toBeInTheDocument();
  });

  it("dice de qué obra sale cada plantilla, en la lista y en el detalle", async () => {
    server.use(
      http.get(`${API}/plantillas-apu/busqueda`, () =>
        HttpResponse.json({
          items: bibliotecaFixture,
          total: 694,
          page: 0,
          size: 20,
          totalPaginas: 35,
        }),
      ),
      http.get(`${API}/plantillas-apu/:id`, () => HttpResponse.json(picadoCubiertasDetalle)),
    );
    const { user } = renderDialogo();

    expect(
      await screen.findByRole("checkbox", {
        name: "Seleccionar Desalojo de escombros (Centro Médico Tulcán)",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", {
        name: "Seleccionar Desalojo de escombros (Estancia académica UPEC)",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Página 1 de 35")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Ver detalles de Picado y retiro/ }));
    expect(
      await within(screen.getByRole("region", { name: "Detalle de plantilla" })).findByText(
        "De Cubiertas UPEC (LICO-UPEC-2026-004), APU 2",
      ),
    ).toBeInTheDocument();
  });
});
