import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { qk } from "@/api/queryKeys";
import { useGuardarParametrosCi } from "@/features/proyectos/hooks/useParametros";
import { parametrosCiFixture, PROYECTO_1 } from "@/test/fixtures/proyectos";
import { server } from "@/test/server";

describe("useGuardarParametrosCi", () => {
  it("vuelve a pedir la lista de versiones, que muestra el total de cada una", async () => {
    server.use(http.put("*/api/v1/proyectos/:id/ci", () => HttpResponse.json(parametrosCiFixture)));
    const qc = new QueryClient();
    qc.setQueryData(qk.versiones(PROYECTO_1), []);
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useGuardarParametrosCi(PROYECTO_1), { wrapper });

    await act(() =>
      result.current.mutateAsync({ porcentajeIndirecto: 0.18, ciIndividualHabilitado: false }),
    );

    expect(qc.getQueryState(qk.versiones(PROYECTO_1))?.isInvalidated).toBe(true);
  });

  it("deja el CI nuevo en los parámetros sin esperar a la recarga", async () => {
    server.use(
      http.put("*/api/v1/proyectos/:id/ci", () =>
        HttpResponse.json({ ...parametrosCiFixture, porcentajeIndirecto: 0.22 }),
      ),
    );
    const qc = new QueryClient();
    qc.setQueryData(qk.parametrosProyecto(PROYECTO_1), { iva: 0.15, porcentajeIndirecto: 0.18 });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useGuardarParametrosCi(PROYECTO_1), { wrapper });

    await act(() =>
      result.current.mutateAsync({ porcentajeIndirecto: 0.22, ciIndividualHabilitado: false }),
    );

    expect(qc.getQueryData(qk.parametrosProyecto(PROYECTO_1))).toEqual({
      iva: 0.15,
      porcentajeIndirecto: 0.22,
    });
  });
});
