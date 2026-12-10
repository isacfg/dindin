import { createContext, useContext, type ComponentProps } from "react";
import { formatCurrencyBRL } from "../../shared/currency.ts";

export const AmountPrivacy = createContext(false);
export const useAmountsHidden = () => useContext(AmountPrivacy);

export function MaskedAmount() {
  return <><span className="sr-only">Valor oculto</span><span aria-hidden="true" className="inline-block select-none blur-[2px]">R$ •••,••</span></>;
}

export function CurrencyText({ cents }: { cents: number }) {
  return useAmountsHidden() ? <MaskedAmount /> : <>{formatCurrencyBRL(cents)}</>;
}

export function AmountInput(props: ComponentProps<"input">) {
  const hidden = useAmountsHidden();
  return <input {...props} type={hidden ? "password" : "text"} autoComplete={hidden ? "new-password" : "off"} />;
}
