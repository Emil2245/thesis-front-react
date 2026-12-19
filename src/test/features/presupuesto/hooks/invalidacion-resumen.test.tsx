import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";

import { qk } from "@/api/queryKeys";
import { useCapituloMutaciones } from "@/features/presupuesto/hooks/useCapituloMutaciones";
import { useRubroMutaciones } from "@/features/presupuesto/hooks/useRubroMutaciones";
import {
  CAPITULO_1_1,
  PRESUPUESTO_V2,
  RUBRO_1_1_1,
  resumenComponentesFixture,
} from "@/test/fixtures/presupuesto";

const APU_ID = "0198c1a3-0000-7000-8000-000000000001";

function preparar() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  client.setQueryData(qk.presupuestoResumen(PRESUPUESTO_V2), resumenComponentesFixture);
  client.setQueryData(qk.cronograma(PRESUPUESTO_V2), { anterior: true });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const invalidado = (clave: readonly unknown[]) => client.getQueryState(clave)?.isInvalidated;
  return { client, wrapper, invalidado };
}

// Recorrido real contra k3d: tras agregar un rubro, el árbol mostraba el total
// nuevo y el «Desglose por componente» seguía en $0.00, porque el resumen es
// otra consulta (`/resumen`) que nadie invalidaba.
describe("mutaciones del presupuesto invalidan el resumen por componente", () => {
  it("agregar, cambiar la cantidad y eliminar un rubro invalidan resumen y cronograma", async () => {
    for (const mutar of [
      (r: ReturnType<typeof useRubroMutaciones>) =>
        r.agregar.mutateAsync({ capituloId: CAPITULO_1_1, apuId: APU_ID, cantidad: "10" }),
      (r: ReturnType<typeof useRubroMutaciones>) =>
        r.actualizarCantidad.mutateAsync({
          capituloId: CAPITULO_1_1,
          rubroId: RUBRO_1_1_1,
          cantidad: "5",
        }),
      (r: ReturnType<typeof useRubroMutaciones>) =>
        r.eliminar.mutateAsync({ capituloId: CAPITULO_1_1, rubroId: RUBRO_1_1_1 }),
    ]) {
      const { wrapper, invalidado } = preparar();
      const { result } = renderHook(() => useRubroMutaciones(PRESUPUESTO_V2), { wrapper });
      await mutar(result.current);
      expect(invalidado(qk.presupuestoResumen(PRESUPUESTO_V2))).toBe(true);
      expect(invalidado(qk.cronograma(PRESUPUESTO_V2))).toBe(true);
    }
  });

  it("eliminar un capítulo invalida resumen y cronograma", async () => {
    const { wrapper, invalidado } = preparar();
    const { result } = renderHook(() => useCapituloMutaciones(PRESUPUESTO_V2), { wrapper });
    await result.current.eliminar.mutateAsync(CAPITULO_1_1);
    expect(invalidado(qk.presupuestoResumen(PRESUPUESTO_V2))).toBe(true);
    expect(invalidado(qk.cronograma(PRESUPUESTO_V2))).toBe(true);
  });
});
