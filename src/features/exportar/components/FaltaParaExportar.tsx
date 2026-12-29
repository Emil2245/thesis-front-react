import { Link, useLocation } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import type { RubroRefResponse, ValidacionPresupuestoResponse } from "@/api/contract";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ListaRubros } from "./ListaRubros";

/**
 * Lo que falta para poder descargar, con el enlace a donde se arregla. Un rubro puede fallar por
 * varios motivos: sale una sola vez, con todos.
 */
export function FaltaParaExportar({
  validacion,
  sinCronograma,
  proyectoId,
}: {
  validacion: ValidacionPresupuestoResponse;
  sinCronograma: boolean;
  proyectoId: string | null;
}) {
  const { search } = useLocation();
  const grupos = [
    {
      rubros: validacion.itemsPuCero,
      motivo: "precio unitario cero",
      ruta: "apus",
      enlace: "Completar los APUs",
    },
    {
      rubros: validacion.itemsConFilasPendientes,
      motivo: "filas del APU sin insumo y con precio 0",
      ruta: "apus",
      enlace: "Completar los APUs",
    },
    {
      rubros: validacion.itemsCantidadCero,
      motivo: "cantidad cero",
      ruta: "presupuesto",
      enlace: "Poner las cantidades",
    },
    {
      // Sin cronograma fallan todos: basta con decir que falta.
      rubros: sinCronograma ? [] : validacion.itemsSinActividad,
      motivo: "sin actividad en el cronograma",
      ruta: "cronograma",
      enlace: "Abrir el cronograma",
    },
  ].filter((g) => g.rubros.length > 0);

  const porRubro = new Map<string, RubroRefResponse & { motivo?: string }>();
  for (const { rubros, motivo } of grupos) {
    for (const rubro of rubros) {
      const previo = porRubro.get(rubro.id);
      // Con un solo motivo ya lo dice la línea de arriba.
      if (grupos.length === 1) porRubro.set(rubro.id, rubro);
      else
        porRubro.set(rubro.id, {
          ...rubro,
          motivo: previo ? `${previo.motivo}; ${motivo}` : motivo,
        });
    }
  }

  const enlaceA = (ruta: string, texto: string) => (
    <Link to={`/proyectos/${proyectoId}/${ruta}${search}`} className="font-medium">
      {texto}
    </Link>
  );

  return (
    <Alert variant="destructive">
      <AlertTriangle className="size-4" />
      <AlertTitle>El presupuesto no puede exportarse</AlertTitle>
      <AlertDescription className="mt-2 space-y-3">
        <ul aria-label="Qué falta" className="space-y-1">
          {grupos.map(({ rubros, motivo, ruta, enlace }) => (
            <li key={motivo}>
              {rubros.length} {rubros.length === 1 ? "rubro" : "rubros"}{" "}
              {motivo.startsWith("sin ") ? motivo : `con ${motivo}`}. {enlaceA(ruta, enlace)}
            </li>
          ))}
          {sinCronograma && (
            <li>Falta el cronograma. {enlaceA("cronograma", "Crear el cronograma")}</li>
          )}
        </ul>
        {porRubro.size > 0 && (
          <div className="text-muted-foreground">
            <ListaRubros rubros={[...porRubro.values()]} />
          </div>
        )}
      </AlertDescription>
    </Alert>
  );
}
