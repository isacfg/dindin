import { useRef, useState, type KeyboardEvent } from "react";
import type { Category, Entry, FixedExpense, PayableDetails } from "../../shared/domain.ts";
import { formatCentsForInput, formatCurrencyBRL } from "../../shared/currency.ts";
import { AmountInput, MaskedAmount, useAmountsHidden } from "../components/AmountPrivacy.tsx";
import { payableEmojis } from "../../shared/payable-emoji.ts";

export type AccountRow = Pick<Entry, "id" | "description" | "amountCents" | "categoryId"> & {
  details: PayableDetails;
  debtor?: string;
  affectsBalance?: boolean;
  fixed?: true;
};

export function accountRow(entry: Entry): AccountRow | null {
  if (entry.payable) return { ...entry, details: entry.payable };
  if (!entry.receivable) return null;
  const { debtor, receivedOn, affectsBalance, ...details } = entry.receivable;
  return { ...entry, debtor, affectsBalance, details: { ...details, paidOn: receivedOn, purchasedOn: null } };
}

export function fixedAccountRow(expense: FixedExpense): AccountRow {
  return {
    ...expense,
    fixed: true,
    details: { dueOn: expense.dueOn, purchasedOn: null, paidOn: null, note: "" },
  };
}

export interface PayableRowValues {
  emoji: string;
  description: string;
  amount: string;
  categoryId: string;
  debtor: string;
  affectsBalance: string;
  dueOn: string;
  purchasedOn: string;
  note: string;
  paidOn: string;
}

export function payableRowValues(entry: AccountRow): PayableRowValues {
  return {
    emoji: entry.details.emoji ?? "",
    description: entry.description,
    amount: formatCentsForInput(entry.amountCents),
    categoryId: entry.categoryId ?? "",
    debtor: entry.debtor ?? "",
    affectsBalance: entry.affectsBalance ? "yes" : "no",
    dueOn: entry.details.dueOn,
    purchasedOn: entry.details.purchasedOn ?? "",
    note: entry.details.note,
    paidOn: entry.details.paidOn ?? "",
  };
}

interface PayableRowProps {
  values: PayableRowValues;
  categories: readonly Category[];
  today: string;
  draft?: boolean;
  receiving?: boolean;
  fixed?: boolean;
  suggestedEmoji?: PayableDetails["suggestedEmoji"];
  saving: boolean;
  onChange: (key: keyof PayableRowValues, value: string) => void;
}

interface CellProps {
  value: string;
  label: string;
  text?: string;
  type?: "text" | "date";
  options?: readonly { value: string; label: string }[];
  maxLength?: number;
  max?: string;
  decimal?: boolean;
  badge?: string;
  draft: boolean;
  saving: boolean;
  autofocus?: boolean;
  readOnly?: boolean;
  onChange: (value: string) => void;
}

const fieldClass = "h-7 w-full min-w-0 rounded-sm bg-ground px-1 text-xs outline-none focus-visible:ring-1 focus-visible:ring-accent-limao";
const categoryBadge = "rounded bg-surface-frost px-1.5 py-0.5 text-ink-muted";

function Cell({
  value, label, text = value, type = "text", options, maxLength, max, decimal, badge,
  draft, saving, autofocus, readOnly, onChange,
}: CellProps) {
  const amountsHidden = useAmountsHidden();
  const masked = decimal && amountsHidden;
  const [editing, setEditing] = useState(false);
  const focusTrigger = useRef(false);
  const finished = useRef(false);

  function close(restoreFocus: boolean) {
    finished.current = true;
    focusTrigger.current = restoreFocus;
    setEditing(false);
  }

  function save(next: string, restoreFocus: boolean) {
    if (finished.current) return;
    close(restoreFocus);
    if (next !== value) onChange(next);
  }

  function handleKey(event: KeyboardEvent<HTMLInputElement | HTMLSelectElement>) {
    if (draft || event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close(true);
    } else if (event.key === "Enter") {
      event.preventDefault();
      save(event.currentTarget.value, true);
    }
  }

  if (readOnly) {
    return <div className={`flex min-h-7 items-center px-1 ${decimal ? "justify-end" : ""}`} title={masked ? undefined : text}>
      <span className={`truncate ${badge ?? ""}`}>{masked ? <MaskedAmount /> : text || "–"}</span>
    </div>;
  }

  if (!draft && !editing) {
    return (
      <button
        ref={node => {
          if (node && focusTrigger.current && !saving) {
            focusTrigger.current = false;
            node.focus();
          }
        }}
        type="button"
        disabled={saving}
        aria-label={`Editar ${label}`}
        title={masked ? undefined : text || "Editar"}
        className={`flex min-h-7 w-full min-w-0 items-center overflow-hidden rounded-sm px-1 text-left hover:bg-surface-frost focus-visible:outline focus-visible:outline-accent-limao ${decimal ? "justify-end" : ""}`}
        onClick={() => { finished.current = false; setEditing(true); }}
      >
        <span className={`truncate ${badge ?? (text ? "" : "text-ink-muted")}`}>{masked ? <MaskedAmount /> : text || "–"}</span>
      </button>
    );
  }

  if (options) {
    return (
      <select
        className={fieldClass}
        aria-label={label}
        autoFocus={!draft}
        value={draft ? value : undefined}
        defaultValue={draft ? undefined : value}
        disabled={saving}
        onKeyDown={handleKey}
        onChange={event => {
          if (draft) onChange(event.target.value);
          else save(event.target.value, true);
        }}
        onBlur={() => { if (!draft && !finished.current) close(false); }}
      >
        {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    );
  }

  const Input = decimal ? AmountInput : "input";
  return (
    <Input
      className={`${fieldClass} ${decimal ? "text-right" : ""}`}
      aria-label={label}
      title={label}
      type={type}
      autoFocus={!draft || autofocus}
      value={draft ? value : undefined}
      defaultValue={draft ? undefined : value}
      maxLength={maxLength}
      max={max}
      inputMode={decimal ? "decimal" : undefined}
      disabled={saving}
      onKeyDown={handleKey}
      onChange={event => { if (draft) onChange(event.target.value); }}
      onBlur={event => { if (!draft) save(event.target.value, false); }}
    />
  );
}

function dateLabel(date: string) {
  return date ? date.split("-").reverse().join("/") : "";
}

export function PayableRow({ values, categories, today, draft = false, receiving = false, fixed = false, suggestedEmoji, saving, onChange }: PayableRowProps) {
  const category = categories.find(item => item.id === values.categoryId);
  const suggestion = suggestedEmoji ?? "🧾";
  const labelSuffix = draft ? "da nova conta" : `de ${values.description}`;
  const common = { draft, saving, readOnly: fixed };
  const settledLabel = receiving ? "Recebido" : "Pago";
  const set = (key: keyof PayableRowValues) => (value: string) => onChange(key, value);

  return (
    <tr className={draft ? "bg-accent-limao-soft" : "hover:bg-ground"}>
      <td><Cell {...common} label={`emoji ${labelSuffix}`} value={values.emoji} text={values.emoji || suggestion} onChange={value => onChange("emoji", value === "gemini" ? "" : value)} options={[
        { value: "", label: `${suggestion} Auto` },
        ...(!draft && !suggestedEmoji ? [{ value: "gemini", label: "Sugerir emoji com Gemini" }] : []),
        ...payableEmojis.map(emoji => ({ value: emoji, label: emoji })),
      ]} /></td>
      <th scope="row" className="font-semibold"><Cell {...common} label={`${receiving ? "descrição" : "despesa"} ${labelSuffix}`} value={values.description} onChange={set("description")} maxLength={120} autofocus /></th>
      <td className="tabular-nums"><Cell {...common} label={`valor ${labelSuffix}`} value={values.amount} text={draft ? "" : formatCurrencyBRL(Math.round(Number(values.amount.replace(",", ".")) * 100))} onChange={set("amount")} decimal /></td>
      <td>{receiving ? <Cell {...common} label={`devedor ${labelSuffix}`} value={values.debtor} onChange={set("debtor")} maxLength={120} /> : <Cell {...common} label={`categoria ${labelSuffix}`} value={values.categoryId} text={category?.name ?? ""} onChange={set("categoryId")} badge={category ? categoryBadge : undefined} options={[
        { value: "", label: "Classificar com Gemini" },
        ...categories.map(item => ({ value: item.id, label: item.name })),
      ]} />}</td>
      <td className="tabular-nums"><Cell {...common} label={`vencimento ${labelSuffix}`} value={values.dueOn} text={dateLabel(values.dueOn)} onChange={set("dueOn")} type="date" /></td>
      {!receiving && <td className="tabular-nums"><Cell {...common} label={`compra ${labelSuffix}`} value={values.purchasedOn} text={dateLabel(values.purchasedOn)} onChange={set("purchasedOn")} type="date" /></td>}
      <td><Cell {...common} label={`comentário ${labelSuffix}`} value={values.note} onChange={set("note")} maxLength={500} /></td>
      <td><Cell {...common} label={`status ${labelSuffix}`} value={values.paidOn ? "paid" : "pending"} text={fixed ? "Fixo" : values.paidOn ? settledLabel : "Pendente"} badge={values.paidOn ? "rounded bg-accent-limao-soft px-1.5 py-0.5 text-accent-limao-text" : categoryBadge} options={[
        { value: "pending", label: "Pendente" },
        { value: "paid", label: settledLabel },
      ]} onChange={value => onChange("paidOn", value === "paid" ? values.paidOn || today : "")} /></td>
      <td className="tabular-nums"><Cell {...common} label={`${receiving ? "recebimento" : "pagamento"} ${labelSuffix}`} value={values.paidOn} text={dateLabel(values.paidOn)} onChange={set("paidOn")} type="date" max={today} /></td>
      {receiving && <td><Cell {...common} label={`efeito no saldo ${labelSuffix}`} value={values.affectsBalance}
        text={values.affectsBalance === "yes" ? "Somar ao saldo" : "Só controle"} onChange={set("affectsBalance")} options={[
          { value: "no", label: "Só controle" },
          { value: "yes", label: "Somar ao saldo" },
        ]} /></td>}
    </tr>
  );
}
