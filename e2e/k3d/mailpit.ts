import { expect } from "@playwright/test";

type Resumen = { ID: string; To: { Address: string }[]; Subject: string };

function base(): string {
  const url = process.env.MAILPIT_URL;
  if (!url) throw new Error("MAILPIT_URL no definida (la abre global-setup.ts)");
  return url;
}

/** Espera el correo de verificación de `email` y devuelve el enlace que trae. */
export async function enlaceDeVerificacion(email: string): Promise<string> {
  let id = "";
  await expect
    .poll(
      async () => {
        const res = await fetch(`${base()}/api/v1/messages?limit=200`);
        const { messages } = (await res.json()) as { messages: Resumen[] };
        const msj = messages.find(
          (m) =>
            m.Subject === "Verifica tu correo" &&
            m.To.some((t) => t.Address.toLowerCase() === email.toLowerCase()),
        );
        id = msj?.ID ?? "";
        return id;
      },
      { message: `correo de verificación para ${email}`, timeout: 30_000 },
    )
    .not.toBe("");
  const res = await fetch(`${base()}/api/v1/message/${id}`);
  const { Text } = (await res.json()) as { Text: string };
  const enlace = Text.match(/https?:\/\/\S+\/verificar-email\?token=[\w-]+/)?.[0];
  if (!enlace) throw new Error(`El correo no trae enlace de verificación:\n${Text}`);
  return enlace;
}
