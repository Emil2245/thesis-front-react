import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ListaRubros } from "@/features/exportar/components/ListaRubros";

const rubros = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: String(i),
    item: `1.${i + 1}`,
    codigo: `R-${i + 1}`,
    descripcion: `Rubro ${i + 1}`,
  }));

it("lista diez rubros y dice cuántos más hay, aunque sea uno", () => {
  const { rerender } = render(<ListaRubros rubros={rubros(11)} />);
  expect(screen.getAllByText(/— Rubro/)).toHaveLength(10);
  expect(screen.getByText("y 1 más")).toBeInTheDocument();

  rerender(<ListaRubros rubros={rubros(10)} />);
  expect(screen.getAllByText(/— Rubro/)).toHaveLength(10);
  expect(screen.queryByText(/más$/)).not.toBeInTheDocument();
});
