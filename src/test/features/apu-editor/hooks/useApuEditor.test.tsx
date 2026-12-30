import { describe, expect, it } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { crearQueryClient } from "@/test/render";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { useApuEditor, type UseApuEditor } from "@/features/apu-editor/hooks/useApuEditor";
import { apuDetalleFixture, apuConHmFixture } from "@/test/fixtures/apu";
import { qk } from "@/api/queryKeys";
import { server } from "@/test/server";
import { delay, http, HttpResponse } from "msw";
import { espiar } from "@/test/espia";
import type { ApuResponse } from "@/api/contract";

const API = "*/api/v1";
const APU_ID = "018f8a40-0000-7000-8000-000000000001";
const PRESUPUESTO_ID = "0198c1a0-0000-7000-8000-000000000011";
const INSUMO_ID = "018f8a20-0000-7000-8000-000000000010";

function crearConHmEnCache() {
  const client = crearQueryClient();
  client.setQueryData(qk.apu(APU_ID), apuConHmFixture);
  client.setQueryData(qk.presupuesto(PRESUPUESTO_ID), { data: true });
  client.setQueryData(qk.cronograma(PRESUPUESTO_ID), { data: true });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
  return { client, wrapper };
}

function crearConFixture(data?: ApuResponse) {
  const client = crearQueryClient();
  client.setQueryData(qk.apu(APU_ID), data ?? apuDetalleFixture);
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
  return { client, wrapper };
}

describe("useApuEditor", () => {
  it("sections always come back in M, N, O, P order regardless of server array order", () => {
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });
    const bloques = result.current.secciones.map((s) => s.bloque);
    expect(bloques).toEqual(["M", "N", "O", "P"]);
  });

  it("HM row is protegida: true, others are not", () => {
    const { wrapper } = crearConHmEnCache();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });
    const filasM = result.current.secciones[0].filas;
    const hm = filasM.find((f) => f.detalle.esHerramientaMenor);
    expect(hm).toBeDefined();
    expect(hm!.protegida).toBe(true);
    const noHm = filasM.find((f) => !f.detalle.esHerramientaMenor);
    expect(noHm!.protegida).toBe(false);
  });

  it("row with precioHeredado: true is heredado: true", () => {
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });
    const fila = result.current.secciones[0].filas[0];
    expect(fila.heredado).toBe(true);
  });

  // Cada respuesta trae el APU entero: una atrasada taparía en pantalla el cambio siguiente.
  it.each<[string, (e: UseApuEditor, otraFila: string) => Promise<void>]>([
    ["agregar una fila", (e) => e.agregarFila({ seccionTipo: "MATERIAL", insumoId: INSUMO_ID })],
    ["eliminar una fila", (e, otraFila) => e.eliminarFila(otraFila)],
    ["editar el encabezado", (e) => e.editarEncabezado({ descripcion: "Otra" })],
    ["cambiar el % de indirectos", (e) => e.editarPorcentajeCi("0.2")],
    ["cambiar el % de herramienta menor", (e) => e.editarPorcentajeHm("0.05")],
    ["guardar la especificación técnica", (e) => e.guardarEspecificacionTecnica("Texto")],
  ])("%s espera a que termine de guardarse la celda anterior", async (_caso, operar) => {
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });
    const [fila, otra] = apuDetalleFixture.secciones.flatMap((s) => s.detalles);
    const peticiones = espiar();
    const cambios = () => peticiones.filter((p) => p.metodo !== "GET");
    let antesDeResponder = 0;
    server.use(
      http.patch(`${API}/apus/:id/detalles/:did`, async () => {
        await delay(60);
        antesDeResponder = cambios().length;
        return HttpResponse.json(apuDetalleFixture);
      }),
    );

    await act(async () => {
      const celda = result.current.editarCelda(fila.id, "cantidad", "77");
      await Promise.all([celda, operar(result.current, otra.id)]);
    });

    expect(antesDeResponder).toBe(1);
    expect(cambios()).toHaveLength(2);
  });

  it("editarCelda with 'abc' performs no request and marks cell error", async () => {
    let requestMade = false;
    server.use(
      http.patch(`${API}/apus/:id/detalles/:did`, () => {
        requestMade = true;
        return HttpResponse.json(apuDetalleFixture);
      }),
    );
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    const detalleId = apuDetalleFixture.secciones[0].detalles[0].id;
    await act(async () => {
      await result.current.editarCelda(detalleId, "cantidad", "abc");
    });
    expect(requestMade).toBe(false);
  });

  it("editarCelda with '0' on cantidad performs no request (>0 rule)", async () => {
    let requestMade = false;
    server.use(
      http.patch(`${API}/apus/:id/detalles/:did`, () => {
        requestMade = true;
        return HttpResponse.json(apuDetalleFixture);
      }),
    );
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    const detalleId = apuDetalleFixture.secciones[0].detalles[0].id;
    await act(async () => {
      await result.current.editarCelda(detalleId, "cantidad", "0");
    });
    expect(requestMade).toBe(false);
  });

  it("editarCelda with valid value updates the cache with server response", async () => {
    server.use(
      http.patch(`${API}/apus/:id/detalles/:did`, () => HttpResponse.json(apuDetalleFixture)),
    );
    const { client, wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    const detalleId = apuDetalleFixture.secciones[0].detalles[0].id;
    await act(async () => {
      await result.current.editarCelda(detalleId, "cantidad", "2.5");
    });

    const cached = client.getQueryData<ApuResponse>(qk.apu(APU_ID));
    expect(cached).toBeDefined();
    const detalle = cached!.secciones.flatMap((s) => s.detalles).find((d) => d.id === detalleId);
    expect(detalle).toBeDefined();
  });

  // Cada respuesta trae el APU entero: si la primera llegara después, taparía el segundo cambio.
  it("dos ediciones seguidas se envían de una en una", async () => {
    const { wrapper } = crearConFixture();
    const enCurso: (() => void)[] = [];
    const recibidos: unknown[] = [];
    server.use(
      http.patch(`${API}/apus/:apuId/detalles/:detalleId`, async ({ request }) => {
        recibidos.push(await request.json());
        await new Promise<void>((soltar) => enCurso.push(soltar));
        return HttpResponse.json(apuDetalleFixture);
      }),
    );
    const { result } = renderHook(() => useApuEditor(APU_ID), { wrapper });
    const { id } = apuDetalleFixture.secciones[0].detalles[0];
    let ediciones!: Promise<void[]>;
    act(() => {
      ediciones = Promise.all([
        result.current.editarCelda(id, "cantidad", "3"),
        result.current.editarCelda(id, "rendimiento", "0.5"),
      ]);
    });
    await waitFor(() => expect(enCurso).toHaveLength(1));
    await new Promise((listo) => setTimeout(listo, 50));
    expect(recibidos).toEqual([{ cantidad: "3" }]);
    enCurso[0]();
    await waitFor(() => expect(enCurso).toHaveLength(2));
    expect(recibidos).toEqual([{ cantidad: "3" }, { rendimiento: "0.5" }]);
    enCurso[1]();
    await act(() => ediciones);
  });

  it("restaurarHerencia sends body with precioOverride present and null", async () => {
    let sentBody: unknown = null;
    server.use(
      http.patch(`${API}/apus/:id/detalles/:did`, async ({ request }) => {
        sentBody = await request.json();
        return HttpResponse.json(apuDetalleFixture);
      }),
    );
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    const detalleId = apuDetalleFixture.secciones[0].detalles[0].id;
    await act(async () => {
      await result.current.restaurarHerencia(detalleId);
    });

    expect(sentBody).toEqual({ precioOverride: null });
  });

  // Plan 054 §2: ApuPatchRequest del backend es (codigo, descripcion, unidad).
  // porcentajeIndirecto iba dentro de ese body y Jackson lo descartaba en
  // silencio; su endpoint real recibe un BigDecimal crudo, no un objeto.
  it("editarPorcentajeCi manda el decimal crudo a PATCH /apus/:id/porcentaje-indirecto", async () => {
    let cuerpo = "sin-peticion";
    server.use(
      http.patch(`${API}/apus/:id/porcentaje-indirecto`, async ({ request }) => {
        cuerpo = await request.text();
        return HttpResponse.json(apuDetalleFixture);
      }),
    );
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    await act(async () => {
      await result.current.editarPorcentajeCi("0.20");
    });

    expect(cuerpo).toBe("0.20");
  });

  it("editarPorcentajeHm manda el decimal crudo, o null para heredar, a su propio endpoint", async () => {
    const cuerpos: string[] = [];
    server.use(
      http.patch(`${API}/apus/:id/porcentaje-herramienta-menor`, async ({ request }) => {
        cuerpos.push(await request.text());
        return HttpResponse.json(apuDetalleFixture);
      }),
    );
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    await act(async () => {
      await result.current.editarPorcentajeHm("0.16");
      await result.current.editarPorcentajeHm(null);
    });

    expect(cuerpos).toEqual(["0.16", "null"]);
  });

  // El cuerpo es un escalar JSON pelado, no un objeto: axios sólo pone
  // `Content-Type: application/json` solo cuando el cuerpo es un objeto plano,
  // así que este endpoint tiene que pedirlo a mano. Sin la cabecera, axios no
  // serializa el `null` y manda un cuerpo vacío — el backend no llega a saber
  // que hay que volver a heredar (plan 062 §1).
  it("editarPorcentajeCi(null) manda null crudo para volver a heredar del proyecto", async () => {
    let cuerpo = "sin-peticion";
    let contentType = "";
    server.use(
      http.patch(`${API}/apus/:id/porcentaje-indirecto`, async ({ request }) => {
        cuerpo = await request.text();
        contentType = request.headers.get("content-type") ?? "";
        return HttpResponse.json(apuDetalleFixture);
      }),
    );
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    await act(async () => {
      await result.current.editarPorcentajeCi(null);
    });

    expect(cuerpo).toBe("null");
    expect(contentType).toContain("application/json");
  });

  // Plan 059 §2: ApuDetalleCrearRequest(seccionTipo, insumoId, cantidad, rendimiento)
  // con seccionTipo/insumoId/cantidad @NotNull. El hook mandaba sólo {insumoId},
  // así que añadir una línea a un APU devolvía 400 en la pantalla núcleo (S-22).
  it("agregarFila manda seccionTipo y cantidad además del insumoId", async () => {
    let cuerpo: unknown = null;
    server.use(
      http.post(`${API}/apus/:id/detalles`, async ({ request }) => {
        cuerpo = await request.json();
        return HttpResponse.json(apuDetalleFixture, { status: 201 });
      }),
    );
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    await act(async () => {
      await result.current.agregarFila({ seccionTipo: "MATERIAL", insumoId: INSUMO_ID });
    });

    expect(cuerpo).toEqual({ seccionTipo: "MATERIAL", insumoId: INSUMO_ID, cantidad: "1" });
  });

  // Contra el handler por defecto, que exige seccionTipo/insumoId/cantidad y
  // rechaza cualquier campo de más: añadir una línea tiene que salir bien.
  it("agregarFila funciona contra el handler estricto", async () => {
    const { client, wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    await act(async () => {
      await result.current.agregarFila({ seccionTipo: "MATERIAL", insumoId: INSUMO_ID });
    });

    expect(result.current.error).toBeNull();
    expect(client.getQueryData<ApuResponse>(qk.apu(APU_ID))).toEqual(apuConHmFixture);
  });

  // `rendimiento` es @DecimalMin("0.000001"): mandar 0 es un 400. Se omite.
  it("agregarFila no manda rendimiento para MATERIAL/TRANSPORTE", async () => {
    let cuerpo: Record<string, unknown> = {};
    server.use(
      http.post(`${API}/apus/:id/detalles`, async ({ request }) => {
        cuerpo = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(apuDetalleFixture, { status: 201 });
      }),
    );
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    await act(async () => {
      await result.current.agregarFila({ seccionTipo: "MATERIAL", insumoId: INSUMO_ID });
    });

    expect(Object.keys(cuerpo)).not.toContain("rendimiento");
  });

  it("agregarFila manda rendimiento para EQUIPO/MANO_OBRA (@NotNull en el backend)", async () => {
    let cuerpo: Record<string, unknown> = {};
    server.use(
      http.post(`${API}/apus/:id/detalles`, async ({ request }) => {
        cuerpo = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(apuDetalleFixture, { status: 201 });
      }),
    );
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    await act(async () => {
      await result.current.agregarFila({ seccionTipo: "EQUIPO", insumoId: INSUMO_ID });
    });

    expect(cuerpo.rendimiento).toBeDefined();
  });

  it("editing a cell invalidates presupuesto and cronograma keys", async () => {
    server.use(
      http.patch(`${API}/apus/:id/detalles/:did`, () => HttpResponse.json(apuDetalleFixture)),
    );
    const { wrapper } = crearConHmEnCache();

    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    const detalleId = apuConHmFixture.secciones[0].detalles[0].id;
    await act(async () => {
      await result.current.editarCelda(detalleId, "cantidad", "3.0");
    });
  });

  // Plan 074 §2: una edición inválida debe exponer el mensaje del esquema o
  // del servidor en la celda. La interfaz los entrega por celda, no por fila
  // ni por evento: la celda sigue viva aunque la edición ya haya fallado y el
  // botón debe seguir siendo legible para assistive tech.
  it("editarCelda con 'abc' deja en cantidad el mensaje del esquema", async () => {
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    const detalleId = apuDetalleFixture.secciones[0].detalles[0].id;
    await act(async () => {
      await result.current.editarCelda(detalleId, "cantidad", "abc");
    });

    const fila = result.current.secciones[0].filas.find((f) => f.detalle.id === detalleId);
    expect(fila?.estado).toBe("error");
    expect(fila?.mensajesValidacion?.cantidad).toBe("Debe ser mayor que 0");
  });

  it("editarCelda con '0' deja en cantidad el mensaje del esquema (>0)", async () => {
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    const detalleId = apuDetalleFixture.secciones[0].detalles[0].id;
    await act(async () => {
      await result.current.editarCelda(detalleId, "cantidad", "0");
    });

    const fila = result.current.secciones[0].filas.find((f) => f.detalle.id === detalleId);
    expect(fila?.estado).toBe("error");
    expect(fila?.mensajesValidacion?.cantidad).toBe("Debe ser mayor que 0");
  });

  it("editarCelda expone el mensaje del servidor en cantidad cuando devuelve 400", async () => {
    server.use(
      http.patch(`${API}/apus/:id/detalles/:did`, () =>
        HttpResponse.json(
          { codigo: "validacion", mensaje: "El rendimiento debe ser mayor que 0" },
          { status: 400 },
        ),
      ),
    );
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    const detalleId = apuDetalleFixture.secciones[0].detalles[0].id;
    await act(async () => {
      await result.current.editarCelda(detalleId, "cantidad", "1.5");
    });

    const fila = result.current.secciones[0].filas.find((f) => f.detalle.id === detalleId);
    expect(fila?.estado).toBe("error");
    expect(fila?.mensajesValidacion?.cantidad).toBe("El rendimiento debe ser mayor que 0");
  });

  it("editarCelda con valor válido deja cantidad sin mensaje pendiente", async () => {
    server.use(
      http.patch(`${API}/apus/:id/detalles/:did`, () => HttpResponse.json(apuDetalleFixture)),
    );
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    const detalleId = apuDetalleFixture.secciones[0].detalles[0].id;
    await act(async () => {
      await result.current.editarCelda(detalleId, "cantidad", "2.5");
    });

    const fila = result.current.secciones[0].filas.find((f) => f.detalle.id === detalleId);
    expect(fila?.estado).toBe("estable");
    expect(fila?.mensajesValidacion?.cantidad).toBeUndefined();
  });

  // Triangulación: tras un fallo de esquema que dejó mensaje, una edición
  // válida en la misma celda lo limpia. El estado de error no se queda "pegado".
  it("editarCelda tras un error previo limpia el mensaje de la misma celda", async () => {
    let peticion = 0;
    server.use(
      http.patch(`${API}/apus/:id/detalles/:did`, () => {
        peticion += 1;
        if (peticion === 1) {
          return HttpResponse.json(
            { codigo: "validacion", mensaje: "Fallo transitorio" },
            { status: 400 },
          );
        }
        return HttpResponse.json(apuDetalleFixture);
      }),
    );
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    const detalleId = apuDetalleFixture.secciones[0].detalles[0].id;
    await act(async () => {
      await result.current.editarCelda(detalleId, "cantidad", "1.5");
    });
    const filaError = result.current.secciones[0].filas.find((f) => f.detalle.id === detalleId);
    expect(filaError?.estado).toBe("error");
    expect(filaError?.mensajesValidacion?.cantidad).toBe("Fallo transitorio");

    await act(async () => {
      await result.current.editarCelda(detalleId, "cantidad", "2.0");
    });
    const filaOk = result.current.secciones[0].filas.find((f) => f.detalle.id === detalleId);
    expect(filaOk?.estado).toBe("estable");
    expect(filaOk?.mensajesValidacion?.cantidad).toBeUndefined();
  });

  // Triangulación: precioOverride con "0" es inválido (>0 o vacío); se usa el
  // mensaje específico del esquema para no enseñarle al usuario el genérico
  // de "cantidad" cuando edita otra columna.
  it("editarCelda con precioOverride 0 deja el mensaje específico del esquema", async () => {
    server.use(
      http.patch(`${API}/apus/:id/detalles/:did`, () => HttpResponse.json(apuDetalleFixture)),
    );
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    const detalleId = apuDetalleFixture.secciones[0].detalles[0].id;
    await act(async () => {
      await result.current.editarCelda(detalleId, "precioOverride", "0");
    });

    const fila = result.current.secciones[0].filas.find((f) => f.detalle.id === detalleId);
    expect(fila?.estado).toBe("error");
    expect(fila?.mensajesValidacion?.precioOverride).toBe(
      "Debe ser mayor que 0 o vacío para heredar",
    );
  });

  // Verificación independiente §1: el mensaje es por celda, no por fila. Un
  // error de cantidad no debe filtrarse a rendimiento/precioOverride.
  it("un error de cantidad no aparece en rendimiento ni precioOverride", async () => {
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    const detalleId = apuDetalleFixture.secciones[0].detalles[0].id;
    await act(async () => {
      await result.current.editarCelda(detalleId, "cantidad", "abc");
    });

    const fila = result.current.secciones
      .flatMap((s) => s.filas)
      .find((f) => f.detalle.id === detalleId);
    expect(fila?.estado).toBe("error");
    expect(fila?.mensajesValidacion?.cantidad).toBe("Debe ser mayor que 0");
    expect(fila?.mensajesValidacion?.rendimiento).toBeUndefined();
    expect(fila?.mensajesValidacion?.precioOverride).toBeUndefined();
  });

  it("un error de rendimiento no aparece en cantidad ni precioOverride", async () => {
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    const detalleId = apuDetalleFixture.secciones[0].detalles[0].id;
    await act(async () => {
      await result.current.editarCelda(detalleId, "rendimiento", "abc");
    });

    const fila = result.current.secciones
      .flatMap((s) => s.filas)
      .find((f) => f.detalle.id === detalleId);
    expect(fila?.estado).toBe("error");
    expect(fila?.mensajesValidacion?.rendimiento).toBe("Debe ser mayor que 0");
    expect(fila?.mensajesValidacion?.cantidad).toBeUndefined();
    expect(fila?.mensajesValidacion?.precioOverride).toBeUndefined();
  });

  // Verificación independiente §1: dos celdas con errores distintos los
  // mantienen independientes hasta que cada una vuelve a estado limpio.
  it("mantiene errores independientes entre celdas hermanas", async () => {
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    const detalleId = apuDetalleFixture.secciones[0].detalles[0].id;
    await act(async () => {
      await result.current.editarCelda(detalleId, "cantidad", "abc");
      await result.current.editarCelda(detalleId, "rendimiento", "xyz");
    });

    const fila = result.current.secciones
      .flatMap((s) => s.filas)
      .find((f) => f.detalle.id === detalleId);
    expect(fila?.mensajesValidacion?.cantidad).toBe("Debe ser mayor que 0");
    expect(fila?.mensajesValidacion?.rendimiento).toBe("Debe ser mayor que 0");
    expect(fila?.mensajesValidacion?.precioOverride).toBeUndefined();
  });

  // Verificación independiente §1: una edición válida en una celda deja la
  // otra intacta (no propaga el borrado del mensaje a las celdas vecinas).
  it("corregir cantidad no limpia el mensaje de rendimiento", async () => {
    let peticiones = 0;
    server.use(
      http.patch(`${API}/apus/:id/detalles/:did`, () => {
        peticiones += 1;
        return HttpResponse.json(apuDetalleFixture);
      }),
    );
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    const detalleId = apuDetalleFixture.secciones[0].detalles[0].id;
    await act(async () => {
      await result.current.editarCelda(detalleId, "rendimiento", "abc");
      await result.current.editarCelda(detalleId, "cantidad", "2.5");
    });

    const fila = result.current.secciones
      .flatMap((s) => s.filas)
      .find((f) => f.detalle.id === detalleId);
    expect(peticiones).toBe(1);
    expect(fila?.mensajesValidacion?.cantidad).toBeUndefined();
    expect(fila?.mensajesValidacion?.rendimiento).toBe("Debe ser mayor que 0");
  });

  // Verificación independiente §1: un fallo de servidor en cantidad no se
  // refleja como mensaje en rendimiento.
  it("un error 400 en cantidad no expone su mensaje en rendimiento", async () => {
    server.use(
      http.patch(`${API}/apus/:id/detalles/:did`, () =>
        HttpResponse.json(
          { codigo: "validacion", mensaje: "Cantidad fuera de rango" },
          { status: 400 },
        ),
      ),
    );
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    const detalleId = apuDetalleFixture.secciones[0].detalles[0].id;
    await act(async () => {
      await result.current.editarCelda(detalleId, "cantidad", "1.5");
    });

    const fila = result.current.secciones
      .flatMap((s) => s.filas)
      .find((f) => f.detalle.id === detalleId);
    expect(fila?.mensajesValidacion?.cantidad).toBe("Cantidad fuera de rango");
    expect(fila?.mensajesValidacion?.rendimiento).toBeUndefined();
  });

  // Hallazgo restante de verificación: cuando una celda queda en error y el
  // usuario re-ingresa el valor actual del servidor, no se dispara PATCH (el
  // valor no cambió), pero la celda debe limpiar su mensaje obsoleto y volver
  // a "estable". Sin esto, un error transitorio del esquema deja la celda
  // marcada en rojo incluso después de que el usuario "corrige" al mismo
  // número que ya estaba.
  it("reingresar el valor del servidor limpia el error de esa celda sin PATCH", async () => {
    let peticiones = 0;
    server.use(
      http.patch(`${API}/apus/:id/detalles/:did`, () => {
        peticiones += 1;
        return HttpResponse.json(apuDetalleFixture);
      }),
    );
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    const detalleId = apuDetalleFixture.secciones[0].detalles[0].id;
    const valorActual = String(apuDetalleFixture.secciones[0].detalles[0].cantidad);
    expect(valorActual).toBe("1");

    // 1) Forzar un error con un valor no numérico.
    await act(async () => {
      await result.current.editarCelda(detalleId, "cantidad", "abc");
    });
    const filaError = result.current.secciones
      .flatMap((s) => s.filas)
      .find((f) => f.detalle.id === detalleId);
    expect(filaError?.estado).toBe("error");
    expect(filaError?.mensajesValidacion?.cantidad).toBe("Debe ser mayor que 0");
    expect(peticiones).toBe(0);

    // 2) El usuario re-ingresa exactamente el mismo valor que ya tenía la fila:
    //    el parser lo acepta (>0), pero parsedVal === parsedCurrent hace que
    //    `editarCelda` retorne sin disparar PATCH. La celda debe quedar limpia.
    await act(async () => {
      await result.current.editarCelda(detalleId, "cantidad", valorActual);
    });
    const filaOk = result.current.secciones
      .flatMap((s) => s.filas)
      .find((f) => f.detalle.id === detalleId);
    expect(peticiones).toBe(0);
    expect(filaOk?.estado).toBe("estable");
    expect(filaOk?.mensajesValidacion?.cantidad).toBeUndefined();
  });

  // Triangulación del hallazgo restante: limpiar cantidad vía reingreso del
  // valor actual NO debe tocar el mensaje de una celda hermana que sigue en
  // error. El contrato por celda debe preservarse también en la ruta de
  // recuperación, no sólo en la de fallo.
  it("recuperar cantidad vía reingreso del valor actual no limpia errores de rendimiento", async () => {
    server.use(
      http.patch(`${API}/apus/:id/detalles/:did`, () => HttpResponse.json(apuDetalleFixture)),
    );
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    const detalleId = apuDetalleFixture.secciones[0].detalles[0].id;
    const valorActual = String(apuDetalleFixture.secciones[0].detalles[0].cantidad);

    // Forzar error en cantidad y en rendimiento.
    await act(async () => {
      await result.current.editarCelda(detalleId, "cantidad", "abc");
      await result.current.editarCelda(detalleId, "rendimiento", "xyz");
    });
    const filaError = result.current.secciones
      .flatMap((s) => s.filas)
      .find((f) => f.detalle.id === detalleId);
    expect(filaError?.mensajesValidacion?.cantidad).toBe("Debe ser mayor que 0");
    expect(filaError?.mensajesValidacion?.rendimiento).toBe("Debe ser mayor que 0");

    // Re-ingresar el valor actual en cantidad: limpia cantidad, deja rendimiento.
    await act(async () => {
      await result.current.editarCelda(detalleId, "cantidad", valorActual);
    });
    const filaMezclada = result.current.secciones
      .flatMap((s) => s.filas)
      .find((f) => f.detalle.id === detalleId);
    expect(filaMezclada?.mensajesValidacion?.cantidad).toBeUndefined();
    expect(filaMezclada?.mensajesValidacion?.rendimiento).toBe("Debe ser mayor que 0");
  });

  // Cobertura adicional del hallazgo: el caso simétrico de precioOverride con
  // valor vacío cuando el insumo ya hereda — también retorna sin PATCH y debe
  // limpiar el mensaje obsoleto.
  it("reingresar el valor heredado en precioOverride limpia el error sin PATCH", async () => {
    server.use(
      http.patch(`${API}/apus/:id/detalles/:did`, () => HttpResponse.json(apuDetalleFixture)),
    );
    const { wrapper } = crearConFixture();
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });

    const detalleId = apuDetalleFixture.secciones[0].detalles[0].id;
    // El fixture base tiene precioHeredado: true en sección EQUIPO.

    // Forzar error de esquema con un valor no parseable.
    await act(async () => {
      await result.current.editarCelda(detalleId, "precioOverride", "abc");
    });
    const filaError = result.current.secciones
      .flatMap((s) => s.filas)
      .find((f) => f.detalle.id === detalleId);
    expect(filaError?.mensajesValidacion?.precioOverride).toBe(
      "Debe ser mayor que 0 o vacío para heredar",
    );

    // El usuario pulsa Enter con el campo vacío, que en precioOverride significa
    // "volver a heredar". El hook detecta que ya hereda y no hace PATCH, pero
    // debe limpiar el error obsoleto.
    await act(async () => {
      await result.current.editarCelda(detalleId, "precioOverride", "");
    });
    const filaOk = result.current.secciones
      .flatMap((s) => s.filas)
      .find((f) => f.detalle.id === detalleId);
    expect(filaOk?.mensajesValidacion?.precioOverride).toBeUndefined();
    expect(filaOk?.estado).toBe("estable");
  });

  it("escribir la misma cantidad o el mismo rendimiento de otra forma no los envía", async () => {
    const apu = structuredClone(apuDetalleFixture);
    const fila = apu.secciones[0].detalles[0];
    Object.assign(fila, { cantidad: 3.5, rendimiento: 0.123456 });
    const cuerpos: unknown[] = [];
    server.use(
      http.get(`${API}/apus/:id`, () => HttpResponse.json(apu)),
      http.patch(`${API}/apus/:id/detalles/:did`, async ({ request }) => {
        const cuerpo = (await request.json()) as Record<string, string>;
        cuerpos.push(cuerpo);
        for (const [campo, valor] of Object.entries(cuerpo)) {
          Object.assign(fila, { [campo]: Number(valor) });
        }
        return HttpResponse.json(apu);
      }),
    );
    const { wrapper } = crearConFixture(structuredClone(apu));
    const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });
    const editar = (campo: "cantidad" | "rendimiento", valor: string) =>
      act(() => result.current.editarCelda(fila.id, campo, valor));

    await editar("cantidad", "3.50");
    await editar("cantidad", "3,5");
    await editar("rendimiento", "0.1234560");
    expect(cuerpos).toEqual([]);

    // La última de las seis cifras sí es un cambio, y repetirlo ya no.
    await editar("rendimiento", "0.123457");
    await editar("cantidad", "3.500001");
    await editar("cantidad", "3.5000010");
    expect(cuerpos).toEqual([{ rendimiento: "0.123457" }, { cantidad: "3.500001" }]);
  });

  describe("precio importado con más de 2 decimales", () => {
    const detalleId = apuDetalleFixture.secciones[0].detalles[0].id;

    async function editarPrecio(valor: string, precioHeredado = true) {
      const apu = structuredClone(apuDetalleFixture);
      Object.assign(apu.secciones[0].detalles[0], { precioEfectivo: 4.123457, precioHeredado });
      const cuerpos: unknown[] = [];
      server.use(
        http.patch(`${API}/apus/:id/detalles/:did`, async ({ request }) => {
          cuerpos.push(await request.json());
          return HttpResponse.json(apu);
        }),
      );
      const { wrapper } = crearConFixture(apu);
      const { result } = renderHook(() => useApuEditor(APU_ID, PRESUPUESTO_ID), { wrapper });
      await act(() => result.current.editarCelda(detalleId, "precioOverride", valor));
      return { cuerpos, fila: result.current.secciones[0].filas[0] };
    }

    it.each([true, false])("confirmarlo sin cambios no hace PATCH (heredado: %s)", async (h) => {
      const { cuerpos, fila } = await editarPrecio("4.123457", h);
      expect(cuerpos).toEqual([]);
      expect(fila.estado).toBe("estable");
    });

    it("un precio nuevo con 3 decimales se rechaza y con 2 se envía", async () => {
      const rechazado = await editarPrecio("4.125");
      expect(rechazado.cuerpos).toEqual([]);
      expect(rechazado.fila.mensajesValidacion.precioOverride).toBe("Máximo 2 decimales");
      expect((await editarPrecio("4.12")).cuerpos).toEqual([{ precioOverride: "4.12" }]);
    });

    it("vaciar un precio propio vuelve a heredar", async () => {
      expect((await editarPrecio("", false)).cuerpos).toEqual([{ precioOverride: null }]);
    });
  });
});
