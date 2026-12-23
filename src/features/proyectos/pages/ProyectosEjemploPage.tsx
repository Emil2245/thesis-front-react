import { Link } from "react-router-dom";
import { EncabezadoPagina } from "@/components/comunes/EncabezadoPagina";
import { EstadoVacio } from "@/components/comunes/EstadoVacio";
import { Button } from "@/components/ui/button";
import { ProyectosEjemplo } from "../components/ProyectosEjemplo";

export function ProyectosEjemploPage() {
  return (
    <>
      <EncabezadoPagina
        titulo="Proyectos de ejemplo"
        acciones={
          <Button variant="outline" asChild>
            <Link to="/proyectos">Volver a mis proyectos</Link>
          </Button>
        }
      />
      <ProyectosEjemplo
        vacio={
          <EstadoVacio
            titulo="No hay proyectos de ejemplo"
            descripcion="El administrador todavía no ha publicado ninguno."
          />
        }
      />
    </>
  );
}
