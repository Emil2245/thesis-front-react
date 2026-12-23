import { describe, expect, it } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";

import { PresupuestoCompacto } from "@/features/workspace/components/PresupuestoCompacto";
import { espiar, ultima } from "@/test/espia";
import { idRubroGrande, presupuestoGrandeFixture, TOTAL_RUBROS } from "@/test/fixtures/grandes";
import { ALTO_FILA, desplazar, simularMedidas } from "@/test/medidas";
import { renderConProviders } from "@/test/render";
import { server } from "@/test/server";

const filas = () => document.querySelectorAll('tbody tr[tabindex="0"]');
const cantidadDe = (n: number) =>
  screen.queryByRole("textbox", { name: `Cantidad de Rubro número ${n}` });

async function renderGrande() {
  const resultado = renderConProviders(
    <PresupuestoCompacto presupuesto={presupuestoGrandeFixture} />,
  );
  await waitFor(() => expect(filas().length).toBeGreaterThan(5));
  const tabla = document.querySelector("table")!;
  return { ...resultado, tabla, contenedor: tabla.parentElement! };
}

describe("PresupuestoCompacto con cientos de rubros", () => {
  simularMedidas();

  it("pinta solo las filas cercanas y anuncia cuántas hay", async () => {
    const { tabla, contenedor } = await renderGrande();

    expect(filas().length).toBeLessThan(60);
    // Cabecera, tres capítulos y los rubros.
    expect(tabla).toHaveAttribute("aria-rowcount", String(TOTAL_RUBROS + 4));

    desplazar(contenedor, 400 * ALTO_FILA);
    await waitFor(() => expect(cantidadDe(3)).not.toBeInTheDocument());
    expect(filas().length).toBeGreaterThan(5);
    expect(filas().length).toBeLessThan(60);
  });

  it("una cantidad a medio escribir no se pierde al desplazarse y se guarda al salir", async () => {
    const ruta = `/rubros/${idRubroGrande(3)}`;
    const peticiones = espiar();
    server.use(
      http.patch(`*/api/v1/presupuestos/:id/capitulos/:capituloId${ruta}`, () =>
        HttpResponse.json(presupuestoGrandeFixture),
      ),
    );
    const { user, contenedor } = await renderGrande();
    const campo = cantidadDe(3)!;
    await user.clear(campo);
    await user.type(campo, "12.5");

    // En una pantalla táctil la lista se arrastra desde otra fila, sin mover el foco.
    fireEvent.pointerDown(cantidadDe(6)!.closest("tr")!);
    desplazar(contenedor, 400 * ALTO_FILA);
    await waitFor(() => expect(cantidadDe(12)).not.toBeInTheDocument());

    expect(campo).toBeInTheDocument();
    expect(campo).toHaveFocus();
    expect(campo).toHaveValue("12.5");
    expect(ultima(peticiones, "PATCH", ruta)).toBeUndefined();

    fireEvent.blur(campo);
    await waitFor(() =>
      expect(ultima(peticiones, "PATCH", ruta)?.cuerpo).toEqual({ cantidad: "12.5" }),
    );
  });
});
