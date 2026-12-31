import { expect, test } from "@playwright/test";
import { sinViolacionesA11y } from "./axe";

const API = "http://localhost:8080/api/v1";

test.describe("smoke", () => {
  test.beforeEach(async ({ page }) => {
    await page.route(`${API}/auth/refresh`, (route) =>
      route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({
          codigo: "token-invalido-o-expirado",
          mensaje: "Refresh token inválido o expirado",
        }),
      }),
    );
  });

  test("login page carga con formulario", async ({ page }) => {
    await page.goto("/login", { waitUntil: "networkidle" });
    await expect(page.getByLabel(/correo/i)).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole("button", { name: /ingresar/i })).toBeVisible();
  });

  test("login page no tiene violaciones a11y críticas o serias", async ({ page }) => {
    await page.goto("/login", { waitUntil: "networkidle" });
    await expect(page.getByLabel(/correo/i)).toBeVisible({ timeout: 10000 });
    await sinViolacionesA11y(page);
  });

  test("login con credenciales inválidas muestra error", async ({ page }) => {
    await page.route(`${API}/auth/login`, (route) =>
      route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({
          codigo: "credenciales-invalidas",
          mensaje: "Correo o contraseña incorrectos",
        }),
      }),
    );
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.getByLabel(/correo/i).fill("bad@test.com");
    await page.getByLabel("Contraseña", { exact: true }).fill("wrong");
    await page.getByRole("button", { name: /ingresar/i }).click();
    await expect(page.getByText("Correo o contraseña incorrectos")).toBeVisible({
      timeout: 10000,
    });
  });
});
