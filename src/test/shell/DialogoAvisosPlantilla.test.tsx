import { act, screen } from "@testing-library/react";
import { Link, Route, Routes } from "react-router-dom";
import { expect, it } from "vitest";
import { Toaster } from "@/components/ui/sonner";
import { avisarPlantillas } from "@/lib/avisarPlantillas";
import { DialogoAvisosPlantilla } from "@/shell/DialogoAvisosPlantilla";
import { avisoMartillo } from "@/test/fixtures/biblioteca";
import { renderConProviders } from "@/test/render";

async function usarPlantilla() {
  const { user } = renderConProviders(
    <>
      <Routes>
        <Route
          path="/proyectos/:id/*"
          element={
            <>
              <Link to="/proyectos/2">Otro proyecto</Link>
              <DialogoAvisosPlantilla />
            </>
          }
        />
      </Routes>
      <Toaster />
    </>,
    { ruta: "/proyectos/1/workspace" },
  );
  act(() =>
    avisarPlantillas("Plantillas agregadas al presupuesto", [
      {
        plantillaNombre: "Losa",
        advertencias: [
          avisoMartillo,
          {
            insumoCodigo: "MAT-1",
            motivo: "no-existe-en-base-proyecto",
            mensaje: "«Cal» (kg) no está disponible en la base de insumos.",
          },
        ],
      },
    ]),
  );
  expect(await screen.findByText("Insumos: 1 sin precio · 1 con otro precio")).toBeInTheDocument();
  return user;
}

it("el aviso es corto y abre el detalle", async () => {
  const user = await usarPlantilla();
  expect(screen.queryByText(/«Cal»/)).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Ver detalle" }));
  const detalle = await screen.findByRole("dialog", { name: "Insumos de las plantillas" });
  expect(detalle).toHaveTextContent("Sin precio (1)");
  expect(detalle).toHaveTextContent("MAT-1: «Cal» (kg) no está disponible en la base de insumos.");
  expect(detalle).toHaveTextContent("En Losa");
  expect(detalle).toHaveTextContent("$6.125 en tu proyecto, $4.85 en la base");
  expect(detalle).not.toHaveTextContent("Con otro código");
});

it("el aviso desaparece al cambiar de proyecto", async () => {
  const user = await usarPlantilla();
  await user.click(screen.getByRole("link", { name: "Otro proyecto" }));
  await expect.poll(() => screen.queryByText(/1 sin precio/)).not.toBeInTheDocument();
});
