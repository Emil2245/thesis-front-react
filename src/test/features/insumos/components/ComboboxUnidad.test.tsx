import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ComboboxUnidad } from "@/features/insumos/components/ComboboxUnidad";

// `unidad_catalogo`, V002 del backend.
const CATALOGO =
  "h m km m2 m3 m3-km kg lb l lt litro gal gln cc u pto gl glb viaje saco sacos funda cja rollo roll hoja plancha tubo varilla";
const AVISO = /unidad no común/i;

const pintar = (value: string) => render(<ComboboxUnidad value={value} onChange={() => {}} />);

describe("ComboboxUnidad", () => {
  it("no avisa con ninguna unidad del catálogo, tampoco en mayúsculas", () => {
    for (const unidad of [...CATALOGO.split(" "), "Kg", "U", "L", "GLB"]) {
      const { unmount } = pintar(unidad);
      expect(screen.queryByText(AVISO), unidad).not.toBeInTheDocument();
      unmount();
    }
  });

  it("avisa con una que no conoce", () => {
    pintar("bultito");
    expect(screen.getByText(AVISO)).toBeInTheDocument();
  });
});
