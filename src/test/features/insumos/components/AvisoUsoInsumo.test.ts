import { describe, expect, it } from "vitest";
import { resumirUsos } from "@/features/insumos/components/AvisoUsoInsumo";

const uso = (apuId: string, override: boolean) => ({
  apuId,
  codigo: apuId,
  descripcion: "",
  bloque: "M",
  override,
});

describe("resumirUsos", () => {
  it("cuenta cada APU una vez aunque use el insumo en dos filas", () => {
    expect(resumirUsos([uso("a", false), uso("a", true), uso("b", true)])).toEqual({
      total: 2,
      cambian: 1,
      manuales: 1,
    });
  });
});
