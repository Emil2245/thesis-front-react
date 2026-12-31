import { describe, expect, it } from "vitest";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";

import { espiar, ultima } from "@/test/espia";
import { CRONOGRAMA_ID, preflightBloqueadoFixture } from "@/test/fixtures/cronograma";
import {
  cronogramaVistasGrandeFixture,
  idActividadGrande,
  TOTAL_RUBROS,
} from "@/test/fixtures/grandes";
import { PRESUPUESTO_V2 } from "@/test/fixtures/presupuesto";
import { ALTO_FILA, desplazar, simularMedidas } from "@/test/medidas";
import { renderConProviders } from "@/test/render";
import { server } from "@/test/server";
import { GanttJerarquicoInteractivo } from "@/features/cronograma/components/GanttJerarquicoInteractivo";

const filas = () => document.querySelectorAll('tr[id^="gantt-actividad-"]');
const filaDe = (n: number) => document.getElementById(`gantt-actividad-${idActividadGrande(n)}`);

/** Baja unas cuatrocientas filas; las del principio que no hagan falta desaparecen. */
async function alejarse(contenedor: Element) {
  expect(filaDe(12)).toBeInTheDocument();
  desplazar(contenedor, 400 * ALTO_FILA);
  await waitFor(() => expect(filaDe(12)).not.toBeInTheDocument());
}

async function renderGrande() {
  const resultado = renderConProviders(
    <GanttJerarquicoInteractivo
      gantt={cronogramaVistasGrandeFixture.gantt}
      cronogramaId={CRONOGRAMA_ID}
      presupuestoId={PRESUPUESTO_V2}
    />,
  );
  await waitFor(() => expect(filas().length).toBeGreaterThan(5));
  const tabla = document.querySelector("table")!;
  return { ...resultado, tabla, contenedor: tabla.parentElement! };
}

describe("Gantt con cientos de rubros", () => {
  simularMedidas();

  it("pinta solo las filas cercanas y anuncia cuántas hay y cuál es cada una", async () => {
    const { tabla, contenedor } = await renderGrande();

    expect(filas().length).toBeLessThan(60);
    // Cabecera, tres capítulos, los rubros y las dos filas de avance.
    expect(tabla).toHaveAttribute("aria-rowcount", String(TOTAL_RUBROS + 6));
    expect(filaDe(3)).toHaveAttribute("aria-rowindex", "5");

    await alejarse(contenedor);
    expect(filaDe(3)).not.toBeInTheDocument();
    expect(filas().length).toBeLessThan(60);
    expect(screen.getByRole("rowheader", { name: "Avance acumulado" })).toBeInTheDocument();
  });

  it("la fila con el foco sigue ahí, con sus vecinas, aunque se pulse y se arrastre otra", async () => {
    const { contenedor } = await renderGrande();
    const celda = screen.getByLabelText("Agregar M1 a Rubro número 4");
    act(() => celda.focus());

    // Desplazarse con el dedo desde otra fila no mueve el foco.
    fireEvent.pointerDown(filaDe(8)!);
    await alejarse(contenedor);

    expect(celda).toHaveFocus();
    expect(filaDe(3)).toBeInTheDocument();
    expect(filaDe(5)).toBeInTheDocument();
  });

  it("una barra arrastrada fuera de la zona visible se guarda al soltarla", async () => {
    const peticiones = espiar();
    const { contenedor } = await renderGrande();
    // Rubro 6: M1 y M2.
    const barra = screen.getByRole("button", { name: "Segmento 1–2 de Rubro número 6" });
    fireEvent.pointerDown(barra, { button: 0, pointerId: 1, clientX: 0 });
    await alejarse(contenedor);

    expect(barra).toBeInTheDocument();
    const ancho = parseInt(barra.style.width, 10) / 2;
    fireEvent.pointerMove(barra, { pointerId: 1, clientX: ancho * 2 });
    fireEvent.pointerUp(barra, { pointerId: 1, clientX: ancho * 2 });

    await waitFor(() =>
      expect(ultima(peticiones, "PATCH", `/actividades/${idActividadGrande(6)}`)?.cuerpo).toEqual({
        operacion: "DISTRIBUIR_UNIFORME",
        periodos: [3, 4],
      }),
    );
  });

  it("el menú de una barra sigue abierto aunque la lista se desplace", async () => {
    const { contenedor } = await renderGrande();
    const barra = screen.getByRole("button", { name: "Segmento 1–2 de Rubro número 6" });
    fireEvent.pointerDown(barra, { button: 2, pointerId: 1 });
    fireEvent.contextMenu(barra);
    expect(await screen.findByRole("menuitem", { name: "Eliminar barra" })).toBeInTheDocument();

    await alejarse(contenedor);
    expect(screen.getByRole("menuitem", { name: "Eliminar barra" })).toBeInTheDocument();
  });

  it("desde la lista de pendientes llega a una actividad que no estaba pintada", async () => {
    server.use(
      http.get("*/api/v1/documentos/cronograma/:id/preflight", () =>
        HttpResponse.json({
          ...preflightBloqueadoFixture,
          bloqueos: preflightBloqueadoFixture.bloqueos.map((bloqueo) => ({
            ...bloqueo,
            actividadId: bloqueo.actividadId && idActividadGrande(702),
          })),
        }),
      ),
    );
    const { user } = await renderGrande();
    await user.click(await screen.findByRole("button", { name: "1 actividad por asignar" }));
    await user.click(await screen.findByRole("button", { name: "Rubro número 702" }));

    await waitFor(() => expect(filaDe(702)).toHaveClass("bg-advertencia/20"));
    await waitFor(() =>
      expect(filaDe(702)).toContainElement(document.activeElement as HTMLElement),
    );
  });
});

describe("Buscador del Gantt", () => {
  simularMedidas();
  const campo = () => screen.getByRole("searchbox", { name: "Buscar en el Gantt" });

  it("salta por las coincidencias con el teclado, sin mirar tildes ni mayúsculas", async () => {
    const { user } = await renderGrande();
    await user.type(campo(), "HORMIGON");
    expect(screen.getByText("8 coincidencias")).toBeInTheDocument();

    await user.keyboard("{Enter}");
    await waitFor(() => expect(filaDe(100)).toHaveFocus());
    expect(screen.getByText("1 de 8")).toBeInTheDocument();
    expect(filaDe(100)).toHaveAttribute("aria-current", "true");

    // El foco está en la fila: Enter sigue a la próxima y no abre el editor de peso.
    await user.keyboard("{Enter}");
    await waitFor(() => expect(filaDe(200)).toHaveFocus());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.keyboard("{Shift>}{Enter}{Enter}{/Shift}");
    await waitFor(() => expect(filaDe(800)).toHaveFocus());
    expect(screen.getByText("8 de 8")).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(campo()).toHaveFocus();
  });

  it("encuentra por ítem y por código, y despliega el capítulo de la coincidencia", async () => {
    const { user } = await renderGrande();
    await user.click(screen.getByRole("button", { name: "Contraer capítulo 2" }));
    expect(filaDe(20)).toBeNull();

    await user.type(campo(), "cod-650");
    await user.click(screen.getByRole("button", { name: "Coincidencia siguiente" }));
    await waitFor(() => expect(filaDe(650)).toHaveFocus());
    expect(screen.getByRole("button", { name: "Contraer capítulo 2" })).toBeInTheDocument();

    await user.clear(campo());
    await user.type(campo(), "2.1.790");
    expect(screen.getByText("1 coincidencia")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Coincidencia anterior" }));
    await waitFor(() => expect(filaDe(800)).toHaveFocus());
  });

  it("dice cuando no hay coincidencias y no ofrece moverse", async () => {
    const { user } = await renderGrande();
    await user.type(campo(), "asfalto{Enter}");
    expect(screen.getByText("Sin coincidencias")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Coincidencia siguiente" })).toBeNull();
    expect(campo()).toHaveFocus();
  });
});
