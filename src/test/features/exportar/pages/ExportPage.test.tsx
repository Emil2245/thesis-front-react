import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { API_BASE_URL } from "@/lib/env";
import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { renderConProviders } from "@/test/render";
import { server } from "@/test/server";
import { espiar, ultima } from "@/test/espia";
import { Route, Routes } from "react-router-dom";
import { useSesionStore } from "@/features/auth/sesion";
import { usuarioFixture } from "@/test/fixtures/auth";
import { PRESUPUESTO_V1, PRESUPUESTO_V2, validacionFixture } from "@/test/fixtures/presupuesto";
import {
  cronogramaFixture,
  preflightBloqueadoFixture,
  preflightConWarningFixture,
} from "@/test/fixtures/cronograma";
import type { CronogramaExportPreflightResponse, DocumentoPreflightResponse } from "@/api/contract";
import { qk } from "@/api/queryKeys";
import { ExportPage } from "@/features/exportar/pages/ExportPage";
import { toast } from "sonner";

const API = "*/api/v1";
const PRESUPUESTO = "0198c1a0-0000-7000-8000-000000000011";

beforeEach(() => {
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  useSesionStore.setState({ usuario: usuarioFixture, cargando: false });
  server.use(
    http.post(`${API}/documentos/:documento/:id/exportaciones`, () =>
      HttpResponse.json({
        operationId: PRESUPUESTO,
        downloadUrl: `/api/v1/documentos/descargas/${"a".repeat(43)}`,
        expiresAt: "2026-01-01T00:05:00Z",
        objectExpiresAt: "2026-01-02T00:00:00Z",
        filename: "documento.pdf",
        mediaType: "application/pdf",
        sizeBytes: 1,
        sha256: `${"a".repeat(43)}=`,
        warnings: [],
      }),
    ),
    http.get(`${API}/documentos/:documento/:id/preflight`, ({ params, request }) => {
      if (params.documento !== "presupuesto" && params.documento !== "apus") return;
      expect([PRESUPUESTO_V1, PRESUPUESTO_V2]).toContain(params.id);
      const query = new URL(request.url).searchParams;
      const formato = query.get("formato");
      expect(["xlsx", "pdf"]).toContain(formato);
      const opciones =
        params.documento === "presupuesto" && formato === "pdf"
          ? { orientacion: query.get("orientacion") ?? "vertical" }
          : params.documento === "apus" && formato === "xlsx"
            ? { layout: query.get("layout") ?? "pestanas" }
            : {};
      expect([...query.entries()].sort()).toEqual(Object.entries({ formato, ...opciones }).sort());
      return HttpResponse.json({
        presupuestoId: params.id,
        version: 1,
        documento: params.documento,
        formato,
        opciones,
        exportable: true,
        bloqueos: [],
        warnings: [],
      });
    }),
  );
});

afterEach(() => vi.restoreAllMocks());

async function setup({
  exportable = false,
  preflight,
  presupuestoId = PRESUPUESTO,
}: {
  exportable?: boolean;
  preflight?: CronogramaExportPreflightResponse;
  presupuestoId?: string;
} = {}) {
  if (preflight)
    server.use(
      http.get(`${API}/documentos/cronograma/:id/preflight`, () => HttpResponse.json(preflight)),
    );
  if (exportable)
    server.use(
      http.get(`${API}/presupuestos/:id/validacion`, () =>
        HttpResponse.json({
          ...validacionFixture,
          exportable: true,
          itemsPuCero: [],
          itemsCantidadCero: [],
          itemsSinActividad: [],
          itemsConFilasPendientes: [],
        }),
      ),
    );
  const result = renderConProviders(
    <Routes>
      <Route path="/proyectos/:id/documentos" element={<ExportPage />} />
    </Routes>,
    {
      ruta: `/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001/documentos?v=${presupuestoId}`,
    },
  );
  await waitFor(() => expect(screen.getByText("Exportar")).toBeInTheDocument());
  return { user: result.user, client: result.client };
}

// Preservar ET/cronograma al incorporar los documentos presupuestarios reales.
describe("ExportPage", () => {
  it("muestra el título y subtítulo", async () => {
    await setup();
    expect(screen.getByText("Exportar")).toBeInTheDocument();
    expect(screen.getByText(/descarga documentos/i)).toBeInTheDocument();
  });

  // H-4.2: el servidor bloquea la exportación; la página debe decir por qué rubro.
  it("nombra los rubros con filas de APU sin insumo y con precio 0", async () => {
    server.use(
      http.get(`${API}/presupuestos/:id/validacion`, () =>
        HttpResponse.json({
          ...validacionFixture,
          itemsPuCero: [],
          itemsCantidadCero: [],
          itemsSinActividad: [],
        }),
      ),
    );
    await setup();
    expect(
      await screen.findByText(/1 rubro con filas del APU sin insumo y con precio 0/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/1\.1\.1/)).toBeInTheDocument();
  });

  // Una copia de «solo estructura»: todos los rubros sin cantidad, sin cronograma, y los mismos
  // rubros otra vez en el control previo de cada documento. Salían seis listas enteras.
  const sinCantidades = (n: number) => {
    const rubros = Array.from({ length: n }, (_, i) => ({
      id: `0198c1a0-0000-7000-8000-${String(i + 1).padStart(12, "0")}`,
      item: `1.${i + 1}`,
      codigo: `R-${i + 1}`,
      descripcion: `Rubro ${i + 1}`,
    })).toSorted((a, b) => (a.item < b.item ? -1 : 1)); // El servidor ordena como texto.
    server.use(
      http.get(`${API}/presupuestos/:id/validacion`, () =>
        HttpResponse.json({
          exportable: false,
          itemsPuCero: [],
          itemsCantidadCero: rubros,
          itemsSinActividad: rubros,
          itemsConFilasPendientes: [],
        }),
      ),
      http.get(`${API}/documentos/:documento/:id/preflight`, ({ params, request }) => {
        const documento = String(params.documento);
        if (documento === "cronograma") return;
        const { formato, ...opciones } = Object.fromEntries(new URL(request.url).searchParams);
        return HttpResponse.json({
          presupuestoId: params.id,
          version: 1,
          documento,
          formato,
          opciones,
          exportable: false,
          bloqueos: [
            {
              codigo: "presupuesto-cantidad-cero",
              mensaje: "Existen rubros con cantidad cero (P-32)",
              rubros,
            },
          ],
          warnings: [],
        });
      }),
    );
  };

  it("sin cantidades ni cronograma, lista los rubros una vez y enlaza a donde se arregla", async () => {
    sinCantidades(818);
    server.use(
      http.get(`${API}/presupuestos/:id/cronograma`, () =>
        HttpResponse.json(
          { codigo: "no-encontrado", mensaje: "Cronograma no encontrado" },
          { status: 404 },
        ),
      ),
    );
    const peticiones = espiar();
    await setup({ presupuestoId: PRESUPUESTO_V1 });

    expect(await screen.findByText(/818 rubros con cantidad cero/)).toBeInTheDocument();
    expect(screen.getAllByText(/— Rubro \d+$/).map((li) => li.textContent)).toEqual(
      Array.from({ length: 10 }, (_, i) => `1.${i + 1} — Rubro ${i + 1}`),
    );
    expect(screen.getByText("y 808 más")).toBeInTheDocument();
    expect(
      await screen.findAllByText("Para descargar, completa lo que falta arriba."),
    ).toHaveLength(2);
    expect(screen.queryByText(/P-32/)).not.toBeInTheDocument();
    expect(screen.queryByText(/sin actividad/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Poner las cantidades" })).toHaveAttribute(
      "href",
      `/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001/presupuesto?v=${PRESUPUESTO_V1}`,
    );
    // El cronograma: apagado, con el motivo a la vista y sin pedir un control previo que daría 404.
    expect(screen.getByText(/todavía no tiene cronograma/)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Crear el cronograma" })).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Descargar cronograma" })).toBeDisabled();
    expect(
      ultima(peticiones, "GET", `/documentos/cronograma/${PRESUPUESTO_V1}/preflight`),
    ).toBeUndefined();
  });

  it("un rubro con dos motivos sale una sola vez, con los dos", async () => {
    sinCantidades(1);
    server.use(
      http.get(`${API}/presupuestos/:id/cronograma`, () => HttpResponse.json(cronogramaFixture)),
    );
    await setup();
    expect(await screen.findByText(/— Rubro 1/)).toHaveTextContent(
      "1.1 — Rubro 1 (cantidad cero; sin actividad en el cronograma)",
    );
    expect(screen.getByText(/1 rubro sin actividad en el cronograma/)).toBeInTheDocument();
  });

  // Los documentos anteriores continúan disponibles con sus propios gates.
  it("ofrece la especificación técnica en DOCX y el cronograma valorizado", async () => {
    await setup();
    expect(screen.getByText(/especificaciones técnicas/i)).toBeInTheDocument();
    expect(screen.getByText(/cronograma valorizado/i)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /descargar/i })).toHaveLength(4);
  });

  it("ofrece presupuesto y APUs sin anunciar capacidades inexistentes", async () => {
    await setup();
    expect(screen.getByRole("button", { name: "Descargar presupuesto" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Descargar APUs" })).toBeInTheDocument();
    expect(screen.queryByText(/todavía no existe en el servidor/i)).not.toBeInTheDocument();
    // El cronograma sí existe desde `5673615`: el aviso no puede seguir
    // diciendo lo contrario de lo que la propia pantalla ofrece.
    expect(screen.queryByText(/del cronograma todavía no existe/i)).not.toBeInTheDocument();
  });

  it("deshabilita la descarga cuando el presupuesto no es exportable", async () => {
    await setup();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /^descargar$/i })).toBeDisabled(),
    );
  });

  it("muestra alerta de validación cuando hay problemas", async () => {
    await setup();
    await waitFor(() => {
      expect(screen.getByText(/no puede exportarse/i)).toBeInTheDocument();
    });
  });

  it("solicita ET por POST y navega al ticket únicamente al pulsar", async () => {
    const solicitudes: Array<{ body: unknown; key: string | null }> = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      expect(this.href).toBe(
        new URL(
          `/api/v1/documentos/descargas/${"a".repeat(43)}`,
          new URL(API_BASE_URL, window.location.origin).origin,
        ).href,
      );
    });
    server.use(
      http.post(
        `${API}/documentos/especificaciones-tecnicas/${PRESUPUESTO}/exportaciones`,
        async ({ request }) => {
          solicitudes.push({
            body: await request.json(),
            key: request.headers.get("Idempotency-Key"),
          });
          return HttpResponse.json({
            operationId: PRESUPUESTO,
            downloadUrl: `/api/v1/documentos/descargas/${"a".repeat(43)}`,
            expiresAt: "2026-01-01T00:05:00Z",
            objectExpiresAt: "2026-01-02T00:00:00Z",
            filename: "et.docx",
            mediaType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            sizeBytes: 1,
            sha256: `${"a".repeat(43)}=`,
            warnings: [],
          });
        },
      ),
    );
    const { user } = await setup({ exportable: true });
    const boton = await screen.findByRole("button", { name: /^descargar$/i });
    await waitFor(() => expect(boton).toBeEnabled());
    expect(solicitudes).toHaveLength(0);
    await user.click(boton);
    await waitFor(() => expect(solicitudes).toHaveLength(1));
    expect(solicitudes[0]).toEqual({
      body: { formato: "docx" },
      key: expect.stringMatching(
        /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      ),
    });
    expect(click).toHaveBeenCalledOnce();
    click.mockRestore();
  });

  it("muestra el motivo del 400 de la ET en lugar del genérico", async () => {
    const error = vi.spyOn(toast, "error");
    const motivo = "El presupuesto no contiene APUs con Especificaciones Técnicas para exportar";
    server.use(
      http.post(`${API}/documentos/especificaciones-tecnicas/${PRESUPUESTO}/exportaciones`, () =>
        HttpResponse.json({ codigo: "validacion", mensaje: motivo }, { status: 400 }),
      ),
    );
    const { user } = await setup({ exportable: true });
    const boton = await screen.findByRole("button", { name: /^descargar$/i });
    await waitFor(() => expect(boton).toBeEnabled());
    await user.click(boton);
    await waitFor(() => expect(error).toHaveBeenCalledWith(motivo));
    expect(error).not.toHaveBeenCalledWith("Error al descargar");
    error.mockRestore();
  });

  it("descarga la ET del endpoint real cuando el presupuesto es exportable", async () => {
    const peticiones = espiar();
    const { user } = await setup({ exportable: true });

    const boton = await screen.findByRole("button", { name: /^descargar$/i });
    await waitFor(() => expect(boton).toBeEnabled());
    await user.click(boton);

    await waitFor(() =>
      expect(
        ultima(
          peticiones,
          "POST",
          `/documentos/especificaciones-tecnicas/${PRESUPUESTO}/exportaciones`,
        ),
      ).toBeDefined(),
    );
  });

  // Desde el sidebar se llega sin `?v=` —nadie lo pone— y hasta el plan 097 la
  // página sacaba el id de `searchParams`, así que pedía la ET con el segmento
  // vacío y el backend devolvía 404. La versión la resuelve `useVersionActiva()`:
  // «versión (default vigente)» de S-35.
  it("descarga con el presupuesto de la versión vigente cuando la URL no trae ?v=", async () => {
    const peticiones = espiar();
    server.use(
      http.get(`${API}/presupuestos/:id/validacion`, () =>
        HttpResponse.json({
          ...validacionFixture,
          exportable: true,
          itemsPuCero: [],
          itemsCantidadCero: [],
          itemsSinActividad: [],
          itemsConFilasPendientes: [],
        }),
      ),
    );
    const { user } = renderConProviders(
      <Routes>
        <Route path="/proyectos/:id/documentos" element={<ExportPage />} />
      </Routes>,
      { ruta: "/proyectos/01927f4e-1a2b-7c3d-8e4f-000000000001/documentos" },
    );

    const boton = await screen.findByRole("button", { name: /^descargar$/i });
    await waitFor(() => expect(boton).toBeEnabled());
    await user.click(boton);

    // `PRESUPUESTO_V2` es la única versión con `esVigente: true` del handler de
    // `/proyectos/:id/presupuestos`.
    await waitFor(() =>
      expect(
        ultima(
          peticiones,
          "POST",
          `/documentos/especificaciones-tecnicas/${PRESUPUESTO_V2}/exportaciones`,
        ),
      ).toBeDefined(),
    );
    expect(ultima(peticiones, "GET", "/documentos/especificaciones-tecnicas/")).toBeUndefined();
  });
});

const rubroDocumento = {
  id: "0198c1a0-0000-7000-8000-000000000021",
  item: "1.1",
  codigo: "APU-001",
  descripcion: "Excavación del presupuesto",
};
const bloqueoDocumento = {
  codigo: "presupuesto-pu-cero",
  mensaje: "Existen rubros con precio unitario cero",
  rubros: [rubroDocumento],
};
const presupuestoPreflight: DocumentoPreflightResponse = {
  presupuestoId: PRESUPUESTO,
  version: 1,
  documento: "presupuesto",
  formato: "xlsx",
  opciones: {},
  exportable: false,
  bloqueos: [bloqueoDocumento],
  warnings: [],
};

async function seleccionar(
  user: Awaited<ReturnType<typeof setup>>["user"],
  label: string,
  option: string,
) {
  await user.click(screen.getByRole("combobox", { name: label }));
  await user.click(screen.getByRole("option", { name: option }));
}

describe("ExportPage — presupuesto/APUs", () => {
  it.each([
    ["presupuesto", "Descargar presupuesto", /^Presupuesto$/],
    ["apus", "Descargar APUs", /^APUs referenciados$/],
    ["cronograma", "Descargar cronograma", /^Cronograma valorizado$/],
  ])(
    "si falla la comprobación de %s, «Reintentar» la repite sin recargar",
    async (doc, nombre, titulo) => {
      let intentos = 0;
      server.use(
        http.get(`${API}/documentos/${doc}/:id/preflight`, () => {
          intentos += 1;
          if (intentos > 1) return; // el resto lo responde la simulación normal
          return HttpResponse.json(
            { codigo: "servidor", mensaje: "Error interno del servidor" },
            { status: 500 },
          );
        }),
      );
      const { user } = await setup();
      await user.click(await screen.findByRole("button", { name: "Reintentar" }));
      // El botón desaparece: el foco pasa al título de su documento, no al principio de la página.
      expect(document.activeElement).toHaveTextContent(titulo);

      await waitFor(() =>
        expect(screen.queryByText("Error interno del servidor")).not.toBeInTheDocument(),
      );
      await waitFor(() => expect(screen.getByRole("button", { name: nombre })).toBeEnabled());
      expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
      expect(intentos).toBe(2);
    },
  );

  it.each([
    [
      "el motivo del servidor",
      () =>
        HttpResponse.json(
          { codigo: "documentos-no-disponible", mensaje: "El servicio no está disponible" },
          { status: 503 },
        ),
      "El servicio no está disponible",
    ],
    [
      "el texto general si la respuesta no es del servidor de la aplicación",
      () => new HttpResponse("<html>Bad gateway</html>", { status: 502 }),
      "No se pudo descargar el documento. Inténtalo de nuevo.",
    ],
  ])("si falla la descarga, dice %s", async (_caso, responder, texto) => {
    server.use(http.post(`${API}/documentos/presupuesto/:id/exportaciones`, responder));
    const { user } = await setup();
    const boton = screen.getByRole("button", { name: "Descargar presupuesto" });
    await waitFor(() => expect(boton).toBeEnabled());
    await user.click(boton);
    expect(await screen.findByText(texto)).toBeInTheDocument();
  });

  it("reintenta explícitamente con la misma clave y no navega ante error", async () => {
    const claves: string[] = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    server.use(
      http.post(
        `${API}/documentos/presupuesto/${PRESUPUESTO}/exportaciones`,
        async ({ request }) => {
          expect(await request.json()).toEqual({ formato: "xlsx" });
          claves.push(request.headers.get("Idempotency-Key") ?? "");
          if (claves.length === 1)
            return HttpResponse.json(
              { codigo: "servidor", mensaje: "Error interno del servidor" },
              { status: 500 },
            );
          return HttpResponse.json({
            operationId: PRESUPUESTO,
            downloadUrl: `/api/v1/documentos/descargas/${"b".repeat(43)}`,
            expiresAt: "2026-01-01T00:05:00Z",
            objectExpiresAt: "2026-01-02T00:00:00Z",
            filename: "presupuesto.xlsx",
            mediaType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            sizeBytes: 1,
            sha256: `${"a".repeat(43)}=`,
            warnings: [],
          });
        },
      ),
    );
    const { user } = await setup();
    const boton = screen.getByRole("button", { name: "Descargar presupuesto" });
    await waitFor(() => expect(boton).toBeEnabled());
    await user.click(boton);
    await screen.findByText("Error interno del servidor");
    expect(click).not.toHaveBeenCalled();
    await user.click(boton);
    await waitFor(() => expect(click).toHaveBeenCalledOnce());
    expect(claves).toHaveLength(2);
    expect(claves[0]).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(claves[1]).toBe(claves[0]);
    click.mockRestore();
  });
  it("no descarga durante preflight pendiente ni con respuesta de otro contexto", async () => {
    let resolver!: () => void;
    const espera = new Promise<void>((resolve) => {
      resolver = resolve;
    });
    let solicitada = false;
    server.use(
      http.get(`${API}/documentos/presupuesto/${PRESUPUESTO}/preflight`, async ({ request }) => {
        expect([...new URL(request.url).searchParams.entries()]).toEqual([["formato", "xlsx"]]);
        solicitada = true;
        await espera;
        return HttpResponse.json({
          ...presupuestoPreflight,
          presupuestoId: PRESUPUESTO_V1,
          exportable: true,
          bloqueos: [],
        });
      }),
    );
    const peticiones = espiar();
    const { user } = await setup();
    const boton = screen.getByRole("button", { name: "Descargar presupuesto" });
    await waitFor(() => expect(solicitada).toBe(true));
    expect(boton).toBeDisabled();
    await user.click(boton);
    resolver();
    expect(
      await screen.findByText("No se pudo comprobar la exportación. Inténtalo de nuevo."),
    ).toBeInTheDocument();
    expect(boton).toBeDisabled();
    expect(ultima(peticiones, "GET", `/documentos/presupuesto/${PRESUPUESTO}`)).toBeUndefined();
  });
  it("bloquea por rubros pero stale solo avisa", async () => {
    // La validación llegó antes del cambio: el motivo lo da entonces el propio documento.
    server.use(
      http.get(`${API}/documentos/presupuesto/${PRESUPUESTO}/preflight`, ({ request }) => {
        expect([...new URL(request.url).searchParams.entries()]).toEqual([["formato", "xlsx"]]);
        return HttpResponse.json(presupuestoPreflight);
      }),
      http.get(`${API}/documentos/apus/${PRESUPUESTO}/preflight`, ({ request }) => {
        expect([...new URL(request.url).searchParams.entries()].sort()).toEqual([
          ["formato", "xlsx"],
          ["layout", "pestanas"],
        ]);
        return HttpResponse.json({
          ...presupuestoPreflight,
          documento: "apus",
          opciones: { layout: "pestanas" },
          exportable: true,
          bloqueos: [],
          warnings: [
            {
              codigo: "apu-stale",
              mensaje: "APUs desactualizados; puede continuar",
              rubros: [rubroDocumento],
            },
          ],
        });
      }),
    );
    await setup({ exportable: true });
    expect(await screen.findByText("Hay rubros con precio unitario cero.")).toBeInTheDocument();
    expect(screen.getAllByText(/1.1 — Excavación del presupuesto/).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Descargar presupuesto" })).toBeDisabled();
    expect(await screen.findByText("APUs desactualizados; puede continuar")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Descargar APUs" })).toBeEnabled(),
    );
  });

  it("dice que el cronograma está desactualizado con palabras de la pantalla", async () => {
    server.use(
      http.get(`${API}/documentos/presupuesto/:id/preflight`, ({ params }) =>
        HttpResponse.json({
          presupuestoId: params.id,
          version: 1,
          documento: "presupuesto",
          formato: "xlsx",
          opciones: {},
          exportable: true,
          bloqueos: [],
          warnings: [
            {
              codigo: "cronograma-desactualizado",
              mensaje:
                "El total o fingerprint del presupuesto cambió desde la última revisión explícita",
              rubros: [],
            },
          ],
        }),
      ),
    );
    await setup({ exportable: true });
    expect(await screen.findByText("Avisos de presupuesto")).toBeInTheDocument();
    expect(
      screen.getByText("El presupuesto cambió después de la última revisión del cronograma."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/fingerprint/)).not.toBeInTheDocument();
  });

  it("los avisos de decimales dicen la causa y dónde se cambia, y no bloquean", async () => {
    const warnings = ["decimales-por-regla", "decimales-por-insumos"].map((codigo) => ({
      codigo,
      mensaje: `interno ${codigo}`,
      rubros: [],
    }));
    server.use(
      http.get(`${API}/documentos/presupuesto/:id/preflight`, ({ params }) =>
        HttpResponse.json({
          ...presupuestoPreflight,
          presupuestoId: params.id,
          exportable: true,
          bloqueos: [],
          warnings,
        }),
      ),
      http.get(`${API}/documentos/apus/:id/preflight`, ({ params }) =>
        HttpResponse.json({
          ...presupuestoPreflight,
          presupuestoId: params.id,
          documento: "apus",
          opciones: { layout: "pestanas" },
          exportable: true,
          bloqueos: [],
          warnings,
        }),
      ),
    );
    await setup({ exportable: true });
    for (const nombre of ["presupuesto", "APUs"]) {
      const aviso = (await screen.findByText(`Avisos de ${nombre}`)).closest<HTMLElement>(
        "[data-slot=alert]",
      )!;
      expect(aviso).toHaveTextContent(/regla de redondeo.*Parámetros → Redondeo de los cálculos/);
      expect(aviso).toHaveTextContent(/precios de insumos con más de 2 decimales.*en Insumos/);
      expect(aviso).not.toHaveTextContent(/interno/);
      expect(within(aviso).queryByRole("list")).not.toBeInTheDocument();
      await waitFor(() =>
        expect(screen.getByRole("button", { name: `Descargar ${nombre}` })).toBeEnabled(),
      );
    }
  });

  it("descarga la versión histórica y elimina opciones incompatibles al cambiar formato", async () => {
    const peticiones = espiar();
    server.use(
      http.post(`${API}/documentos/apus/${PRESUPUESTO_V1}/exportaciones`, async ({ request }) => {
        expect(await request.json()).toEqual({ formato: "pdf" });
        return HttpResponse.json({
          operationId: PRESUPUESTO,
          downloadUrl: `/api/v1/documentos/descargas/${"a".repeat(43)}`,
          expiresAt: "2026-01-01T00:05:00Z",
          objectExpiresAt: "2026-01-02T00:00:00Z",
          filename: "apu.pdf",
          mediaType: "application/pdf",
          sizeBytes: 1,
          sha256: `${"a".repeat(43)}=`,
          warnings: [],
        });
      }),
    );
    const { user } = await setup({ presupuestoId: PRESUPUESTO_V1 });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Descargar APUs" })).toBeEnabled(),
    );
    await seleccionar(user, "Organización de APUs", "Apilado");
    await seleccionar(user, "Formato de APUs", "PDF (.pdf)");
    expect(
      screen.queryByRole("combobox", { name: "Organización de APUs" }),
    ).not.toBeInTheDocument();
    const boton = screen.getByRole("button", { name: "Descargar APUs" });
    await waitFor(() => expect(boton).toBeEnabled());
    await user.click(boton);
    await waitFor(() =>
      expect(
        ultima(peticiones, "POST", `/documentos/apus/${PRESUPUESTO_V1}/exportaciones`),
      ).toBeDefined(),
    );
    expect(ultima(peticiones, "GET", `/documentos/apus/${PRESUPUESTO_V2}`)).toBeUndefined();
    const pre = ultima(peticiones, "GET", `/documentos/apus/${PRESUPUESTO_V1}/preflight`);
    expect([...pre!.url.searchParams.entries()]).toEqual([["formato", "pdf"]]);
    await seleccionar(user, "Formato de APUs", "Excel (.xlsx)");
    expect(screen.getByRole("combobox", { name: "Organización de APUs" })).toHaveTextContent(
      "Pestañas",
    );
  });

  it("mantiene cerrado el gate tras 409 mientras refresca un éxito antiguo", async () => {
    let resolver!: () => void;
    const espera = new Promise<void>((resolve) => {
      resolver = resolve;
    });
    let descargas = 0;
    let preflights = 0;
    server.use(
      http.get(`${API}/documentos/presupuesto/${PRESUPUESTO}/preflight`, async ({ request }) => {
        expect([...new URL(request.url).searchParams.entries()]).toEqual([["formato", "xlsx"]]);
        preflights++;
        if (descargas) await espera;
        return HttpResponse.json(
          descargas
            ? presupuestoPreflight
            : {
                ...presupuestoPreflight,
                exportable: true,
                bloqueos: [],
              },
        );
      }),
      http.post(
        `${API}/documentos/presupuesto/${PRESUPUESTO}/exportaciones`,
        async ({ request }) => {
          expect(await request.json()).toEqual({ formato: "xlsx" });
          descargas++;
          return HttpResponse.json(presupuestoPreflight, { status: 409 });
        },
      ),
    );
    const { user } = await setup({ exportable: true });
    const boton = screen.getByRole("button", { name: "Descargar presupuesto" });
    await waitFor(() => expect(boton).toBeEnabled());
    await user.click(boton);
    await waitFor(() => expect(preflights).toBe(2));
    expect(await screen.findByText("Hay rubros con precio unitario cero.")).toBeInTheDocument();
    expect(screen.getByText("1.1 — Excavación del presupuesto")).toBeInTheDocument();
    expect(HTMLAnchorElement.prototype.click).not.toHaveBeenCalled();
    expect(boton).toBeDisabled();
    await user.click(boton);
    expect(descargas).toBe(1);
    resolver();
    expect(await screen.findByText("Hay rubros con precio unitario cero.")).toBeInTheDocument();
    await waitFor(() => expect(boton).toBeDisabled());
  });

  it("un 409 tardío invalida solo la key capturada y no bloquea el formato nuevo", async () => {
    let resolver!: () => void;
    let solicitada = false;
    const espera = new Promise<void>((resolve) => {
      resolver = resolve;
    });
    server.use(
      http.post(
        `${API}/documentos/presupuesto/${PRESUPUESTO}/exportaciones`,
        async ({ request }) => {
          expect(await request.json()).toEqual({ formato: "xlsx" });
          solicitada = true;
          await espera;
          return HttpResponse.json(presupuestoPreflight, { status: 409 });
        },
      ),
    );
    const { user, client } = await setup();
    const invalidar = vi.spyOn(client, "invalidateQueries");
    const boton = screen.getByRole("button", { name: "Descargar presupuesto" });
    await waitFor(() => expect(boton).toBeEnabled());
    await user.click(boton);
    await waitFor(() => expect(solicitada).toBe(true));
    await seleccionar(user, "Formato de presupuesto", "PDF (.pdf)");
    resolver();
    await waitFor(() =>
      expect(invalidar).toHaveBeenCalledWith({
        queryKey: qk.documentos.preflight(PRESUPUESTO, "presupuesto", "xlsx", {}),
        exact: true,
      }),
    );
    await waitFor(() => expect(boton).toBeEnabled());
    expect(screen.queryByText(bloqueoDocumento.mensaje)).not.toBeInTheDocument();
    expect(invalidar).not.toHaveBeenCalledWith({
      queryKey: qk.documentos.preflight(PRESUPUESTO, "presupuesto", "pdf", {
        orientacion: "vertical",
      }),
      exact: true,
    });
  });
});

// Plan 031 del backend: el preflight decide si la descarga va a salir, y con
// qué bloqueos si no. La pantalla los dice con sus propias palabras.
describe("ExportPage — cronograma valorizado", () => {
  it("ofrece papel solo PDF, descarga A3 histórica y limpia la opción al cambiar formato", async () => {
    const consultas: unknown[] = [];
    server.use(
      http.post(
        `${API}/documentos/cronograma/${PRESUPUESTO_V1}/exportaciones`,
        async ({ request }) => {
          const body = (await request.json()) as { formato: string };
          consultas.push(body);
          return HttpResponse.json({
            operationId: PRESUPUESTO,
            downloadUrl: `/api/v1/documentos/descargas/${"a".repeat(43)}`,
            expiresAt: "2026-01-01T00:05:00Z",
            objectExpiresAt: "2026-01-02T00:00:00Z",
            filename: "cronograma.pdf",
            mediaType:
              body.formato === "pdf"
                ? "application/pdf"
                : body.formato === "mspdi"
                  ? "application/xml"
                  : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            sizeBytes: 1,
            sha256: `${"a".repeat(43)}=`,
            warnings: [],
          });
        },
      ),
    );
    server.use(
      http.get(`${API}/presupuestos/${PRESUPUESTO_V1}/cronograma`, () =>
        HttpResponse.json({ ...cronogramaFixture, presupuestoId: PRESUPUESTO_V1 }),
      ),
    );
    const { user } = await setup({
      presupuestoId: PRESUPUESTO_V1,
      preflight: preflightConWarningFixture,
    });
    expect(
      screen.queryByRole("combobox", { name: "Papel del PDF de cronograma" }),
    ).not.toBeInTheDocument();
    await seleccionar(user, "Formato", "PDF (.pdf)");
    const papel = screen.getByRole("combobox", { name: "Papel del PDF de cronograma" });
    expect(papel).toHaveTextContent("A4");
    await seleccionar(user, "Papel del PDF de cronograma", "A3 horizontal");
    expect(
      await screen.findByText(/el presupuesto cambió después de la última revisión/i),
    ).toBeInTheDocument();
    const boton = screen.getByRole("button", { name: "Descargar cronograma" });
    await waitFor(() => expect(boton).toBeEnabled());
    await user.click(boton);
    await waitFor(() => expect(consultas).toEqual([{ formato: "pdf", papel: "a3" }]));
    await seleccionar(user, "Formato", "MS Project (.xml)");
    expect(
      screen.queryByRole("combobox", { name: "Papel del PDF de cronograma" }),
    ).not.toBeInTheDocument();
    await waitFor(() => expect(boton).toBeEnabled());
    await user.click(boton);
    await waitFor(() => expect(consultas[1]).toEqual({ formato: "mspdi" }));
    await seleccionar(user, "Formato", "Excel (.xlsx)");
    expect(
      screen.queryByRole("combobox", { name: "Papel del PDF de cronograma" }),
    ).not.toBeInTheDocument();
    await waitFor(() => expect(boton).toBeEnabled());
    await user.click(boton);
    await waitFor(() => expect(consultas[2]).toEqual({ formato: "xlsx" }));
    await seleccionar(user, "Formato", "PDF (.pdf)");
    expect(screen.getByRole("combobox", { name: "Papel del PDF de cronograma" })).toHaveTextContent(
      "A4",
    );
    await waitFor(() => expect(boton).toBeEnabled());
    await user.click(boton);
    await waitFor(() => expect(consultas[3]).toEqual({ formato: "pdf", papel: "a4" }));
  });

  it("elegir A3 no elimina los bloqueos del cronograma", async () => {
    const peticiones = espiar();
    const { user } = await setup({ preflight: preflightBloqueadoFixture });
    await seleccionar(user, "Formato", "PDF (.pdf)");
    await seleccionar(user, "Papel del PDF de cronograma", "A3 horizontal");
    expect(await screen.findByText("Hay rubros con precio unitario cero.")).toBeInTheDocument();
    const boton = screen.getByRole("button", { name: "Descargar cronograma" });
    await waitFor(() => expect(boton).toBeDisabled());
    await user.click(boton);
    expect(ultima(peticiones, "GET", `/documentos/cronograma/${PRESUPUESTO}`)).toBeUndefined();
  });

  it("ofrece los tres formatos que el backend genera", async () => {
    const { user } = await setup();

    await user.click(screen.getByRole("combobox", { name: "Formato" }));

    expect(screen.getByRole("option", { name: /xlsx/i })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /\.pdf/i })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /\.xml/i })).toBeInTheDocument();
  });

  // El `cronograma-desviacion` viene por actividad con un `detalle` genérico:
  // repetido no dice cuál falta, así que se nombra la actividad por su id.
  it("muestra cada bloqueo, nombra la actividad sin asignar y deshabilita la descarga", async () => {
    await setup({ preflight: preflightBloqueadoFixture });

    expect(await screen.findByText("Hay rubros con precio unitario cero.")).toBeInTheDocument();
    expect(await screen.findByText("Excavación a máquina")).toBeInTheDocument();
    expect(screen.getByText(/falta asignar en el cronograma 1 actividad/i)).toBeInTheDocument();
    expect(
      screen.queryByText("La actividad tiene desviación distinta de 0.0000"),
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /descargar cronograma/i })).toBeDisabled(),
    );
  });

  // Un warning avisa pero NO bloquea: tratarlo como bloqueo es el bug que este
  // test caza, y sin él no lo caza nadie.
  it("si no se puede comprobar, dice por qué y deja intentar la descarga", async () => {
    server.use(
      http.get(`${API}/documentos/cronograma/:id/preflight`, () =>
        HttpResponse.json(
          { codigo: "servidor", mensaje: "Error interno del servidor" },
          { status: 500 },
        ),
      ),
    );
    await setup();
    const aviso = await screen.findByText("No se pudo comprobar el cronograma");
    expect(aviso.closest("[role=alert]")).toHaveTextContent("Error interno del servidor");
    expect(screen.getByRole("button", { name: "Descargar cronograma" })).toBeEnabled();
  });

  it("un warning avisa sin deshabilitar la descarga", async () => {
    await setup({ exportable: true, preflight: preflightConWarningFixture });

    expect(
      await screen.findByText(/el presupuesto cambió después de la última revisión/i),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /descargar cronograma/i })).toBeEnabled(),
    );
  });

  it("al pulsar el botón pide /documentos/cronograma/{id}", async () => {
    const peticiones = espiar();
    const { user } = await setup({ exportable: true });

    const boton = await screen.findByRole("button", { name: /descargar cronograma/i });
    await waitFor(() => expect(boton).toBeEnabled());
    await user.click(boton);

    await waitFor(() =>
      expect(
        ultima(peticiones, "POST", `/documentos/cronograma/${PRESUPUESTO}/exportaciones`),
      ).toBeDefined(),
    );
  });
});
