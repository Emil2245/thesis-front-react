import { describe, expect, it } from "vitest";
import type { AdvertenciaPlantillaResponse } from "@/api/contract";
import { avisoMartillo } from "@/test/fixtures/biblioteca";
import { agruparAvisos, resumirAvisos } from "@/lib/avisosPlantilla";

const avisos = (motivo: string, prefijo: string, n: number) =>
  Array.from({ length: n }, (_, i) => ({
    insumoCodigo: `${prefijo}-${i + 1}`,
    motivo,
    mensaje: `mensaje ${prefijo}`,
  }));

describe("avisos de plantillas", () => {
  const MARTILLO = "Martillo neumático (h): $6.125 en tu proyecto, $4.85 en la base";
  const plantilla = (plantillaNombre: string, ...advertencias: AdvertenciaPlantillaResponse[]) => ({
    plantillaNombre,
    advertencias,
  });

  it("separa lo que quedó sin precio, lo que tiene otro precio y lo que cambió de código", () => {
    const sinPrecio = avisos("no-existe-en-base-proyecto", "NO", 2);
    const derivado = avisos("insumo-con-codigo-derivado", "DER", 1);
    const detalle = agruparAvisos([
      plantilla("Losa", ...sinPrecio, ...derivado, avisoMartillo),
      plantilla("Limpia"),
      plantilla("Muro", sinPrecio[0], ...derivado, avisoMartillo),
    ]);

    expect(detalle).toEqual({
      sinPrecio: [
        { texto: "NO-1: mensaje NO", plantillas: ["Losa", "Muro"] },
        { texto: "NO-2: mensaje NO", plantillas: ["Losa"] },
      ],
      otroPrecio: [MARTILLO],
      otroCodigo: ["mensaje DER"],
    });
    expect(resumirAvisos(detalle)).toBe(
      "Insumos: 2 sin precio · 1 con otro precio · 1 con otro código",
    );
    expect(resumirAvisos(agruparAvisos([plantilla("Muro", ...derivado)]))).toBe(
      "Insumos: 1 con otro código",
    );
    expect(resumirAvisos(agruparAvisos([plantilla("Limpia")]))).toBe("");
  });

  it("también queda sin precio si el código es de otro insumo", () => {
    const detalle = agruparAvisos([
      plantilla("Losa", ...avisos("codigo-de-otro-insumo", "OTRO", 1)),
    ]);

    expect(detalle.sinPrecio).toEqual([{ texto: "OTRO-1: mensaje OTRO", plantillas: ["Losa"] }]);
    expect(detalle.otroCodigo).toEqual([]);
  });

  it("si el insumo está en dos bases con otro precio, dice los dos", () => {
    const deOtraBase = { ...avisoMartillo, insumoCodigo: "EQ-7", precioReferencia: 5.1 };
    const largo = {
      ...avisoMartillo,
      insumoDescripcion: "Válvula ".repeat(30),
      codigoProyecto: "V",
    };
    const { otroPrecio } = agruparAvisos([
      plantilla("Losa", avisoMartillo, largo),
      plantilla("Muro", deOtraBase, avisoMartillo),
    ]);

    expect(otroPrecio[0]).toBe(
      "Martillo neumático (h): $6.125 en tu proyecto, $4.85 y $5.10 en las bases",
    );
    expect(otroPrecio[1]).toMatch(/^Válvula .{60,75}… \(h\): /);
    expect(otroPrecio).toHaveLength(2);
  });
});
