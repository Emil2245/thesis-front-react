import { describe, expect, it } from "vitest";

import { asDecimal } from "@/lib/decimal";
import {
  cuerpoProgramacion,
  detectarFijos,
  repartir,
} from "@/features/cronograma/components/programacionGantt";

// Lo que sale de aquí viaja tal cual en `REEMPLAZAR_AVANCES`: si la suma no
// cuadra con el peso, la actividad queda en BORRADOR y bloquea la exportación.
const mapa = (valores: Record<string, string>) =>
  Object.fromEntries(Object.entries(valores).map(([p, v]) => [p, asDecimal(v)]));

const suma = (reparto: Record<number, number>) =>
  Object.values(reparto).reduce((total, valor) => total + valor, 0);

describe("programacionGantt", () => {
  it("un reparto uniforme del backend, residual incluido, no tiene fijos", () => {
    expect(
      detectarFijos(mapa({ "1": "3.60360000", "2": "3.60360000", "3": "3.60360000" })),
    ).toEqual({});
    expect(detectarFijos(mapa({ "1": "1.35135135", "2": "1.35135136" }))).toEqual({});
    // Guardado cuando los avances llevaban 4 decimales.
    expect(detectarFijos(mapa({ "1": "1.3514", "2": "1.3513" }))).toEqual({});
  });

  it("el mes distinto al resto es el fijo", () => {
    expect(
      detectarFijos(mapa({ "1": "6.00000000", "2": "2.40540000", "3": "2.40540000" })),
    ).toEqual({
      1: 600_000_000,
    });
    // Empate de dos: el libre es el del último mes, donde el backend deja el residual.
    expect(detectarFijos(mapa({ "2": "7.00000000", "4": "3.81080000" }))).toEqual({
      2: 700_000_000,
    });
  });

  it("conserva los fijos y reparte el resto con suma exacta al peso", () => {
    const reparto = repartir([1, 2, 3, 4], 1_081_080_000, { 2: 700_000_000 });
    expect(reparto).toEqual({ 1: 127_026_666, 2: 700_000_000, 3: 127_026_666, 4: 127_026_668 });
    expect(suma(reparto)).toBe(1_081_080_000);
  });

  it("sin meses libres, el último absorbe la diferencia", () => {
    expect(repartir([1, 2], 1_000_000_000, { 1: 300_000_000, 2: 300_000_000 })).toEqual({
      1: 300_000_000,
      2: 700_000_000,
    });
  });

  it("si los fijos ya no caben en el peso, vuelve al reparto uniforme", () => {
    expect(cuerpoProgramacion([1, 2], 500_000_000, { 1: 600_000_000 })).toEqual({
      operacion: "REEMPLAZAR_AVANCES",
      avancePorPeriodo: { "1": "2.50000000", "2": "2.50000000" },
    });
  });

  it("sin fijos deja el reparto al backend", () => {
    expect(cuerpoProgramacion([3, 1], 1_081_080_000, {})).toEqual({
      operacion: "DISTRIBUIR_UNIFORME",
      periodos: [1, 3],
    });
  });
});
