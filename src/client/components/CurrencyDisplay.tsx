import { MaskedAmount, useAmountsHidden } from "./AmountPrivacy.tsx";
import { splitCurrencyParts } from "../../shared/index.ts";

export interface CurrencyDisplayProps {
  cents: number;
  testId?: string;
  className?: string;
  integerClassName?: string;
  mutedClassName?: string;
}

/**
 * Exibe valor monetário seguindo a regra Centavos Recede (DESIGN.md):
 * parte inteira lidera em peso 800 e prefixo R$ + centavos recuam em escala e tom.
 */
export function CurrencyDisplay({
  cents,
  testId,
  className = "",
  integerClassName = "text-ink",
  mutedClassName = "text-ink-soft",
}: CurrencyDisplayProps) {
  const hidden = useAmountsHidden();
  const { sign, symbol, integerPart, decimalPart } = splitCurrencyParts(cents);

  return (
    <span
      data-testid={testId}
      className={`inline-flex items-baseline font-display font-extrabold tracking-[-0.035em] tabular-nums ${className}`.trim()}
    >
      {hidden ? <MaskedAmount /> : <>
      <span className={`mr-1.5 text-[0.52em] font-bold ${mutedClassName}`}>
        {sign}
        {symbol}{" "}
      </span>
      <span className={integerClassName}>{integerPart}</span>
      <span className={`text-[0.63em] font-bold ${mutedClassName}`}>
        {decimalPart}
      </span>
      </>}
    </span>
  );
}
