import { describe, expect, it } from "vitest";
import { renderConProviders } from "@/test/render";
import { screen } from "@testing-library/react";
import { BadgeDesactualizado } from "@/features/insumos/components/BadgeDesactualizado";

const insumo = { desactualizado: true, fechaActualizacion: "2025-05-15T17:00:00Z" };

describe("BadgeDesactualizado", () => {
  it("dice de cuándo es el precio", () => {
    renderConProviders(<BadgeDesactualizado insumo={insumo} />);
    expect(screen.getByText("Precio de mayo de 2025")).toBeInTheDocument();
  });

  it("no sale si el precio es reciente", () => {
    const { container } = renderConProviders(
      <BadgeDesactualizado insumo={{ ...insumo, desactualizado: false }} />,
    );
    expect(container.firstChild).toBeNull();
  });
});
