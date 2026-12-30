import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderConProviders } from "@/test/render";
import { DialogoConfigurarCronograma } from "@/features/cronograma/components/DialogoConfigurarCronograma";
import { DialogoConfirmarReduccion } from "@/features/cronograma/components/DialogoConfirmarReduccion";
import { TablaActividades } from "@/features/cronograma/components/TablaActividades";
import { actividadesFixture, cronogramaFixture, perdidasFixture } from "@/test/fixtures/cronograma";

const HORMIGON = actividadesFixture[3];

// El único punto donde el usuario ve qué avances va a borrar antes de
// confirmar. Con `periodosAfectados` —un campo que el backend no manda— salía
// una lista vacía y se confirmaba a ciegas.
describe("DialogoConfirmarReduccion", () => {
  it("lista las pérdidas del 409: actividad, período y valor", () => {
    renderConProviders(
      <DialogoConfirmarReduccion
        open
        onOpenChange={vi.fn()}
        onConfirm={vi.fn()}
        perdidas={perdidasFixture}
        actividades={cronogramaFixture.actividades}
      />,
    );

    const filas = screen.getAllByRole("row");
    // Una fila de cabecera y una por pérdida.
    expect(filas).toHaveLength(perdidasFixture.length + 1);
    // La primera pérdida es del hormigón, período 4, 25,2253 puntos.
    expect(screen.getByText(HORMIGON.item)).toBeInTheDocument();
    expect(screen.getByText("25.2253 %")).toBeInTheDocument();
  });

  it("si solo cambia la unidad no habla de borrar", () => {
    renderConProviders(
      <DialogoConfirmarReduccion
        open
        onOpenChange={vi.fn()}
        onConfirm={vi.fn()}
        perdidas={[]}
        cambioUnidad={{ actual: "SEMANA", nueva: "MES" }}
        actividades={cronogramaFixture.actividades}
      />,
    );

    expect(screen.queryByRole("row")).not.toBeInTheDocument();
    expect(
      screen.getByText(/No se borra ningún avance\. .*la semana 1 pasa a ser el mes 1/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/se borrarán/)).not.toBeInTheDocument();
  });
});

// `SEMANA` ≤ 520 y `MES` ≤ 120: validar aquí en vez de esperar al 400.
describe("DialogoConfigurarCronograma", () => {
  const configurar = (props: Partial<Parameters<typeof DialogoConfigurarCronograma>[0]> = {}) =>
    renderConProviders(
      <DialogoConfigurarCronograma
        open
        onOpenChange={vi.fn()}
        onConfirm={vi.fn()}
        modo="reconfigurar"
        unidadActual="MES"
        periodosActual={4}
        {...props}
      />,
    );

  it("rechaza 121 meses sin llamar al backend", async () => {
    const onConfirm = vi.fn();
    const { user } = configurar({ onConfirm });

    const periodos = screen.getByLabelText(/número de períodos/i);
    await user.clear(periodos);
    await user.type(periodos, "121");

    expect(screen.getByText(/1 y 120/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cambiar plazo" })).toBeDisabled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("recorta el plazo propuesto al máximo del cronograma", () => {
    configurar({ modo: "crear", periodosActual: 200 });

    expect(screen.getByLabelText(/número de períodos/i)).toHaveValue(120);
    expect(screen.getByRole("button", { name: "Crear" })).toBeEnabled();
  });

  it("acepta 200 semanas, que están dentro del límite de SEMANA", async () => {
    const { user } = configurar({ unidadActual: "SEMANA" });

    const periodos = screen.getByLabelText(/número de períodos/i);
    await user.clear(periodos);
    await user.type(periodos, "200");

    expect(screen.queryByText(/1 y 520/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cambiar plazo" })).toBeEnabled();
  });

  it("manda siempre unidad y períodos: el PUT es un reemplazo completo", async () => {
    const onConfirm = vi.fn();
    const { user } = configurar({ onConfirm });

    await user.click(screen.getByRole("button", { name: "Cambiar plazo" }));

    expect(onConfirm).toHaveBeenCalledWith("MES", 4);
  });
});

describe("TablaActividades", () => {
  const tabla = () =>
    renderConProviders(
      <TablaActividades
        actividades={cronogramaFixture.actividades}
        periodos={cronogramaFixture.numeroPeriodos}
      />,
    );

  it("muestra el código y la unidad, que ya venían y no se pintaban", () => {
    tabla();

    expect(screen.getByText(HORMIGON.codigo)).toBeInTheDocument();
    expect(screen.getAllByText(HORMIGON.unidad).length).toBeGreaterThan(0);
  });

  // `pesoPonderado` son puntos de porcentaje escala 8: 75,6757 se pinta
  // «75,6757 %», no «7.567,57 %» como salía al tratarlo como fracción.
  it("pinta el peso ponderado como puntos de porcentaje, no como fracción", () => {
    tabla();

    expect(screen.getByText("75.6757 %")).toBeInTheDocument();
    expect(screen.queryByText(/7\.567/)).not.toBeInTheDocument();
  });

  // Los avances tampoco son dinero: el precio total sí, y ese sigue en dólares.
  it("pinta los avances como porcentaje y el precio total como dinero", () => {
    tabla();

    expect(screen.getByText("25.2253 %")).toBeInTheDocument();
    expect(screen.getByText("$14,000.00")).toBeInTheDocument();
  });
});
