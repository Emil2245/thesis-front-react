import { describe, expect, it, vi } from "vitest";
import { renderConProviders } from "@/test/render";
import { act, screen, waitFor } from "@testing-library/react";
import { CeldaEditable } from "@/features/apu-editor/components/CeldaEditable";

describe("CeldaEditable", () => {
  it("muestra el valor recibido cuando no hay error", () => {
    renderConProviders(
      <CeldaEditable value="3.5" onCommit={vi.fn()} editable mensajeError={undefined} />,
    );
    expect(screen.getByLabelText(/Editar valor 3.5/)).toBeInTheDocument();
  });

  it("asocia el mensaje de validación al botón de edición cuando hay error", () => {
    renderConProviders(
      <CeldaEditable value="abc" onCommit={vi.fn()} editable mensajeError="Debe ser mayor que 0" />,
    );
    const boton = screen.getByLabelText(/Editar valor abc/);
    // `aria-invalid` no se admite en `<button>` (WAI-ARIA 1.2): la invalidez
    // se anuncia por el nodo de descripción accesible al que apunta el botón.
    expect(boton).toHaveAttribute("aria-describedby");
    const describedBy = boton.getAttribute("aria-describedby");
    const mensaje = describedBy ? document.getElementById(describedBy) : null;
    expect(mensaje).not.toBeNull();
    expect(mensaje?.textContent).toBe("Debe ser mayor que 0");
  });

  it("asocia el mensaje del servidor cuando la edición falló en el backend", () => {
    renderConProviders(
      <CeldaEditable
        value="0"
        onCommit={vi.fn()}
        editable
        mensajeError="El rendimiento debe ser mayor que 0"
      />,
    );
    const boton = screen.getByLabelText(/Editar valor 0/);
    const describedBy = boton.getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    const mensaje = describedBy ? document.getElementById(describedBy) : null;
    expect(mensaje).not.toBeNull();
    expect(mensaje?.textContent).toBe("El rendimiento debe ser mayor que 0");
  });

  it("sin mensajeError, el botón de edición no expone descripción de error", () => {
    renderConProviders(
      <CeldaEditable value="3.5" onCommit={vi.fn()} editable mensajeError={undefined} />,
    );
    const boton = screen.getByLabelText(/Editar valor 3.5/);
    expect(boton).not.toHaveAttribute("aria-describedby");
  });

  // Triangulación: el error sigue marcado mientras se está editando, porque la
  // invalidez del valor anterior no se "cura" sólo por abrir el input.
  it("preserva aria-invalid mientras se edita un valor con error previo", async () => {
    const { user } = renderConProviders(
      <CeldaEditable value="abc" onCommit={vi.fn()} editable mensajeError="Debe ser mayor que 0" />,
    );
    const boton = screen.getByLabelText(/Editar valor abc/);
    await user.click(boton);
    const input = screen.getByDisplayValue("abc");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute("aria-errormessage");
  });

  // Verificación independiente §2: en modo edición, `aria-describedby` y
  // `aria-errormessage` deben apuntar a un nodo que exista en el DOM. Si la
  // descripción está condicionada a `!editando`, los lectores de pantalla
  // anuncian un id huérfano al entrar al input.
  it("mantiene montado el nodo del mensaje mientras se edita", async () => {
    const { user } = renderConProviders(
      <CeldaEditable value="abc" onCommit={vi.fn()} editable mensajeError="Debe ser mayor que 0" />,
    );
    const boton = screen.getByLabelText(/Editar valor abc/);
    await user.click(boton);
    const input = screen.getByDisplayValue("abc");
    const describedBy =
      input.getAttribute("aria-describedby") ?? input.getAttribute("aria-errormessage");
    expect(describedBy).toBeTruthy();
    // El id al que apunta la celda en modo edición debe estar en el DOM con el
    // texto del mensaje; si la referencia está vacía o apunta a null, falla.
    const nodo = describedBy ? document.getElementById(describedBy) : null;
    expect(nodo).not.toBeNull();
    expect(nodo?.textContent).toBe("Debe ser mayor que 0");
  });

  // Cobertura adicional (hallazgo restante §3): `aria-describedby` Y
  // `aria-errormessage` deben resolver al MISMO nodo montado, no sólo uno de
  // los dos. La aserción anterior caía al primer id no-nulo con `??`; este
  // test exige ambos explícitamente.
  it("ambos aria-describedby y aria-errormessage resuelven al nodo del mensaje en edición", async () => {
    const { user } = renderConProviders(
      <CeldaEditable value="abc" onCommit={vi.fn()} editable mensajeError="Debe ser mayor que 0" />,
    );
    const boton = screen.getByLabelText(/Editar valor abc/);
    await user.click(boton);
    const input = screen.getByDisplayValue("abc");
    const describedBy = input.getAttribute("aria-describedby");
    const errorMessage = input.getAttribute("aria-errormessage");
    expect(describedBy).toBeTruthy();
    expect(errorMessage).toBeTruthy();
    // Ambos ids deben resolver al MISMO <output> montado con el mensaje.
    expect(describedBy).toBe(errorMessage);
    const nodoDescrito = describedBy ? document.getElementById(describedBy) : null;
    const nodoError = errorMessage ? document.getElementById(errorMessage) : null;
    expect(nodoDescrito).not.toBeNull();
    expect(nodoError).not.toBeNull();
    expect(nodoDescrito).toBe(nodoError);
    expect(nodoDescrito?.textContent).toBe("Debe ser mayor que 0");
  });

  it("confirma el valor exacto, no el texto corto, si se sale sin escribir", async () => {
    const onCommit = vi.fn(async () => {});
    const { user } = renderConProviders(
      <CeldaEditable
        value="4.123457"
        texto="4.12"
        ayuda="Valor exacto importado: 4.123457"
        onCommit={onCommit}
        editable
      />,
    );
    await user.click(screen.getByLabelText("Editar valor 4.12"));
    expect(screen.getByDisplayValue("4.12")).toBeInTheDocument();
    expect(screen.getByText("Valor exacto importado: 4.123457")).toBeInTheDocument();
    // El foco llega en el siguiente fotograma; sin él, tabular no saca de la celda.
    await waitFor(() => expect(screen.getByRole("textbox")).toHaveFocus());
    await user.tab();
    expect(onCommit).toHaveBeenLastCalledWith("4.123457");

    await user.click(screen.getByLabelText("Editar valor 4.12"));
    await user.clear(screen.getByDisplayValue("4.12"));
    await user.type(screen.getByRole("textbox"), "4.12{Enter}");
    expect(onCommit).toHaveBeenLastCalledWith("4.12");
  });

  it("si no se pudo guardar, conserva lo escrito para corregirlo o reintentar", async () => {
    const onCommit = vi.fn<(v: string) => Promise<void>>().mockRejectedValue(new Error("sin red"));
    const { user } = renderConProviders(<CeldaEditable value="3.5" onCommit={onCommit} editable />);

    await user.click(screen.getByLabelText("Editar valor 3.5"));
    await user.clear(screen.getByRole("textbox"));
    await user.type(screen.getByRole("textbox"), "12.75{Enter}");
    await user.click(await screen.findByLabelText("Editar valor 12.75"));
    expect(screen.getByRole("textbox")).toHaveValue("12.75");
    await user.type(screen.getByRole("textbox"), "{Enter}");
    expect(onCommit.mock.calls).toEqual([["12.75"], ["12.75"]]);

    // Con Escape se vuelve al guardado.
    await user.click(await screen.findByLabelText("Editar valor 12.75"));
    await user.type(screen.getByRole("textbox"), "{Escape}");
    expect(screen.getByLabelText("Editar valor 3.5")).toBeInTheDocument();
  });

  it("Escape olvida lo escrito y confirma lo guardado para borrar el error", async () => {
    const onCommit = vi.fn(async () => {});
    const { user } = renderConProviders(
      <CeldaEditable value="3.5" onCommit={onCommit} editable mensajeError="Inténtalo de nuevo" />,
    );

    await user.click(screen.getByLabelText("Editar valor 3.5"));
    await user.clear(screen.getByRole("textbox"));
    await user.type(screen.getByRole("textbox"), "12.75{Enter}");
    await user.click(await screen.findByLabelText("Editar valor 12.75"));
    await user.type(screen.getByRole("textbox"), "{Escape}");

    expect(screen.getByLabelText("Editar valor 3.5")).toBeInTheDocument();
    expect(onCommit).toHaveBeenLastCalledWith("3.5");
  });

  it("al guardar bien muestra el valor del servidor, no lo escrito", async () => {
    const { user } = renderConProviders(
      <CeldaEditable value="3.5" onCommit={async () => {}} editable />,
    );

    await user.click(screen.getByLabelText("Editar valor 3.5"));
    await user.clear(screen.getByRole("textbox"));
    await user.type(screen.getByRole("textbox"), "3.50{Enter}");

    expect(await screen.findByLabelText("Editar valor 3.5")).toBeInTheDocument();
  });

  it("el motivo del error se ve, se quita con Escape y vuelve al enfocar la celda", async () => {
    const { user } = renderConProviders(
      <CeldaEditable value="2" onCommit={vi.fn()} editable mensajeError="Debe ser mayor que 0" />,
    );
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Debe ser mayor que 0");

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    await user.tab();
    expect(await screen.findByRole("tooltip")).toBeInTheDocument();
  });

  it("enfocar otras celdas, con o sin error, no cierra el motivo de esta", async () => {
    const { user } = renderConProviders(
      <>
        <CeldaEditable value="1" onCommit={vi.fn()} editable mensajeError="Debe ser mayor que 0" />
        <CeldaEditable value="2" onCommit={vi.fn()} editable />
        <CeldaEditable value="3" onCommit={vi.fn()} editable mensajeError="Inténtalo de nuevo" />
      </>,
    );
    act(() => screen.getByLabelText("Editar valor 1").focus());
    for (const valor of ["2", "3"]) {
      await user.tab();
      expect(screen.getByLabelText(`Editar valor ${valor}`)).toHaveFocus();
    }
    expect(screen.getAllByRole("tooltip").map((t) => t.textContent)).toEqual([
      "Debe ser mayor que 0",
      "Inténtalo de nuevo",
    ]);
  });

  it("Tab guarda y abre la celda siguiente, sin parar en los botones; Mayús+Tab, la anterior", async () => {
    const onCommit = vi.fn(async () => {});
    const { user } = renderConProviders(
      <>
        <CeldaEditable value="1" onCommit={onCommit} editable />
        <button type="button">Acciones</button>
        <CeldaEditable value="2" onCommit={vi.fn(async () => {})} editable />
      </>,
    );
    await user.click(screen.getByLabelText("Editar valor 1"));
    await user.clear(screen.getByRole("textbox"));
    await user.keyboard("5");
    await user.tab();
    expect(onCommit).toHaveBeenCalledExactlyOnceWith("5");
    expect(screen.getByDisplayValue("2")).toHaveFocus();

    await user.tab({ shift: true });
    expect(await screen.findByDisplayValue("1")).toHaveFocus();
  });

  it("tras Enter o Escape el foco se queda en la celda", async () => {
    const { user } = renderConProviders(
      <CeldaEditable value="1" onCommit={vi.fn(async () => {})} editable />,
    );
    for (const tecla of ["{Enter}", "{Escape}"]) {
      await user.click(screen.getByLabelText("Editar valor 1"));
      await user.keyboard(tecla);
      expect(await screen.findByLabelText("Editar valor 1")).toHaveFocus();
    }
  });

  describe("mientras se guarda el valor anterior", () => {
    async function guardarYReabrir() {
      let fallar = () => {};
      const onCommit = vi
        .fn<(v: string) => Promise<void>>(async () => {})
        .mockReturnValueOnce(new Promise((_, rechazar) => (fallar = () => rechazar(new Error()))));
      const celda = (mensajeError?: string) => (
        <CeldaEditable value="1" onCommit={onCommit} editable mensajeError={mensajeError} />
      );
      const { user, rerender } = renderConProviders(celda());
      await user.click(screen.getByLabelText("Editar valor 1"));
      await user.clear(screen.getByRole("textbox"));
      await user.keyboard("5{Enter}");
      await user.click(screen.getByLabelText("Editar valor 5"));
      const fallarCon = (mensaje: string) =>
        act(async () => {
          fallar();
          rerender(celda(mensaje));
        });
      return { user, onCommit, fallarCon };
    }

    it("si falla, no se pierde el campo ni lo que se está escribiendo", async () => {
      const { user, onCommit, fallarCon } = await guardarYReabrir();
      const campo = screen.getByRole("textbox");
      await user.clear(campo);
      await user.keyboard("12");
      await fallarCon("Inténtalo de nuevo");
      expect(campo).toHaveFocus();
      await user.keyboard("5{Enter}");
      await waitFor(() => expect(onCommit.mock.calls).toEqual([["5"], ["125"]]));
    });

    it("salir sin tocar nada no lo envía dos veces", async () => {
      const { user, onCommit } = await guardarYReabrir();
      await user.keyboard("{Enter}");
      expect(screen.getByLabelText("Editar valor 5")).toBeInTheDocument();
      expect(onCommit).toHaveBeenCalledTimes(1);
    });

    it("Escape deja el que se está guardando y, si falla, se puede reintentar", async () => {
      const { user, onCommit, fallarCon } = await guardarYReabrir();
      await user.keyboard("9{Escape}");
      expect(screen.getByLabelText("Editar valor 5")).toBeInTheDocument();
      await fallarCon("Inténtalo de nuevo");
      await user.click(screen.getByLabelText("Editar valor 5"));
      await user.keyboard("{Enter}");
      await waitFor(() => expect(onCommit.mock.calls).toEqual([["5"], ["5"]]));
    });
  });
});
