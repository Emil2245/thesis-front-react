import { describe, expect, it } from "vitest";
import { RUTA_INICIAL, rutaDeRetorno } from "@/features/auth/retorno";

describe("rutaDeRetorno", () => {
  it.each(["/", "/proyectos/1/presupuesto?v=2#total", "/perfil", "/login-ayuda"])(
    "acepta la ruta interna %s",
    (ruta) => expect(rutaDeRetorno(ruta)).toBe(ruta),
  );

  it.each([
    null,
    "",
    "proyectos",
    "https://evil.example",
    "javascript:alert(1)",
    "//evil.example",
    "///evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "/.//evil.example",
    "//",
    "/login",
    "/LOGIN/",
    "/login?retorno=/login",
  ])("con %j va al inicio", (ruta) => expect(rutaDeRetorno(ruta)).toBe(RUTA_INICIAL));
});
