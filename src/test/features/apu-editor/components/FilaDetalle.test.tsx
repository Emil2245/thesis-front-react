import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";
import { createEvent, fireEvent, screen, waitFor } from "@testing-library/react";
import { FilaDetalle } from "@/features/apu-editor/components/FilaDetalle";
import { apuDetalleFixture } from "@/test/fixtures/apu";
import { renderConProviders } from "@/test/render";

const detalles = apuDetalleFixture.secciones.find(
  (seccion) => seccion.tipo === "MANO_OBRA",
)!.detalles;

function renderFilas(onReordenarFila = vi.fn(async () => {})) {
  return renderConProviders(
    <table>
      <tbody>
        {detalles.map((detalle, indice) => (
          <FilaDetalle
            key={detalle.id}
            fila={{
              detalle,
              protegida: false,
              heredado: detalle.precioHeredado,
              estado: "estable",
              mensajesValidacion: {},
            }}
            muestraRendimiento
            onEditarCelda={vi.fn(async () => {})}
            onRestaurarHerencia={vi.fn(async () => {})}
            onEliminarFila={vi.fn(async () => {})}
            onReordenarFila={onReordenarFila}
            seccionTipo="MANO_OBRA"
            indice={indice}
            totalFilas={detalles.length}
          />
        ))}
      </tbody>
    </table>,
  );
}

function renderFila(
  cambios: Partial<(typeof detalles)[number]>,
  {
    heredado = true,
    protegida = false,
    ...funciones
  }: { heredado?: boolean; protegida?: boolean } & Partial<
    Pick<
      ComponentProps<typeof FilaDetalle>,
      "onEditarCelda" | "onRestaurarHerencia" | "onEliminarFila"
    >
  > = {},
) {
  return renderConProviders(
    <table>
      <tbody>
        <FilaDetalle
          fila={{
            detalle: { ...detalles[0], ...cambios },
            protegida,
            heredado,
            estado: "estable",
            mensajesValidacion: {},
          }}
          muestraRendimiento
          onEditarCelda={vi.fn(async () => {})}
          onRestaurarHerencia={vi.fn(async () => {})}
          onEliminarFila={vi.fn(async () => {})}
          onReordenarFila={vi.fn(async () => {})}
          seccionTipo="MANO_OBRA"
          indice={1}
          totalFilas={3}
          {...funciones}
        />
      </tbody>
    </table>,
  );
}

describe("FilaDetalle", () => {
  it("muestra el menú contextual con los atajos de orden y respeta los límites", async () => {
    const onReordenarFila = vi.fn(async () => {});
    const { user } = renderFilas(onReordenarFila);
    const primera = screen.getByRole("row", { name: /Albañil/ });

    fireEvent.contextMenu(primera);

    expect(await screen.findByRole("menuitem", { name: /Subir fila/ })).toHaveAttribute(
      "data-disabled",
    );
    await user.click(screen.getByRole("menuitem", { name: /Bajar fila/ }));
    expect(onReordenarFila).toHaveBeenCalledWith(detalles[0].id, 2);
  });

  it("mueve una fila al soltarla sobre otra usando el handle", () => {
    const onReordenarFila = vi.fn(async () => {});
    renderFilas(onReordenarFila);
    const primera = screen.getByRole("row", { name: /Albañil/ });
    const segunda = screen.getByRole("row", { name: /Peón/ });
    const handle = screen.getByRole("button", { name: "Arrastrar Albañil" });
    const dataTransfer = {
      effectAllowed: "",
      dropEffect: "",
      types: ["text/plain"],
      setData: vi.fn(),
      getData: vi.fn(() =>
        JSON.stringify({ detalleId: detalles[0].id, seccionTipo: "MANO_OBRA", indice: 0 }),
      ),
    };

    fireEvent.dragStart(handle, { dataTransfer });
    const drop = createEvent.drop(segunda, { dataTransfer });
    Object.defineProperty(drop, "clientY", { value: 20 });
    fireEvent(segunda, drop);

    expect(primera).toBeInTheDocument();
    expect(dataTransfer.setData).toHaveBeenCalled();
    expect(dataTransfer.getData).toHaveBeenCalled();
    expect(onReordenarFila).toHaveBeenCalledWith(detalles[0].id, 2);
  });

  it("entrar y salir del precio sin escribir confirma el valor exacto importado", async () => {
    const onEditarCelda = vi.fn(async () => {});
    const detalle = { ...detalles[0], precioEfectivo: 4.123457 };
    const { user } = renderConProviders(
      <table>
        <tbody>
          <FilaDetalle
            fila={{
              detalle,
              protegida: false,
              heredado: true,
              estado: "estable",
              mensajesValidacion: {},
            }}
            muestraRendimiento={false}
            onEditarCelda={onEditarCelda}
            onRestaurarHerencia={vi.fn(async () => {})}
            onEliminarFila={vi.fn(async () => {})}
            onReordenarFila={vi.fn(async () => {})}
            seccionTipo="MATERIAL"
            indice={0}
            totalFilas={1}
          />
        </tbody>
      </table>,
    );
    const celda = screen.getByRole("button", { name: "Editar valor 4.12" });
    expect(celda).toHaveAttribute("title", expect.stringContaining("4.123457"));
    await user.click(celda);
    // El foco llega en el siguiente fotograma; sin él, tabular no saca de la celda.
    await waitFor(() => expect(screen.getByRole("textbox")).toHaveFocus());
    await user.tab();
    expect(onEditarCelda).toHaveBeenCalledWith(detalle.id, "precioOverride", "4.123457");
  });

  it("mano de obra permite cambiar el jornal solo en este APU", async () => {
    const onEditarCelda = vi.fn(async () => {});
    const { user } = renderFila({ precioEfectivo: 4.28 }, { onEditarCelda });
    await user.click(screen.getByRole("button", { name: "Editar valor 4.28" }));
    await user.clear(screen.getByRole("textbox"));
    await user.type(screen.getByRole("textbox"), "5{Enter}");
    expect(onEditarCelda).toHaveBeenCalledWith(detalles[0].id, "precioOverride", "5");
  });

  it("solo el precio manual ofrece volver al del insumo", async () => {
    const onRestaurarHerencia = vi.fn(async () => {});
    const { user, unmount } = renderFila({}, { onRestaurarHerencia, heredado: false });
    await user.click(screen.getByRole("button", { name: /Usar el precio del insumo/ }));
    expect(onRestaurarHerencia).toHaveBeenCalledWith(detalles[0].id);
    unmount();
    renderFila({}, { heredado: true });
    expect(screen.queryByRole("button", { name: /Usar el precio del insumo/ })).toBeNull();
  });

  it("el menú de la fila mueve y elimina; el de herramienta menor no elimina", async () => {
    const onEliminarFila = vi.fn(async () => {});
    const { user, unmount } = renderFila({}, { onEliminarFila });
    await user.click(screen.getByRole("button", { name: "Acciones de Albañil" }));
    await user.click(await screen.findByRole("menuitem", { name: "Eliminar fila" }));
    expect(onEliminarFila).toHaveBeenCalledWith(detalles[0].id);
    unmount();
    renderFila({ descripcion: "Herramienta menor" }, { protegida: true });
    expect(screen.queryByRole("button", { name: /Editar valor/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Acciones de Herramienta menor" }));
    expect(await screen.findByRole("menuitem", { name: "Subir fila" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Eliminar fila" })).toBeNull();
  });
});
