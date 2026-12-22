import { useState } from "react";
import type { ApuResponse } from "@/api/contract";
import { formatearMoneda, formatearPorcentaje } from "@/lib/decimal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { TarjetaTabla } from "@/components/comunes/TarjetaTabla";
import { Edit2Icon, CalculatorIcon } from "lucide-react";
import { mensajeDeError } from "@/lib/manejoErrores";
import {
  ESCALA_PORCENTAJE,
  MENSAJE_DECIMALES_PORCENTAJE,
  cabeEnPorcentajeGuardado,
  mensajeEntradaDecimal,
  parsearEntradaNumerica,
  porcentajeAFraccionDecimal,
  fraccionAPorcentaje,
} from "@/lib/decimal";

interface PieTotalesProps {
  apu: ApuResponse;
  onEditarPorcentajeCi: (valor: string | null) => Promise<void>;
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

export function PieTotales({
  apu,
  onEditarPorcentajeCi,
  onAbrirDesglose,
  ciIndividualHabilitado = false,
  porcentajeCiProyecto,
}: PieTotalesProps) {
  const [editandoCi, setEditandoCi] = useState(false);
  const [ciValor, setCiValor] = useState("");
  const [ciError, setCiError] = useState("");
  const editando = ciIndividualHabilitado && editandoCi;

  const iniciarEdicionCi = () => {
    setCiValor(
      apu.porcentajeIndirecto != null ? String(fraccionAPorcentaje(apu.porcentajeIndirecto)) : "",
    );
    setCiError("");
    setEditandoCi(true);
  };

  const guardarCi = async () => {
    const trimmed = ciValor.trim();
    // Vacío hereda el CI del proyecto; 0 es un valor propio (0 %) y se guarda.
    let valor: string | null = null;
    if (trimmed !== "") {
      const pct = parsearEntradaNumerica(trimmed, ESCALA_PORCENTAJE);
      if (pct === null || !cabeEnPorcentajeGuardado(pct)) {
        setCiError(pct === null ? mensajeEntradaDecimal(trimmed) : MENSAJE_DECIMALES_PORCENTAJE);
        return;
      }
      valor = porcentajeAFraccionDecimal(pct);
    }
    try {
      await onEditarPorcentajeCi(valor);
      setEditandoCi(false);
    } catch (error) {
      setCiError(mensajeDeError(error, "No se pudo guardar el % CI"));
    }
  };

  const cancelarEdicionCi = () => {
    setEditandoCi(false);
  };

  return (
    <div className="flex flex-col gap-3">
      <TarjetaTabla titulo="Costo unitario">
        <div className="flex flex-col gap-2.5 p-4 text-sm">
          <Linea etiqueta="Costo Directo" valor={formatearMoneda(apu.costoDirecto)} />

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1 text-muted-foreground">
                % CI
                {ciIndividualHabilitado && (
                  <button
                    type="button"
                    aria-label="Editar porcentaje de indirectos"
                    onClick={iniciarEdicionCi}
                    className="text-primary hover:underline"
                  >
                    <Edit2Icon className="size-3" />
                  </button>
                )}
              </span>
              {editando ? (
                <div className="flex items-center gap-1">
                  {/* Texto, no `type="number"`: ese input pinta el decimal con el
                      separador del locale del navegador (en español, «12,5») y el
                      requisito es punto siempre. `parsearEntradaNumerica` en
                      `guardarCi` ya acepta las dos formas. */}
                  <Input
                    className="h-7 w-20 text-right text-xs"
                    type="text"
                    inputMode="decimal"
                    value={ciValor}
                    onChange={(e) => setCiValor(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") guardarCi();
                      if (e.key === "Escape") cancelarEdicionCi();
                    }}
                    // oxlint-disable-next-line jsx-a11y/no-autofocus -- inline edit triggered by user click
                    autoFocus
                  />
                  <Button size="xs" variant="ghost" onClick={guardarCi}>
                    OK
                  </Button>
                  <Button size="xs" variant="ghost" onClick={cancelarEdicionCi}>
                    X
                  </Button>
                </div>
              ) : (
                <span className="flex items-center gap-2">
                  <span className="num font-medium">
                    {formatearPorcentaje(apu.porcentajeIndirectoEfectivo)}
                  </span>
                  {apu.porcentajeIndirecto != null && (
                    <Badge variant="secondary">Valor propio</Badge>
                  )}
                </span>
              )}
            </div>
            {editando && ciError && (
              <p role="alert" className="text-right text-xs text-destructive">
                {ciError}
              </p>
            )}
            {ciIndividualHabilitado && !editando && apu.porcentajeIndirecto != null && (
              <Button
                variant="ghost"
                size="xs"
                className="self-end text-muted-foreground"
                onClick={() => onEditarPorcentajeCi(null)}
              >
                Usar valor del proyecto
                {porcentajeCiProyecto != null && ` (${formatearPorcentaje(porcentajeCiProyecto)})`}
              </Button>
            )}
          </div>

          <Linea etiqueta="Costo Indirecto" valor={formatearMoneda(apu.costoIndirecto)} />
        </div>

        <div className="flex items-baseline justify-between gap-3 border-t bg-muted/60 px-4 py-3.5">
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold">Costo Total</span>
            <span className="text-xs font-normal text-muted-foreground">por {apu.unidad}</span>
          </span>
          <span className="num text-2xl font-semibold tracking-tight">
            {formatearMoneda(apu.costoTotal)}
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
