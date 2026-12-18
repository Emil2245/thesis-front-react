import { spawn } from "node:child_process";
import { createServer } from "node:net";

// Mailpit solo existe dentro del clúster: se abre un port-forward en un puerto
// libre al azar (20000–40000) y se publica en MAILPIT_URL para las pruebas.
// Con MAILPIT_URL ya definida no se abre nada.
const CONTEXTO = process.env.K3D_CONTEXT ?? "k3d-propuestas";
const NAMESPACE = process.env.K3D_NAMESPACE ?? "propuestas";

function puertoLibre(puerto: number): Promise<boolean> {
  return new Promise((resolve) => {
    const srv = createServer();
    srv.once("error", () => resolve(false));
    srv.listen(puerto, "127.0.0.1", () => srv.close(() => resolve(true)));
  });
}

async function elegirPuerto(): Promise<number> {
  for (let i = 0; i < 20; i++) {
    const puerto = 20000 + Math.floor(Math.random() * 20000);
    if (await puertoLibre(puerto)) return puerto;
  }
  throw new Error("No se encontró un puerto libre para Mailpit");
}

export default async function globalSetup() {
  if (process.env.MAILPIT_URL) return;
  const puerto = await elegirPuerto();
  const pf = spawn(
    "kubectl",
    [
      "--context",
      CONTEXTO,
      "-n",
      NAMESPACE,
      "port-forward",
      "svc/mailpit",
      `${puerto}:8025`,
      "--address",
      "127.0.0.1",
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  await new Promise<void>((resolve, reject) => {
    let salida = "";
    const plazo = setTimeout(
      () => reject(new Error(`port-forward sin respuesta: ${salida}`)),
      30_000,
    );
    const leer = (d: Buffer) => {
      salida += d.toString();
      if (salida.includes("Forwarding from")) {
        clearTimeout(plazo);
        resolve();
      }
    };
    pf.stdout.on("data", leer);
    pf.stderr.on("data", leer);
    pf.once("exit", (code) => {
      clearTimeout(plazo);
      reject(new Error(`port-forward terminó (${code}): ${salida}`));
    });
  });
  process.env.MAILPIT_URL = `http://127.0.0.1:${puerto}`;
  return async () => {
    pf.kill();
  };
}
