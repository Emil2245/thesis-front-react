import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination";

/** Pie de `TarjetaTabla` para listas largas: dice en qué página estás, no solo si hay otra. */
export function PaginacionTabla({
  page,
  totalPaginas,
  onCambiar,
}: {
  page: number;
  totalPaginas: number;
  onCambiar: (page: number) => void;
}) {
  return (
    <>
      <span>
        Página {page + 1} de {totalPaginas}
      </span>
      <Pagination className="mx-0 w-auto">
        <PaginationContent>
          <PaginationItem>
            <Button
              aria-label="Página anterior"
              variant="outline"
              size="icon-sm"
              disabled={page === 0}
              onClick={() => onCambiar(page - 1)}
            >
              <ChevronLeftIcon />
            </Button>
          </PaginationItem>
          <PaginationItem>
            <Button
              aria-label="Página siguiente"
              variant="outline"
              size="icon-sm"
              disabled={page >= totalPaginas - 1}
              onClick={() => onCambiar(page + 1)}
            >
              <ChevronRightIcon />
            </Button>
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </>
  );
}
