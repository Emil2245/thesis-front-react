import { describe, expect, it } from "vitest";
import { formatearMoneda } from "@/lib/decimal";
import { cumpleModelo2026, decimalesDe } from "@/lib/redondeo";
import { perfilesRedondeoFixture } from "@/test/fixtures/proyectos";

const [porDefecto, , , soloPrecio, , precioA5] = perfilesRedondeoFixture.map(
  (p) => p.reglaRedondeo,
);

describe("decimalesDe", () => {
  it("muestra cada cifra con los decimales de su paso", () => {
    expect(formatearMoneda(15.4, decimalesDe(precioA5, "precioUnitario"))).toBe("$15.40000");
    expect(formatearMoneda(15.4, decimalesDe(precioA5, "costoFila"))).toBe("$15.40");
  });

  it("un paso sin redondear enseña todos sus decimales, sin ceros de más", () => {
    expect(formatearMoneda(1.234567, decimalesDe(soloPrecio, "costoFila"))).toBe("$1.234567");
    expect(formatearMoneda(1.5, decimalesDe(soloPrecio, "subtotales"))).toBe("$1.50");
  });

  it("con la regla por defecto, costo hora y total del rubro siguen a 2", () => {
    expect(formatearMoneda(4.56789, decimalesDe(porDefecto, "costoHora"))).toBe("$4.57");
    expect(formatearMoneda(4.56789, decimalesDe(porDefecto, "renglon"))).toBe("$4.57");
  });

  it("sin la regla cargada no recorta el precio", () => {
    expect(formatearMoneda(1.23456, decimalesDe(undefined, "precioUnitario"))).toBe("$1.23456");
  });
});

describe("cumpleModelo2026", () => {
  const dosDecimales = perfilesRedondeoFixture[1].reglaRedondeo;

  it("de los seis perfiles, solo «Costo hora y cada costo a 2» deja todo con 2 decimales", () => {
    expect(
      perfilesRedondeoFixture.filter((p) => cumpleModelo2026(p.reglaRedondeo)).map((p) => p.codigo),
    ).toEqual(["COSTO_HORA_Y_CADA_COSTO_A_2"]);
  });

  it.each(["costoHora", "costoFila", "costoIndirecto", "renglon"] as const)(
    "%s sin redondear o a 3 no cumple",
    (paso) => {
      expect(cumpleModelo2026({ ...dosDecimales, [paso]: null })).toBe(false);
      expect(cumpleModelo2026({ ...dosDecimales, [paso]: 3 })).toBe(false);
    },
  );

  it("el precio unitario a 3 no cumple", () => {
    expect(cumpleModelo2026({ ...dosDecimales, precioUnitario: 3 })).toBe(false);
  });

  it.each(["subtotales", "costoDirecto"] as const)(
    "%s cumple sin redondear o a 2; a 3 se imprimiría 10.120",
    (paso) => {
      expect(cumpleModelo2026({ ...dosDecimales, [paso]: null })).toBe(true);
      expect(cumpleModelo2026({ ...dosDecimales, [paso]: 2 })).toBe(true);
      expect(cumpleModelo2026({ ...dosDecimales, [paso]: 3 })).toBe(false);
    },
  );

  it("el modo de empate no cuenta", () => {
    expect(cumpleModelo2026({ ...dosDecimales, empates: "HALF_EVEN" })).toBe(true);
  });
});
