import { toast } from "sonner";
import { expect, it, vi } from "vitest";
import { avisarPlantillas } from "@/lib/avisarPlantillas";
import { avisoMartillo } from "@/test/fixtures/biblioteca";

it("el aviso se cierra solo, y tarda más si faltan precios", () => {
  const sinPrecio = { ...avisoMartillo, motivo: "no-existe-en-base-proyecto" };
  const advertencia = vi.spyOn(toast, "warning");
  const exito = vi.spyOn(toast, "success");

  avisarPlantillas("Agregadas", [{ plantillaNombre: "Losa", advertencias: [sinPrecio] }]);
  avisarPlantillas("Agregadas", [{ plantillaNombre: "Losa", advertencias: [avisoMartillo] }]);

  expect(advertencia).toHaveBeenCalledWith(
    "Agregadas",
    expect.objectContaining({ duration: 20_000 }),
  );
  expect(exito).toHaveBeenCalledWith("Agregadas", expect.objectContaining({ duration: 8_000 }));
});
