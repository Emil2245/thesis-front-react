import { readFile } from "node:fs/promises";
import { expect, type Download } from "@playwright/test";

/** Nombres de las entradas de un zip, leídos del directorio central. */
export function entradasZip(buf: Buffer): string[] {
  // Fin del directorio central: firma 0x06054b50, a 22 bytes del final si no hay comentario.
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 0xffff); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("No es un zip: falta el fin del directorio central");
  const total = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const nombres: string[] = [];
  for (let n = 0; n < total; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error(`Entrada ${n} del zip dañada`);
    const largoNombre = buf.readUInt16LE(p + 28);
    const largoExtra = buf.readUInt16LE(p + 30);
    const largoComentario = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    if (buf.readUInt32LE(local) !== 0x04034b50) throw new Error(`Cabecera local ${n} dañada`);
    nombres.push(buf.toString("utf8", p + 46, p + 46 + largoNombre));
    p += 46 + largoNombre + largoExtra + largoComentario;
  }
  return nombres;
}

/** Lee la descarga y comprueba que no está vacía y que su contenido es del tipo esperado. */
export async function comprobarDescarga(descarga: Download, tipo: "xlsx" | "pdf") {
  expect(descarga.suggestedFilename()).toMatch(new RegExp(`\\.${tipo}$`, "i"));
  const ruta = await descarga.path();
  const buf = await readFile(ruta);
  expect(buf.length).toBeGreaterThan(0);
  if (tipo === "xlsx") {
    expect(buf.subarray(0, 4).toString("latin1")).toBe("PK\u0003\u0004");
    const entradas = entradasZip(buf);
    expect(entradas).toContain("[Content_Types].xml");
    expect(entradas).toContain("xl/workbook.xml");
  } else {
    expect(buf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(buf.subarray(-1024).toString("latin1")).toContain("%%EOF");
  }
  return buf.length;
}
