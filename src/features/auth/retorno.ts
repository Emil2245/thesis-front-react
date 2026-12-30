export const RUTA_INICIAL = "/proyectos";

/**
 * A dónde ir tras iniciar sesión. `retorno` viene en la URL y cualquiera puede escribirlo: solo se
 * acepta una ruta de la aplicación. Se resuelve como lo haría el navegador, que lee `/\x` como `//x`
 * e ignora tabuladores, y no se vuelve a `/login`.
 */
export function rutaDeRetorno(retorno: string | null): string {
  if (!retorno?.startsWith("/") || !URL.canParse(retorno, window.location.origin)) {
    return RUTA_INICIAL;
  }
  const { origin, pathname, search, hash } = new URL(retorno, window.location.origin);
  const externa = origin !== window.location.origin || pathname.startsWith("//");
  if (externa || /^\/login(\/|$)/i.test(pathname)) return RUTA_INICIAL;
  return pathname + search + hash;
}
