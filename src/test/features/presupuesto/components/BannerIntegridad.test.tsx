import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { BannerIntegridad } from "@/features/presupuesto/components/BannerIntegridad";
import { renderConProviders } from "@/test/render";

describe("BannerIntegridad", () => {
  it("de cientos de rubros nombra los primeros, en el orden del presupuesto", () => {
    const rubros = ["1.10", "1.2", "1.1", ...Array.from({ length: 9 }, (_, i) => `2.${i + 1}`)].map(
      (item) => ({ id: item, item, codigo: item, descripcion: item }),
    );
    renderConProviders(
      <BannerIntegridad
        isLoading={false}
        data={{
          exportable: false,
          itemsPuCero: [],
          itemsCantidadCero: rubros,
          itemsSinActividad: [],
          itemsConFilasPendientes: [],
        }}
      />,
    );
    expect(screen.getByText(/12 rubros con cantidad cero/)).toHaveTextContent(
      "12 rubros con cantidad cero: 1.1, 1.2, 1.10, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7 y 2 más",
    );
  });
});
