export interface CurrencyParts {
  sign: "" | "-";
  symbol: "R$";
  integerPart: string;
  decimalPart: string;
}

/**
 * Divide um valor inteiro em centavos em partes formatadas para pt-BR,
 * permitindo aplicar a regra Centavos Recede na camada visual.
 */
export function splitCurrencyParts(cents: number): CurrencyParts {
  const safeCents = Math.trunc(cents);
  const sign: "" | "-" = safeCents < 0 ? "-" : "";
  const absCents = Math.abs(safeCents);
  const reais = Math.floor(absCents / 100);
  const centavos = absCents % 100;

  const integerPart = reais.toLocaleString("pt-BR");
  const decimalPart = `,${String(centavos).padStart(2, "0")}`;

  return {
    sign,
    symbol: "R$",
    integerPart,
    decimalPart,
  };
}

export function formatCurrencyBRL(cents: number): string {
  const { sign, symbol, integerPart, decimalPart } = splitCurrencyParts(cents);
  return `${sign}${symbol} ${integerPart}${decimalPart}`;
}

export function formatCompactBRL(cents: number): string {
  const safeCents = Math.trunc(cents);
  const { sign, symbol, integerPart, decimalPart } = splitCurrencyParts(safeCents);
  if (Math.abs(safeCents) % 100 === 0) {
    return `${sign}${symbol} ${integerPart}`;
  }
  return `${sign}${symbol} ${integerPart}${decimalPart}`;
}

export function formatCentsForInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}

export function parseBRLInputToCents(raw: string): number | null {
  const cleaned = raw
    .trim()
    .replace(/R\$/gi, "")
    .replace(/[\s\u00A0]/g, "");
  if (!cleaned) {
    return null;
  }

  let normalized = cleaned;
  if (cleaned.includes(",")) {
    normalized = cleaned.replace(/\./g, "").replace(",", ".");
    if (!/^-?\d+(\.\d{1,2})?$/.test(normalized)) {
      return null;
    }
  } else if (cleaned.includes(".")) {
    if (/^-?\d+\.\d{1,2}$/.test(cleaned)) {
      normalized = cleaned;
    } else if (/^-?\d{1,3}(\.\d{3})+$/.test(cleaned)) {
      normalized = cleaned.replace(/\./g, "");
    } else {
      return null;
    }
  } else if (!/^-?\d+$/.test(cleaned)) {
    return null;
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return null;
  }
  return Math.round(parsed * 100);
}
