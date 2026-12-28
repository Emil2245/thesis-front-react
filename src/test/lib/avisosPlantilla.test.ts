import { describe, expect, it } from "vitest";
import { avisoMartillo } from "@/test/fixtures/biblioteca";
import { avisoDePlantillas, avisoDeProyecto, lineasDeAvisos } from "@/lib/avisosPlantilla";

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

  it("junta en un solo aviso las plantillas agregadas a la vez, sin repetir insumos", () => {
    const plantilla = (plantillaNombre: string, advertencias: ReturnType<typeof avisos>) => ({
      plantillaNombre,
      advertencias,
    });
    const tres = avisos("no-existe-en-base-proyecto", "NO", 3);
    const otro = avisos("codigo-de-otro-insumo", "OTRO", 1);

    expect(avisoDePlantillas([plantilla("Limpia", [])])).toBeNull();
    expect(avisoDePlantillas([plantilla("Limpia", []), plantilla("Muro", otro)])).toEqual({
      titulo: "Muro",
      descripcion: "OTRO-1: mensaje OTRO",
    });
    expect(
      avisoDePlantillas([
        plantilla("Losa", tres),
        plantilla("Limpia", []),
        plantilla("Muro", [...tres, ...otro]),
        plantilla("Zapata", otro),
        plantilla("Viga", tres),
        plantilla("Columna", tres),
      ]),
    ).toEqual({
      titulo: "5 plantillas necesitan revisión",
      descripcion:
        "Losa\nNO-1: mensaje NO\nNO-2: mensaje NO\n…y 1 más\n\n" +
        "Muro\nOTRO-1: mensaje OTRO\n\n" +
        "Zapata\nLos mismos avisos que las anteriores\n\n" +
        "…y 2 plantillas más",
    });
  });

  const FINAL_PRECIOS =
    "Se usó el de tu proyecto, no el de la base de insumos. Si quieres cambiarlo, edita el insumo en el proyecto.";
  const MARTILLO = "Martillo neumático (h): $6.125 en tu proyecto, $4.85 en la base";

  it("un insumo a otro precio no se cuenta como agregado con otro código", () => {
    const soloPrecio = {
      titulo: "1 insumo ya estaba en tu proyecto a otro precio",
      descripcion: `${MARTILLO}\n${FINAL_PRECIOS}`,
    };
    expect(
      avisoDePlantillas([{ plantillaNombre: "Picado", advertencias: [avisoMartillo] }]),
    ).toEqual(soloPrecio);
    expect(avisoDeProyecto([avisoMartillo])).toEqual(soloPrecio);
  });

  it("resume los precios de varias plantillas: cada insumo una vez y como mucho cuatro", () => {
    const seis = Array.from({ length: 6 }, (_, i) => ({
      ...avisoMartillo,
      insumoDescripcion: i === 0 ? "Válvula ".repeat(30) : `Insumo ${i}`,
      codigoProyecto: `P-${i}`,
    }));
    const aviso = avisoDePlantillas([
      { plantillaNombre: "Losa", advertencias: seis },
      { plantillaNombre: "Muro", advertencias: seis },
    ]);

    expect(aviso?.titulo).toBe("6 insumos ya estaban en tu proyecto a otro precio");
    const lineas = aviso!.descripcion.split("\n");
    expect(lineas).toHaveLength(6);
    expect(lineas[0]).toMatch(/^Válvula .{60,75}… \(h\): /);
    expect(lineas.slice(4)).toEqual(["…y 2 más", FINAL_PRECIOS]);
  });

  it("si además hay filas sin precio, van primero y los precios al final", () => {
    expect(
      avisoDePlantillas([
        {
          plantillaNombre: "Muro",
          advertencias: [avisoMartillo, ...avisos("no-existe-en-base-proyecto", "NO", 1)],
        },
      ]),
    ).toEqual({
      titulo: "Muro",
      descripcion:
        "NO-1: mensaje NO\n\n" +
        `1 insumo ya estaba en tu proyecto a otro precio:\n${MARTILLO}\n${FINAL_PRECIOS}`,
    });
  });
});
