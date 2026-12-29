import { http, HttpResponse } from "msw";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { CopiaBaseResultadoResponse } from "@/api/contract";
import { DialogoCopiarBase } from "@/features/insumos/components/DialogoCopiarBase";
import { basesCentralesFixture, copiaBaseResultadoFixture } from "@/test/fixtures/insumos";
import { renderConProviders } from "@/test/render";
import { server } from "@/test/server";

async function copiar(resultado: CopiaBaseResultadoResponse) {
  server.use(
    http.post("*/api/v1/proyectos/:id/insumos/copiar", () => HttpResponse.json(resultado)),
  );
  const { user } = renderConProviders(
    <DialogoCopiarBase
      abierto
      onClose={() => {}}
      proyectoId="01927f4e-1a2b-7c3d-8e4f-000000000001"
    />,
  );
  await user.click(await screen.findByRole("combobox", { name: "Base de origen" }));
  await user.click(
    await screen.findByRole("option", { name: new RegExp(basesCentralesFixture[0].nombre) }),
  );
  await user.click(screen.getByRole("button", { name: "Copiar" }));
  await screen.findByText("Cerrar", { selector: "button" });
  return screen.getByRole("dialog");
}

describe("DialogoCopiarBase", () => {
  it("cuenta los agregados, los que ya estaban y los que cambiaron de código", async () => {
    const dialogo = await copiar(copiaBaseResultadoFixture);

    expect(dialogo).toHaveTextContent("5 insumos agregados.");
    expect(dialogo).toHaveTextContent(
      "1 entró con otro código, porque el suyo ya era de otro insumo:",
    );
    expect(screen.getByText("M-004 → M-004 (2): Ripio triturado")).toBeInTheDocument();
    expect(dialogo).toHaveTextContent(
      "2 ya estaban en el proyecto y conservan su precio. Con otro código:",
    );
    expect(screen.getByText("EQ-002 → EQ-015: Concretera 1 saco")).toBeInTheDocument();
  });

  it("si son muchos, enseña unos pocos y dice cuántos más", async () => {
    const dialogo = await copiar({
      copiados: 582,
      omitidos: [],
      copiadosConOtroCodigo: Array.from({ length: 25 }, (_, i) => ({
        codigoBase: `EQ-${i}`,
        codigoProyecto: `EQ-${i} (2)`,
        descripcion: "Equipo",
      })),
      omitidosConOtroCodigo: [],
    });

    expect(screen.getAllByRole("listitem")).toHaveLength(7);
    expect(screen.getByText("y 19 más")).toBeInTheDocument();
    expect(dialogo).not.toHaveTextContent("ya estaba");
  });

  it("si no entra ninguno, lo dice", async () => {
    const dialogo = await copiar({
      copiados: 0,
      omitidos: ["M-001"],
      copiadosConOtroCodigo: [],
      omitidosConOtroCodigo: [],
    });

    expect(dialogo).toHaveTextContent("No se agregó ningún insumo.");
    expect(dialogo).toHaveTextContent("1 ya estaba en el proyecto y conserva su precio.");
    expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
  });
});
