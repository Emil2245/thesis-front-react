import { act, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

export const ALTO_FILA = 40;
const ALTO_CONTENEDOR = 800;

/**
 * JSDOM no calcula alturas ni se desplaza, y las listas largas deciden con eso
 * qué filas pintar. Dentro de un `describe`, da un alto al contenedor y a las
 * filas, y hace que `scrollTo` mueva de verdad el desplazamiento.
 */
export function simularMedidas() {
  const scrollTo = Element.prototype.scrollTo;
  beforeEach(() => {
    vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(ALTO_CONTENEDOR);
    vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(1100);
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(ALTO_FILA);
    vi.spyOn(Element.prototype, "scrollHeight", "get").mockReturnValue(1_000_000);
    Element.prototype.scrollTo = function (this: Element, opciones?: unknown) {
      this.scrollTop = (opciones as ScrollToOptions).top ?? this.scrollTop;
      fireEvent.scroll(this);
    } as Element["scrollTo"];
  });
  afterEach(() => {
    vi.restoreAllMocks();
    Element.prototype.scrollTo = scrollTo;
  });
}

export function desplazar(contenedor: Element, scrollTop: number) {
  act(() => {
    contenedor.scrollTop = scrollTop;
    fireEvent.scroll(contenedor);
  });
}
