import { useRef, useState } from "react";
import type { CodigoPerfilRedondeo, ReglaRedondeo } from "@/api/contract";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PASOS_REDONDEO, cumpleModelo2026, mismosPasos, type PasoRedondeo } from "@/lib/redondeo";
import { usePerfilesRedondeo } from "../hooks/useParametros";

const PERSONALIZADO = "PERSONALIZADO";
const DOS_DECIMALES: CodigoPerfilRedondeo = "COSTO_HORA_Y_CADA_COSTO_A_2";

const EXPLICACION: Record<CodigoPerfilRedondeo | typeof PERSONALIZADO, string> = {
  CADA_COSTO_A_2:
    "Cada costo se redondea a 2 decimales antes de sumarlo. Es la regla inicial de todos los proyectos y se puede comprobar con una calculadora.",
  COSTO_HORA_Y_CADA_COSTO_A_2:
    "Igual que «Cada costo a 2», y además redondea a 2 decimales el costo hora y el total de cada rubro.",
  FILAS_A_4:
    "Cada fila se calcula con 4 decimales. El costo directo, los indirectos y el precio unitario se redondean a 2.",
  SOLO_PRECIO_FINAL:
    "Los costos conservan todos sus decimales y solo se redondea el precio unitario, a 2.",
  ESCALONADO_4_3_2:
    "Los subtotales se redondean a 4 decimales, el costo directo y los indirectos a 3 y el precio unitario a 2.",
  PRECIO_A_5: "Cada fila se redondea a 2 decimales y el precio unitario se deja con 5.",
  PERSONALIZADO: "Elige los decimales de cada paso.",
};

const SIN_REDONDEAR = "null";
const OPCIONES_DECIMALES = [2, 3, 4, 5];
const textoDecimales = (valor: number | null) =>
  valor === null ? "Sin redondear" : `${valor} decimales`;

/** Elección de la regla de redondeo: un perfil con nombre o cada paso por separado. */
export function RedondeoCalculos({
  regla,
  onChange,
}: {
  regla: ReglaRedondeo;
  onChange: (regla: ReglaRedondeo) => void;
}) {
  const perfiles = usePerfilesRedondeo();
  const [personalizar, setPersonalizar] = useState(false);
  const estado = useRef<HTMLParagraphElement>(null);

  const perfilActual = perfiles.data?.find((p) => mismosPasos(p.reglaRedondeo, regla));
  const elegido = personalizar || !perfilActual ? PERSONALIZADO : perfilActual.codigo;
  const editable = perfiles.isSuccess && elegido === PERSONALIZADO;

  const cumple = cumpleModelo2026(regla);
  const hayDosDecimales = perfiles.data?.some((p) => p.codigo === DOS_DECIMALES);

  const elegirPerfil = (codigo: string) => {
    const perfil = perfiles.data?.find((p) => p.codigo === codigo);
    setPersonalizar(!perfil);
    // Los empates se eligen aparte: el catálogo los trae siempre hacia arriba.
    if (perfil) onChange({ ...perfil.reglaRedondeo, empates: regla.empates });
  };

  const cambiarPaso = (paso: PasoRedondeo, valor: string) =>
    onChange({ ...regla, [paso]: valor === SIN_REDONDEAR ? null : Number(valor) });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium">
          <h3>Redondeo de los cálculos</h3>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {perfiles.isPending ? (
          <p className="text-sm text-muted-foreground">Cargando perfiles de redondeo…</p>
        ) : perfiles.isError ? (
          <p role="alert" className="text-sm text-destructive">
            No se pudieron cargar los perfiles de redondeo. Recarga la página para cambiarlos.
          </p>
        ) : (
          <Field>
            <Label htmlFor="redondeo-perfil">Perfil de redondeo</Label>
            <Select value={elegido} onValueChange={elegirPerfil}>
              <SelectTrigger id="redondeo-perfil" aria-describedby="redondeo-explicacion">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {perfiles.data.map((p) => (
                  <SelectItem key={p.codigo} value={p.codigo}>
                    {p.nombre}
                  </SelectItem>
                ))}
                <SelectItem value={PERSONALIZADO}>Personalizado</SelectItem>
              </SelectContent>
            </Select>
            <p id="redondeo-explicacion" className="text-sm text-muted-foreground">
              {EXPLICACION[elegido]}
            </p>
          </Field>
        )}

        {editable ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {PASOS_REDONDEO.map(({ paso, etiqueta }) => (
              <Field key={paso}>
                <Label htmlFor={`redondeo-${paso}`}>{etiqueta}</Label>
                <Select
                  value={String(regla[paso])}
                  onValueChange={(valor) => cambiarPaso(paso, valor)}
                >
                  <SelectTrigger id={`redondeo-${paso}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {paso !== "precioUnitario" && (
                      <SelectItem value={SIN_REDONDEAR}>{textoDecimales(null)}</SelectItem>
                    )}
                    {OPCIONES_DECIMALES.map((n) => (
                      <SelectItem key={n} value={String(n)}>
                        {textoDecimales(n)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            ))}
          </div>
        ) : (
          <dl
            aria-label="Decimales de cada paso"
            className="grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2"
          >
            {PASOS_REDONDEO.map(({ paso, etiqueta }) => (
              <div key={paso} className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{etiqueta}</dt>
                <dd className="shrink-0">{textoDecimales(regla[paso])}</dd>
              </div>
            ))}
          </dl>
        )}

        <Field>
          <Label htmlFor="redondeo-empates">Si la cifra termina justo en 5</Label>
          <Select
            value={regla.empates}
            onValueChange={(valor) =>
              onChange({ ...regla, empates: valor as ReglaRedondeo["empates"] })
            }
          >
            <SelectTrigger id="redondeo-empates" aria-describedby="redondeo-empates-ayuda">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="HALF_UP">Hacia arriba: 15.425 → 15.43</SelectItem>
              <SelectItem value="HALF_EVEN">Al par: 15.425 → 15.42</SelectItem>
            </SelectContent>
          </Select>
          <FieldDescription id="redondeo-empates-ayuda">
            Cambiar de perfil no modifica esta elección.
          </FieldDescription>
        </Field>

        <div className="space-y-2 border-t pt-4">
          <p role="status" tabIndex={-1} ref={estado} className="text-sm font-medium">
            Modelo SERCOP 2026 (dos decimales): esta regla {cumple ? "cumple" : "no cumple"}
          </p>
          {!cumple && (
            <p className="text-sm text-muted-foreground">
              El formulario de 2026 pide 2 decimales en todos los importes, y el perfil «Costo hora
              y cada costo a 2» los da. Los procesos anteriores a diciembre de 2026 pueden conservar
              su regla.
            </p>
          )}
          <p className="text-sm text-muted-foreground">
            Aquí solo cuenta la regla: si hay precios importados con más decimales, se avisa al
            exportar.
          </p>
          {!cumple && hayDosDecimales && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                elegirPerfil(DOS_DECIMALES);
                // El botón desaparece: el foco pasa al estado, que ya dice que cumple.
                estado.current?.focus();
              }}
            >
              Usar dos decimales
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
