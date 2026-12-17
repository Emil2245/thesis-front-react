import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import {
  ResumenComponentes,
  COMPONENTE_META,
} from "@/features/presupuesto/components/ResumenComponentes";
import { resumenComponentesSchema } from "@/api/schemas";
import { resumenComponentesFixture } from "@/test/fixtures/presupuesto";

// Tailwind v4 genera `bg-<nombre>` a partir de `--color-<nombre>` declarado en
// `@theme inline`. Una variable definida sólo en `:root` NO produce utilidad:
// la clase existe en el TSX, no falla en build y simplemente no pinta nada.
// Así se coló `bg-chart-1`, que dejaba «Equipo» sin punto de color ni segmento
// de barra en el desglose. Esto no se ve en un test de render (jsdom no aplica
// CSS de Tailwind), así que la guarda lee el CSS fuente.
const css = readFileSync("src/index.css", "utf8");
const temaInline = /@theme inline\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";

function estaMapeada(nombre: string): boolean {
  return new RegExp(`--color-${nombre}\\s*:`).test(temaInline);
}

describe("ResumenComponentes / tokens de color", () => {
  it("toda clase bg-* del desglose tiene su --color-* en @theme inline", () => {
    expect(temaInline).not.toBe("");

    const sinMapear = Object.values(COMPONENTE_META)
      .map((meta) => meta.color.replace(/^bg-/, ""))
      .filter((nombre) => !estaMapeada(nombre));

    expect(sinMapear).toEqual([]);
  });

  it("no queda ninguna variable --chart-* definida y sin mapear", () => {
    const definidas = [...css.matchAll(/^\s*--(chart-\d+)\s*:/gm)].map((m) => m[1]);
    const sinMapear = [...new Set(definidas)].filter((nombre) => !estaMapeada(nombre));

    expect(sinMapear).toEqual([]);
  });
});

// Backend (resumen-componentes): Σ porComponente + costoIndirecto == totalGeneral.
// Antes el frontend sólo pintaba los cuatro componentes directos y el schema
// `.strict()` habría rechazado `costoIndirecto`; el desglose «no cerraba» con el total.
describe("ResumenComponentes / costo indirecto", () => {
  const crudo = {
    porComponente: {
      EQUIPO: "8350.345525",
      MANO_OBRA: "51783.901192",
      MATERIAL: "272607.678030",
      TRANSPORTE: "1226.372333",
    },
    costoIndirecto: "61147.022920",
    totalGeneral: "395115.320000",
    ivaReferencial: "59267.298000",
    totalConIva: "454382.618000",
  };

  it("el schema acepta costoIndirecto y lo exige", () => {
    expect(resumenComponentesSchema.safeParse(crudo).success).toBe(true);
    const { costoIndirecto: _omitido, ...sinCi } = crudo;
    expect(resumenComponentesSchema.safeParse(sinCi).success).toBe(false);
  });

  it("la fixture cierra: componentes + CI = total", () => {
    const f = resumenComponentesFixture;
    const suma =
      Object.values(f.porComponente).reduce((a, v) => a + Number(v), 0) + Number(f.costoIndirecto);
    expect(suma).toBeCloseTo(Number(f.totalGeneral), 6);
  });

  it("muestra la tarjeta Costos indirectos y los porcentajes suman 100 %", () => {
    render(<ResumenComponentes data={resumenComponentesFixture} isLoading={false} />);
    expect(screen.getByText("Costos indirectos")).toBeInTheDocument();
    const pcts = screen
      .getAllByText(/^\d+[.,]\d+\s*%$/)
      .map((n) => Number((n.textContent ?? "").replace("%", "").replace(",", ".").trim()));
    expect(pcts.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 3);
  });
});
