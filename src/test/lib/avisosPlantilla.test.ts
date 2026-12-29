import { describe, expect, it } from "vitest";
import type { AdvertenciaPlantillaResponse } from "@/api/contract";
import { avisoMartillo } from "@/test/fixtures/biblioteca";
import {
  agruparAvisos,
  avisoDeProyecto,
  lineasDeAvisos,
  resumirAvisos,
} from "@/lib/avisosPlantilla";

const avisos = (motivo: string, prefijo: string, n: number) =>
  Array.from({ length: n }, (_, i) => ({
    insumoCodigo: `${prefijo}-${i + 1}`,
    motivo,
    mensaje: `mensaje ${prefijo}`,
  }));

describe("avisos de plantillas", () => {
  it("cuenta aparte lo que quedó sin precio y lo que cambió de código", () => {
    const { titulo, descripcion } = avisoDeProyecto([
      ...avisos("insumo-con-codigo-derivado", "DER", 5),
      ...avisos("no-existe-en-base-proyecto", "NO", 12),
      ...avisos("codigo-de-otro-insumo", "OTRO", 1),
    ]);

    expect(titulo).toBe("13 insumos de la plantilla quedaron sin precio");
    expect(descripcion.split("\n\n")).toEqual([
      "Completa el precio o agrega el insumo en la base del proyecto: " +
        "NO-1, NO-2, NO-3, NO-4, NO-5, NO-6, NO-7, NO-8, NO-9, NO-10 …y 2 más",
      "OTRO-1: mensaje OTRO",
      "5 insumos de la plantilla se agregaron con otro código:\n" +
        "DER-1: mensaje DER\nDER-2: mensaje DER\n…y 3 más",
    ]);
  });

  it("pone primero los que quedaron sin precio y no repite líneas", () => {
    const derivado = avisos("insumo-con-codigo-derivado", "DER", 1);
    expect(
      lineasDeAvisos([...derivado, ...derivado, ...avisos("codigo-de-otro-insumo", "OTRO", 1)]),
    ).toBe("OTRO-1: mensaje OTRO\nDER-1: mensaje DER");
  });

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

  it("al crear un proyecto, el otro precio va aparte del código cambiado", () => {
    const FINAL = "Se usó el de tu proyecto. Si prefieres otro, edita el insumo en tu proyecto.";
    expect(avisoDeProyecto([avisoMartillo])).toEqual({
      titulo: "1 insumo tiene otro precio en tu proyecto",
      descripcion: `${MARTILLO}\n${FINAL}`,
    });
    expect(
      avisoDeProyecto([avisoMartillo, ...avisos("codigo-de-otro-insumo", "OTRO", 1)]).descripcion,
    ).toBe(
      `OTRO-1: mensaje OTRO\n\n1 insumo tiene otro precio en tu proyecto:\n${MARTILLO}\n${FINAL}`,
    );
  });
});
