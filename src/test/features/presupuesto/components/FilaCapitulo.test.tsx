import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FilaCapitulo } from "@/features/presupuesto/components/FilaCapitulo";
import { presupuestoFixture } from "@/test/fixtures/presupuesto";

const capitulo = presupuestoFixture.capitulos[0];

function renderFila(expandido: boolean, onToggle = vi.fn()) {
  render(
    <FilaCapitulo
      capitulo={capitulo}
      nivel={0}
      expandido={expandido}
      onToggle={onToggle}
      onAgregarSub={vi.fn()}
      onEditar={vi.fn()}
      onEliminar={vi.fn()}
      onMover={vi.fn()}
      onAgregarRubro={vi.fn()}
    />,
  );
  return onToggle;
}

// El recorrido de navegador contra k3d encontró el botón que despliega el
// capítulo sin nombre accesible: un lector de pantalla solo anunciaba «botón».
describe("FilaCapitulo", () => {
  it("el botón de desplegar dice qué hace y si está abierto", async () => {
    const onToggle = renderFila(false);
    const boton = screen.getByRole("button", { name: "Expandir capítulo 1" });
    expect(boton).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(boton);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it("abierto, ofrece contraer", () => {
    renderFila(true);
    expect(screen.getByRole("button", { name: "Contraer capítulo 1" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });

  it("cada acción tiene su propio icono", () => {
    renderFila(false);
    const iconos = [...document.querySelectorAll("button[title] svg")].map((svg) => svg.innerHTML);
    expect(iconos).toHaveLength(5);
    expect(new Set(iconos).size).toBe(5);
  });
});
