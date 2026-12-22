import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { FilaRubro } from "@/features/presupuesto/components/FilaRubro";
import { asDecimal } from "@/lib/decimal";
import { presupuestoFixture } from "@/test/fixtures/presupuesto";
import { renderConProviders } from "@/test/render";

const RUBRO = presupuestoFixture.capitulos[0].subcapitulos[0].rubros[0];

/** H-8.5: el árbol de presupuesto lee los números igual que las demás pantallas. */
describe("FilaRubro — cantidad", () => {
  const montar = (cantidad = "50.000000") => {
    const onCantidadChange = vi.fn();
    const { user } = renderConProviders(
      <FilaRubro
        rubro={{ ...RUBRO, cantidad: asDecimal(cantidad) }}
        nivel={0}
        onEliminar={vi.fn()}
        onCantidadChange={onCantidadChange}
      />,
    );
    return { user, onCantidadChange, campo: screen.getByRole("textbox") };
  };

  it.each([
    ["1,5", "1.5"],
    ["1.234,56", "1234.56"],
  ])("«%s» se guarda como %s", async (escrito, enviado) => {
    const { user, onCantidadChange, campo } = montar();
    await user.clear(campo);
    await user.type(campo, escrito);
    await user.tab();
    expect(onCantidadChange).toHaveBeenCalledExactlyOnceWith(RUBRO.id, enviado);
  });

  it("no guarda una entrada ambigua ni un campo sin tocar", async () => {
    const { user, onCantidadChange, campo } = montar("1234.567800");
    await user.click(campo);
    await user.tab();
    await user.clear(campo);
    await user.type(campo, "1,234");
    await user.tab();
    expect(onCantidadChange).not.toHaveBeenCalled();
    expect(campo).toHaveValue("1,234.5678");
  });
});
