import { Fragment, type ReactNode } from "react";
import type { FilaVisible } from "@/hooks/useFilasVirtuales";

/** Ocupa el alto de las filas que no están pintadas. */
function Hueco({ alto, columnas }: { alto: number; columnas: number }) {
  if (alto <= 0) return null;
  return (
    <tr aria-hidden="true">
      <td colSpan={columnas} style={{ height: alto, padding: 0 }} />
    </tr>
  );
}

/** Filas de `useFilasVirtuales` dentro de un `<tbody>`, con el espacio de las que faltan. */
export function FilasVirtuales({
  filas,
  final,
  columnas,
  children,
}: {
  filas: FilaVisible[];
  final: number;
  columnas: number;
  children: (indice: number) => ReactNode;
}) {
  return (
    <>
      {filas.map(({ clave, indice, hueco }) => (
        <Fragment key={clave}>
          <Hueco alto={hueco} columnas={columnas} />
          {children(indice)}
        </Fragment>
      ))}
      <Hueco alto={final} columnas={columnas} />
    </>
  );
}
