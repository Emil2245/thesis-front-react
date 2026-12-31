import { useState } from "react";
import type { ApuResponse, ReglaRedondeo } from "@/api/contract";
import { COSTO_TOTAL, decimalesDe } from "@/lib/redondeo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { TarjetaTabla } from "@/components/comunes/TarjetaTabla";
import { CalculatorIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { CAMPO_EDITABLE } from "./CeldaEditable";
import { mensajeDeError } from "@/lib/manejoErrores";
import {
  MENSAJE_DECIMALES_PORCENTAJE_CALCULO,
  cabeEnPorcentajeCalculo,
  formatearMoneda,
  formatearPorcentajeCalculo,
  mensajeEntradaDecimal,
  parsearPorcentaje,
  porcentajeAFraccionDecimal,
  fraccionAPorcentaje,
} from "@/lib/decimal";

interface PieTotalesProps {
  apu: ApuResponse;
  /** Regla de redondeo del proyecto: fija los decimales de cada cifra. */
  regla?: ReglaRedondeo;
  onEditarPorcentajeCi: (valor: string | null) => Promise<void>;
  /** Sin esta función el % de herramienta menor solo se muestra. */
  onEditarPorcentajeHm?: (valor: string | null) => Promise<void>;
  onAbrirDesglose: () => void;
  ciIndividualHabilitado?: boolean;
  /** %CI del proyecto: el APU sólo trae el efectivo, que con valor propio es el suyo. */
  porcentajeCiProyecto?: number | null;
}

function Linea({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{etiqueta}</span>
      <span className="num font-medium">{valor}</span>
    </div>
  );
}

interface PorcentajeEditableProps {
  etiqueta: string;
  /** Nombre accesible del botón de editar. */
  etiquetaEditar: string;
  /** Valor propio del APU; ausente cuando hereda el del proyecto. */
  propio?: number | null;
  efectivo?: number;
  delProyecto?: number | null;
  editable: boolean;
  onGuardar: (valor: string | null) => Promise<void>;
  mensajeError: string;
}

/** Porcentaje que el APU hereda del proyecto y puede sustituir por uno propio. */
function PorcentajeEditable({
  etiqueta,
  etiquetaEditar,
  propio,
  efectivo,
  delProyecto,
  editable,
  onGuardar,
  mensajeError,
}: PorcentajeEditableProps) {
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState("");
  const [error, setError] = useState("");
  const editando = editable && abierto;

  const iniciar = () => {
    setTexto(propio != null ? String(fraccionAPorcentaje(propio)) : "");
    setError("");
    setAbierto(true);
  };

  const enviar = async (valor: string | null) => {
    try {
      await onGuardar(valor);
      setAbierto(false);
      setError("");
    } catch (e) {
      setError(mensajeDeError(e, mensajeError));
    }
  };

  const guardar = async () => {
    const trimmed = texto.trim();
    // Vacío hereda el valor del proyecto; 0 es un valor propio (0 %) y se guarda.
    if (trimmed === "") return enviar(null);
    const pct = parsearPorcentaje(trimmed);
    if (pct === null || !cabeEnPorcentajeCalculo(pct)) {
      setError(
        pct === null ? mensajeEntradaDecimal(trimmed) : MENSAJE_DECIMALES_PORCENTAJE_CALCULO,
      );
      return;
    }
    await enviar(porcentajeAFraccionDecimal(pct));
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-muted-foreground">{etiqueta}</span>
        {editando ? (
          <div className="flex items-center gap-1">
            {/* Texto, no `type="number"`: ese input pinta el decimal con el
                separador del locale del navegador (en español, «12,5») y el
                requisito es punto siempre. `parsearPorcentaje` en
                `guardar` ya acepta las dos formas. */}
            <Input
              className="h-7 w-20 text-right text-xs"
              type="text"
              inputMode="decimal"
              data-celda-en-edicion
              aria-label={etiqueta}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") guardar();
                if (e.key === "Escape") setAbierto(false);
              }}
              // oxlint-disable-next-line jsx-a11y/no-autofocus -- inline edit triggered by user click
              autoFocus
            />
            <Button size="xs" variant="ghost" onClick={guardar}>
              OK
            </Button>
            <Button size="xs" variant="ghost" onClick={() => setAbierto(false)}>
              X
            </Button>
          </div>
        ) : (
          <span className="flex items-center gap-2">
            {propio != null && <Badge variant="secondary">Valor propio</Badge>}
            {editable ? (
              <button
                type="button"
                aria-label={etiquetaEditar}
                onClick={iniciar}
                className={cn(
                  CAMPO_EDITABLE,
                  "w-20 cursor-text font-medium transition-colors outline-none hover:border-ring focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
                )}
              >
                {formatearPorcentajeCalculo(efectivo)}
              </button>
            ) : (
              <span className="num font-medium">{formatearPorcentajeCalculo(efectivo)}</span>
            )}
          </span>
        )}
      </div>
      {error && (
        <p role="alert" className="text-right text-xs text-destructive">
          {error}
        </p>
      )}
      {editable && !editando && propio != null && (
        <Button
          variant="ghost"
          size="xs"
          className="self-end text-muted-foreground"
          onClick={() => enviar(null)}
        >
          Usar valor del proyecto
          {delProyecto != null && ` (${formatearPorcentajeCalculo(delProyecto)})`}
        </Button>
      )}
    </div>
  );
}

export function PieTotales({
  apu,
  regla,
  onEditarPorcentajeCi,
  onEditarPorcentajeHm,
  onAbrirDesglose,
  ciIndividualHabilitado = false,
  porcentajeCiProyecto,
}: PieTotalesProps) {
  // Solo se separan cuando la regla hace que no sean el mismo número.
  const precioDistinto = apu.precioUnitario !== apu.costoTotal;
  return (
    <div className="flex flex-col gap-3">
      <TarjetaTabla titulo="Costo unitario">
        <div className="flex flex-col gap-2.5 p-4 text-sm">
          <PorcentajeEditable
            etiqueta="% Herramienta menor"
            etiquetaEditar="Editar porcentaje de herramienta menor"
            propio={apu.porcentajeHerramientaMenor}
            efectivo={apu.porcentajeHerramientaMenorEfectivo}
            editable={onEditarPorcentajeHm != null}
            onGuardar={onEditarPorcentajeHm ?? (() => Promise.resolve())}
            mensajeError="No se pudo guardar el % de herramienta menor"
          />

          <Linea
            etiqueta="Costo Directo"
            valor={formatearMoneda(apu.costoDirecto, decimalesDe(regla, "costoDirecto"))}
          />

          <PorcentajeEditable
            etiqueta="% CI"
            etiquetaEditar="Editar porcentaje de indirectos"
            propio={apu.porcentajeIndirecto}
            efectivo={apu.porcentajeIndirectoEfectivo}
            delProyecto={porcentajeCiProyecto}
            editable={ciIndividualHabilitado}
            onGuardar={onEditarPorcentajeCi}
            mensajeError="No se pudo guardar el % CI"
          />

          <Linea
            etiqueta="Costo Indirecto"
            valor={formatearMoneda(apu.costoIndirecto, decimalesDe(regla, "costoIndirecto"))}
          />

          {precioDistinto && (
            <Linea etiqueta="Costo Total" valor={formatearMoneda(apu.costoTotal, COSTO_TOTAL)} />
          )}
        </div>

        <div className="flex items-baseline justify-between gap-3 border-t bg-muted/60 px-4 py-3.5">
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold">
              {precioDistinto ? "Precio unitario" : "Costo Total"}
            </span>
            <span className="text-xs font-normal text-muted-foreground">por {apu.unidad}</span>
          </span>
          <span className="num text-2xl font-semibold tracking-tight">
            {formatearMoneda(apu.precioUnitario, decimalesDe(regla, "precioUnitario"))}
          </span>
        </div>
      </TarjetaTabla>

      <div className="grid gap-2">
        <Button variant="outline" className="w-full" onClick={onAbrirDesglose}>
          <CalculatorIcon data-icon="inline-start" /> Desglose
        </Button>
      </div>
    </div>
  );
}
