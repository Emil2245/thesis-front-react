import { useEffect, useMemo, useState } from "react";
import type { Page, PlantillaApuResumenResponse } from "@/api/contract";
import { useBusquedaPlantillas } from "./usePlantillas";

type Fuente = PlantillaApuResumenResponse["tipo"];

/** El servidor usa los primeros 255 caracteres, sin partir una palabra; más texto solo alargaría la URL. */
const LARGO_MAXIMO = 300;

function useValorDebounced<T>(valor: T, esperaMs: number): T {
  const [debounced, setDebounced] = useState(valor);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(valor), esperaMs);
    return () => window.clearTimeout(timer);
  }, [esperaMs, valor]);

  return debounced;
}

/** Lo escrito, las fuentes y la página de una búsqueda de plantillas, con su resultado. */
export function useBuscadorPlantillas(fuentes: Fuente[] = ["SISTEMA", "PERSONAL"]) {
  const [busqueda, setBusqueda] = useState("");
  const texto = busqueda.trim().slice(0, LARGO_MAXIMO);
  const q = useValorDebounced(texto, 300);
  const [sistema, setSistema] = useState(fuentes.includes("SISTEMA"));
  const [personal, setPersonal] = useState(fuentes.includes("PERSONAL"));
  const [page, setPage] = useState(0);
  const [paginaAnterior, setPaginaAnterior] = useState<
    Page<PlantillaApuResumenResponse> | undefined
  >(undefined);

  const tipos = useMemo(() => {
    const elegidas: Fuente[] = [];
    if (sistema) elegidas.push("SISTEMA");
    if (personal) elegidas.push("PERSONAL");
    return elegidas;
  }, [personal, sistema]);

  const consulta = useBusquedaPlantillas({ q: q || undefined, tipos, page, size: 20 });
  const pagina = consulta.data ?? paginaAnterior;

  const conservarPaginaActual = () => {
    if (consulta.data) setPaginaAnterior(consulta.data);
  };

  return {
    busqueda,
    cambiarBusqueda: (valor: string) => {
      conservarPaginaActual();
      setBusqueda(valor);
      setPage(0);
    },
    sistema,
    personal,
    cambiarFuente: (fuente: Fuente, activo: boolean) => {
      conservarPaginaActual();
      if (fuente === "SISTEMA") setSistema(activo);
      else setPersonal(activo);
      setPage(0);
    },
    page,
    cambiarPagina: (siguiente: number) => {
      conservarPaginaActual();
      setPage(siguiente);
    },
    plantillas: pagina?.contenido ?? [],
    totalPaginas: pagina?.totalPaginas ?? 0,
    sinFuentes: tipos.length === 0,
    cargando: consulta.isFetching,
    error: consulta.isError,
    ocultarResultados: tipos.length > 0 && (texto !== q || (consulta.isFetching && !consulta.data)),
    // El servidor pide todas las palabras a la vez; basta el comienzo de cada una.
    mensajeVacio: q
      ? `No hay plantillas con «${q.length > 60 ? `${q.slice(0, 60)}…` : q}». Prueba con otras palabras o con menos.`
      : "No hay plantillas para estos filtros.",
  };
}

export type BuscadorPlantillas = ReturnType<typeof useBuscadorPlantillas>;
