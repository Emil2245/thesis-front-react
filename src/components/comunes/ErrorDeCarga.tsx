import { Button } from "@/components/ui/button";
import { EstadoVacio } from "./EstadoVacio";

/** Una lista que no se pudo pedir. No es lo mismo que una lista vacía. */
export function ErrorDeCarga({
  titulo,
  onReintentar,
}: {
  titulo: string;
  onReintentar: () => void;
}) {
  return (
    <div role="alert">
      <EstadoVacio
        titulo={titulo}
        descripcion="Comprueba tu conexión e inténtalo de nuevo."
        accion={
          <Button variant="outline" onClick={onReintentar}>
            Reintentar
          </Button>
        }
      />
    </div>
  );
}
