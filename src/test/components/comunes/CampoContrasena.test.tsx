import { expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { renderConProviders } from "@/test/render";
import { CampoContrasena } from "@/components/comunes/CampoContrasena";

it("muestra y oculta la contraseña sin perder lo escrito ni enviar el formulario", async () => {
  let envios = 0;
  const { user } = renderConProviders(
    <form
      onSubmit={(e) => {
        e.preventDefault();
        envios++;
      }}
    >
      <label htmlFor="clave">Contraseña</label>
      <CampoContrasena id="clave" />
    </form>,
  );
  const campo = screen.getByLabelText("Contraseña");
  await user.type(campo, "abc12345");
  expect(campo).toHaveAttribute("type", "password");

  await user.click(screen.getByRole("button", { name: "Mostrar contraseña" }));
  expect(campo).toHaveAttribute("type", "text");
  expect(campo).toHaveValue("abc12345");

  await user.click(screen.getByRole("button", { name: "Ocultar contraseña" }));
  expect(campo).toHaveAttribute("type", "password");
  expect(envios).toBe(0);
});
