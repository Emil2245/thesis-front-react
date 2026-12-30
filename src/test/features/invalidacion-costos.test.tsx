import type { ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { qk } from "@/api/queryKeys";
import { useApuEditor } from "@/features/apu-editor/hooks/useApuEditor";
import {
  useConfigurarCronograma,
  useCrearCronograma,
  useRevisarCronograma,
} from "@/features/cronograma/hooks/useCronograma";
import { destinoProyecto } from "@/features/insumos/destino";
import { useImportarCsv } from "@/features/insumos/hooks/useImportCsv";
import { useCopiarBase, useEditarInsumo } from "@/features/insumos/hooks/useInsumoMutaciones";
import { useCapituloMutaciones } from "@/features/presupuesto/hooks/useCapituloMutaciones";
import { useRubroMutaciones } from "@/features/presupuesto/hooks/useRubroMutaciones";
import { useActualizarParametros } from "@/features/proyectos/hooks/useParametros";
import { asDecimal } from "@/lib/decimal";
import { APU_1, apuDetalleFixture } from "@/test/fixtures/apu";
import { CRONOGRAMA_ID } from "@/test/fixtures/cronograma";
import { insumosFixture } from "@/test/fixtures/insumos";
import { CAPITULO_1_1, PRESUPUESTO_V2, RUBRO_1_1_1 } from "@/test/fixtures/presupuesto";
import { parametrosFixture, PROYECTO_1 } from "@/test/fixtures/proyectos";
import { crearQueryClient } from "@/test/render";

/** Consultas que muestran costos, totales o avances calculados por el servidor. */
const CLAVES = {
  apu: qk.apu(APU_1),
  calculo: qk.apuCalculo(APU_1),
  apus: qk.apus(PRESUPUESTO_V2),
  presupuesto: qk.presupuesto(PRESUPUESTO_V2),
  resumen: qk.presupuestoResumen(PRESUPUESTO_V2),
  validacion: qk.presupuestoValidacion(PRESUPUESTO_V2),
  cronograma: qk.cronograma(PRESUPUESTO_V2),
  vistas: qk.cronogramaVistas(CRONOGRAMA_ID),
  previaCronograma: qk.cronogramaExportPreflight(PRESUPUESTO_V2, "xlsx"),
  previaDocumento: qk.documentos.preflight(PRESUPUESTO_V2, "presupuesto", "xlsx", {}),
};
type Clave = keyof typeof CLAVES;
const TODAS = Object.keys(CLAVES) as Clave[];

async function anterioresTras<T>(hook: () => T, mutar: (actual: T) => Promise<unknown>) {
  const cliente = crearQueryClient();
  // Sin observadores, la caché de prueba (gcTime 0) borraría las consultas antes de mirarlas.
  cliente.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
  // El APU necesita datos reales: el editor busca la fila en la caché.
  for (const clave of TODAS) {
    cliente.setQueryData(CLAVES[clave], clave === "apu" ? apuDetalleFixture : { anterior: true });
  }
  const original = Object.fromEntries(
    TODAS.map((c) => [c, cliente.getQueryData(CLAVES[c])]),
  ) as Record<Clave, unknown>;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(hook, { wrapper });
  await waitFor(() => expect(result.current).toBeTruthy());
  await mutar(result.current);
  // Quedan anteriores las que ni se reemplazaron con la respuesta ni se marcaron para recargar.
  return TODAS.filter((c) => {
    const estado = cliente.getQueryState(CLAVES[c]);
    if (!estado) throw new Error(`La consulta ${c} ya no está en la caché`);
    return !estado.isInvalidated && estado.data === original[c];
  });
}

describe("lo que muestra costos se recarga cuando el servidor recalcula", () => {
  const insumo = {
    id: insumosFixture[0].id,
    body: { descripcion: "Cemento", unidad: "kg", precioUnitario: 13.9 },
  };

  it("editar un insumo del proyecto (H-8.2)", async () => {
    const pendientes = await anterioresTras(
      () => useEditarInsumo(destinoProyecto(PROYECTO_1)),
      (m) => m.mutateAsync(insumo),
    );
    expect(pendientes).toEqual([]);
  });

  it("importar insumos al proyecto (H-8.2)", async () => {
    const formData = new FormData();
    formData.append("archivo", new File(["codigo\n"], "insumos.csv"));
    const pendientes = await anterioresTras(
      () => useImportarCsv(destinoProyecto(PROYECTO_1)),
      (m) => m.mutateAsync({ formData }),
    );
    expect(pendientes).toEqual([]);
  });

  it("copiar una base al proyecto (H-8.2)", async () => {
    const pendientes = await anterioresTras(
      () => useCopiarBase(PROYECTO_1),
      (m) => m.mutateAsync({ fuenteTipo: "CENTRAL", baseId: insumosFixture[0].id }),
    );
    expect(pendientes).toEqual([]);
  });

  it("guardar los parámetros del proyecto (H-8.4)", async () => {
    const pendientes = await anterioresTras(
      () => useActualizarParametros(PROYECTO_1),
      (m) =>
        m.mutateAsync({
          porcentajeHerramientaMenor: 0.1,
          iva: parametrosFixture.iva,
        }),
    );
    expect(pendientes).toEqual([]);
  });

  it("cambiar la regla de redondeo recarga también los totales de las versiones", async () => {
    const cliente = crearQueryClient();
    cliente.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
    const claves = [...TODAS.map((c) => CLAVES[c]), qk.versiones(PROYECTO_1)];
    claves.forEach((clave) => cliente.setQueryData(clave, { anterior: true }));
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useActualizarParametros(PROYECTO_1), { wrapper });
    await result.current.mutateAsync({
      porcentajeHerramientaMenor: 0.05,
      iva: 0.12,
      reglaRedondeo: { ...parametrosFixture.reglaRedondeo, costoFila: 4 },
    });
    expect(claves.filter((clave) => !cliente.getQueryState(clave)?.isInvalidated)).toEqual([]);
  });

  it.each([
    [
      "una celda",
      (e: ReturnType<typeof useApuEditor>) =>
        e.editarCelda(apuDetalleFixture.secciones[0].detalles[0].id, "cantidad", "7.5"),
    ],
    [
      // El rubro sigue el código, la descripción y la unidad del APU (H-3.2).
      "el encabezado",
      (e: ReturnType<typeof useApuEditor>) => e.editarEncabezado({ descripcion: "Otra" }),
    ],
  ])("editar %s de un APU (H-8.4)", async (_caso, editar) => {
    const pendientes = await anterioresTras(() => useApuEditor(APU_1, PRESUPUESTO_V2), editar);
    expect(pendientes).toEqual([]);
  });

  it("cambiar la cantidad de un rubro (H-8.4)", async () => {
    const pendientes = await anterioresTras(
      () => useRubroMutaciones(PRESUPUESTO_V2),
      (m) =>
        m.actualizarCantidad.mutateAsync({
          capituloId: CAPITULO_1_1,
          rubroId: RUBRO_1_1_1,
          cantidad: asDecimal("5"),
        }),
    );
    // La cantidad del rubro no cambia el APU.
    expect(pendientes.filter((c) => c !== "apu" && c !== "calculo")).toEqual([]);
  });

  // En el workspace, la pestaña de especificación técnica está abierta junto al
  // presupuesto: recargarla borraría el texto que se está escribiendo.
  it("cambiar la cantidad de un rubro no recarga la especificación técnica", async () => {
    const cliente = crearQueryClient();
    cliente.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
    const clave = qk.apuEspecificacionWorkspace(PRESUPUESTO_V2, APU_1);
    cliente.setQueryData(clave, { apuId: APU_1, contenido: "texto" });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useRubroMutaciones(PRESUPUESTO_V2), { wrapper });
    await result.current.actualizarCantidad.mutateAsync({
      capituloId: CAPITULO_1_1,
      rubroId: RUBRO_1_1_1,
      cantidad: "5",
    });
    expect(cliente.getQueryState(clave)?.isInvalidated).toBe(false);
  });

  it("editar el encabezado del APU no recarga la especificación técnica", async () => {
    const cliente = crearQueryClient();
    cliente.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
    const clave = qk.apuEspecificacionWorkspace(PRESUPUESTO_V2, APU_1);
    cliente.setQueryData(qk.apu(APU_1), apuDetalleFixture);
    cliente.setQueryData(clave, { apuId: APU_1, contenido: "texto" });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useApuEditor(APU_1, PRESUPUESTO_V2), { wrapper });
    await result.current.editarEncabezado({ descripcion: "Otra" });
    expect(cliente.getQueryState(clave)?.isInvalidated).toBe(false);
  });

  it("eliminar un capítulo (H-8.4)", async () => {
    const pendientes = await anterioresTras(
      () => useCapituloMutaciones(PRESUPUESTO_V2),
      (m) => m.eliminar.mutateAsync(CAPITULO_1_1),
    );
    expect(pendientes.filter((c) => c !== "apu" && c !== "calculo")).toEqual([]);
  });

  it("marcar el cronograma como revisado quita el aviso de las tres descargas", async () => {
    const pendientes = await anterioresTras(
      () => useRevisarCronograma(CRONOGRAMA_ID, PRESUPUESTO_V2),
      (m) => m.mutateAsync(),
    );
    expect(pendientes).not.toContain("previaCronograma");
    expect(pendientes).not.toContain("previaDocumento");
  });

  it("cambiar el plazo del cronograma renueva la comprobación previa de las descargas", async () => {
    const pendientes = await anterioresTras(
      () => useConfigurarCronograma(CRONOGRAMA_ID, PRESUPUESTO_V2),
      (m) => m.mutateAsync({ unidadTiempo: "MES", numeroPeriodos: 6 }),
    );
    expect(pendientes).not.toContain("previaCronograma");
    expect(pendientes).not.toContain("previaDocumento");
  });

  it("crear el cronograma deja de señalar rubros sin actividad (H-8.4)", async () => {
    const pendientes = await anterioresTras(
      () => useCrearCronograma(PRESUPUESTO_V2),
      (m) => m.mutateAsync({ unidadTiempo: "MES", numeroPeriodos: 4 }),
    );
    expect(pendientes).not.toContain("validacion");
    expect(pendientes).not.toContain("previaCronograma");
    expect(pendientes).not.toContain("previaDocumento");
  });
});
