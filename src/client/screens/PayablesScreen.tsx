import { Search, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { formatCentsForInput, formatCurrencyBRL, parseBRLInputToCents } from "../../shared/currency.ts";
import {
  competenciaSchema,
  savePayableSchema,
  type Category,
  type Competencia,
  type Entry,
  type PayableDetails,
  type SavePayable,
} from "../../shared/domain.ts";
import { shiftCompetencia } from "../../shared/summary.ts";
import type { ApiClient, PayablesClient } from "../adapters/http.ts";
import { FloatingDock, type DockTab } from "../components/FloatingDock.tsx";

interface PayablesScreenProps {
  api: PayablesClient;
  getMonthSummary: ApiClient["getMonthSummary"];
  token: string;
  categories: readonly Category[];
  initialMonth: Competencia;
  today: string;
  onSelectTab: (tab: DockTab) => void;
  onSaved: () => void;
}

type PayableEntry = Entry & { payable: PayableDetails };

const monthFormat = new Intl.DateTimeFormat("pt-BR", { month: "short", year: "numeric", timeZone: "UTC" });
const controlClass = "w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink";

function dateLabel(date: string | null): string {
  return date ? date.split("-").reverse().join("/") : "·";
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Não foi possível carregar ou salvar a conta.";
}

export function PayablesScreen({
  api, getMonthSummary, token, categories, initialMonth, today, onSelectTab, onSaved,
}: PayablesScreenProps) {
  const [entries, setEntries] = useState<PayableEntry[] | null>(null);
  const [month, setMonth] = useState(initialMonth);
  const [allMonths, setAllMonths] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [categoryId, setCategoryId] = useState("");
  const [order, setOrder] = useState("due");
  const [revision, setRevision] = useState(0);
  const [listError, setListError] = useState("");
  const [balance, setBalance] = useState<{ month: Competencia; cents: number; pendingCents: number } | null>(null);
  const [balanceError, setBalanceError] = useState("");
  const [editor, setEditor] = useState<{ entry?: PayableEntry } | null>(null);

  useEffect(() => {
    let active = true;
    api.list(token).then(
      result => {
        if (active) {
          setEntries(result.filter((entry): entry is PayableEntry => Boolean(entry.payable)));
          setListError("");
        }
      },
      error => { if (active) setListError(errorMessage(error)); },
    );
    return () => { active = false; };
  }, [api, token, revision]);

  useEffect(() => {
    if (allMonths) return;
    let active = true;
    getMonthSummary(token, month, "me").then(
      summary => {
        if (active) {
          setBalance({ month, cents: summary.sobraCents, pendingCents: summary.pendingPayablesCents ?? 0 });
          setBalanceError("");
        }
      },
      error => { if (active) setBalanceError(errorMessage(error)); },
    );
    return () => { active = false; };
  }, [getMonthSummary, token, month, allMonths, revision]);

  const categoriesById = new Map(categories.map(category => [category.id, category]));
  const normalizedSearch = search.trim().toLocaleLowerCase("pt-BR");
  const visible = (entries ?? []).filter(entry => {
    const { dueOn, paidOn, note } = entry.payable;
    return (allMonths || dueOn.startsWith(month)) &&
      (!categoryId || entry.categoryId === categoryId) &&
      (status === "all" || (status === "paid" ? paidOn !== null : paidOn === null)) &&
      (!normalizedSearch || `${entry.description} ${note}`.toLocaleLowerCase("pt-BR").includes(normalizedSearch));
  }).sort((first, second) => order === "name"
    ? first.description.localeCompare(second.description, "pt-BR")
    : first.payable.dueOn.localeCompare(second.payable.dueOn) || first.description.localeCompare(second.description, "pt-BR"));
  const visibleTotal = visible.reduce((sum, entry) => sum + entry.amountCents, 0);
  const months = [shiftCompetencia(month, -1), month, shiftCompetencia(month, 1)]
    .filter(option => competenciaSchema.safeParse(option).success);

  async function save(input: SavePayable) {
    await api.save(token, input, editor?.entry?.id);
    setEditor(null);
    setMonth(input.dueOn.slice(0, 7) as Competencia);
    setCategoryId("");
    setSearch("");
    setStatus("all");
    setRevision(value => value + 1);
    onSaved();
  }

  return (
    <div className="dindin-dashboard flex min-h-0 flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-[1240px] items-center px-[22px] pt-6 pb-3 lg:px-8 lg:pt-8">
        <h1 className="font-display text-3xl font-extrabold tracking-tight">Contas a pagar</h1>
      </header>

      <div className="dindin-dashboard-content dindin-payables-content flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-[22px] py-2">
        <div className="flex flex-wrap items-center gap-2" aria-label="Mês de vencimento">
          {months.map(option => (
            <button
              key={option}
              type="button"
              className="rounded-xl border border-border px-3 py-2 text-sm first-letter:uppercase aria-pressed:bg-surface-frost aria-pressed:font-bold"
              aria-pressed={!allMonths && option === month}
              onClick={() => { setMonth(option); setAllMonths(false); }}
            >
              {monthFormat.format(new Date(`${option}-01T00:00:00Z`))}
            </button>
          ))}
          <button
            type="button"
            className="rounded-xl border border-border px-3 py-2 text-sm aria-pressed:bg-surface-frost aria-pressed:font-bold"
            aria-pressed={allMonths}
            onClick={() => setAllMonths(true)}
          >
            Todas
          </button>
          <input
            aria-label="Escolher mês de vencimento"
            type="month"
            className={`${controlClass} max-w-48`}
            value={month}
            onChange={event => {
              const parsed = competenciaSchema.safeParse(event.target.value);
              if (parsed.success) { setMonth(parsed.data); setAllMonths(false); }
            }}
          />
        </div>

        {!allMonths && (balance?.month === month && !balanceError ? (
          <dl className="grid gap-2 sm:grid-cols-3">
            <div className="rounded-xl bg-surface-frost p-3">
              <dt className="text-sm font-semibold text-ink-muted">Sobra prevista</dt>
              <dd className="font-display text-2xl font-bold tabular-nums">{formatCurrencyBRL(balance.cents - balance.pendingCents)}</dd>
            </div>
            <div className="rounded-xl border border-border p-3">
              <dt className="text-sm font-semibold text-ink-muted">Saldo atual do mês</dt>
              <dd className="font-display text-2xl font-bold tabular-nums">{formatCurrencyBRL(balance.cents)}</dd>
            </div>
            <div className="rounded-xl border border-border p-3">
              <dt className="text-sm font-semibold text-ink-muted">A pagar no mês</dt>
              <dd className="font-display text-2xl font-bold tabular-nums">{formatCurrencyBRL(balance.pendingCents)}</dd>
            </div>
          </dl>
        ) : balanceError ? <p role="alert">{balanceError}</p> : <p role="status">Calculando o saldo…</p>)}

        <div className="dindin-card-bordered overflow-hidden rounded-2xl">
          <div className="flex flex-wrap gap-2 border-b border-border p-3">
            <label className="relative min-w-44 flex-1">
              <Search aria-hidden="true" className="absolute top-2.5 left-3 size-4 text-ink-muted" />
              <input className={`${controlClass} pl-9`} aria-label="Buscar contas" placeholder="Buscar contas" type="search" value={search} onChange={event => setSearch(event.target.value)} />
            </label>
            <select className={`${controlClass} sm:w-auto`} aria-label="Filtrar por categoria" value={categoryId} onChange={event => setCategoryId(event.target.value)}>
              <option value="">Todas as categorias</option>
              {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
            <select className={`${controlClass} sm:w-auto`} aria-label="Filtrar por status" value={status} onChange={event => setStatus(event.target.value)}>
              <option value="all">Todos os status</option>
              <option value="pending">Pendentes</option>
              <option value="paid">Pagas</option>
            </select>
            <select className={`${controlClass} sm:w-auto`} aria-label="Ordenar contas" value={order} onChange={event => setOrder(event.target.value)}>
              <option value="due">Por vencimento</option>
              <option value="name">Por despesa</option>
            </select>
          </div>

          {listError ? (
            <div role="alert" className="flex items-center justify-between gap-2 p-4 text-sm">
              {listError}
              <button type="button" className="font-semibold underline" onClick={() => setRevision(value => value + 1)}>Tentar novamente</button>
            </div>
          ) : entries === null ? <p role="status" className="p-4 text-sm">Carregando contas…</p> : (
            <div className="overflow-x-auto focus-visible:outline focus-visible:outline-accent-limao" tabIndex={0} role="region" aria-label="Tabela de contas a pagar">
              <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                <thead className="border-b border-border bg-surface-frost text-xs text-ink-muted">
                  <tr>
                    <th scope="col" className="px-4 py-3">Despesa</th>
                    <th scope="col" className="px-4 py-3 text-right">Valor</th>
                    <th scope="col" className="px-4 py-3">Categoria</th>
                    <th scope="col" className="px-4 py-3">Vencimento</th>
                    <th scope="col" className="px-4 py-3">Data da compra</th>
                    <th scope="col" className="px-4 py-3">Comentário</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map(entry => {
                    const category = entry.categoryId ? categoriesById.get(entry.categoryId) : undefined;
                    return (
                      <tr key={entry.id} className="border-b border-border hover:bg-ground">
                        <th scope="row" className="px-4 py-3 font-semibold">
                          <button type="button" className="text-left hover:underline" onClick={() => setEditor({ entry })}>{entry.description}</button>
                        </th>
                        <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">{formatCurrencyBRL(entry.amountCents)}</td>
                        <td className="px-4 py-3">
                          {category ? (
                            <span className="inline-flex items-center gap-1.5 rounded-md bg-surface-frost px-2 py-1 text-xs font-semibold">
                              <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: `var(--dindin-flavor-${category.flavor})` }} />
                              {category.name}
                            </span>
                          ) : "·"}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap tabular-nums">{dateLabel(entry.payable.dueOn)}</td>
                        <td className="px-4 py-3 whitespace-nowrap tabular-nums">{dateLabel(entry.payable.purchasedOn)}</td>
                        <td className="max-w-56 px-4 py-3 wrap-anywhere text-ink-muted">{entry.payable.note || "·"}</td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            className={`rounded-md px-2 py-1 text-xs font-semibold ${entry.payable.paidOn ? "bg-accent-limao-soft text-accent-limao-text" : "bg-surface-frost text-ink-muted"}`}
                            aria-label={`Alterar status de ${entry.description}`}
                            onClick={() => setEditor({ entry })}
                          >
                            {entry.payable.paidOn ? "Pago" : "Pendente"}
                          </button>
                          {entry.payable.paidOn && <p className="mt-1 text-xs whitespace-nowrap text-ink-muted">{dateLabel(entry.payable.paidOn)}</p>}
                        </td>
                      </tr>
                    );
                  })}
                  {visible.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-ink-muted">Nenhuma conta para os filtros selecionados.</td></tr>}
                </tbody>
                <tfoot className="bg-ground text-xs font-semibold">
                  <tr>
                    <th scope="row" className="px-4 py-3">Total exibido</th>
                    <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">{formatCurrencyBRL(visibleTotal)}</td>
                    <td colSpan={5} className="px-4 py-3 text-ink-muted">{visible.length} {visible.length === 1 ? "conta" : "contas"}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      </div>

      <FloatingDock activeTab="payables" showPayables onSelectTab={onSelectTab} onQuickAdd={() => setEditor({})} quickAddLabel="Nova conta" />
      {editor && (
        <PayableEditor
          entry={editor.entry}
          categories={categories}
          today={today}
          dueOn={today.startsWith(month) ? today : `${month}-01`}
          onClose={() => setEditor(null)}
          onSave={save}
        />
      )}
    </div>
  );
}

interface PayableEditorProps {
  entry?: PayableEntry;
  categories: readonly Category[];
  today: string;
  dueOn: string;
  onClose: () => void;
  onSave: (input: SavePayable) => Promise<void>;
}

function PayableEditor({ entry, categories, today, dueOn, onClose, onSave }: PayableEditorProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [paid, setPaid] = useState(Boolean(entry?.payable.paidOn));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const heading = entry ? "Editar conta" : "Nova conta";

  useEffect(() => { dialog.current?.showModal(); }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    const parsed = savePayableSchema.safeParse({
      description: form.get("description"),
      categoryId: form.get("categoryId"),
      dueOn: form.get("dueOn"),
      purchasedOn: form.get("purchasedOn") || null,
      paidOn: paid ? form.get("paidOn") : null,
      note: form.get("note"),
      amountCents: parseBRLInputToCents(String(form.get("amount") ?? "")),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.path[0] === "amountCents" ? "Informe um valor válido maior que zero." : parsed.error.issues[0]?.message ?? "Confira os campos.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await onSave(parsed.data);
    } catch (failure) {
      setError(errorMessage(failure));
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="payable-editor-title"
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl border border-border bg-surface p-5 text-ink backdrop:bg-black/50"
      onCancel={event => { event.preventDefault(); if (!saving) onClose(); }}
    >
      <div className="mb-4 flex items-center justify-between">
        <h2 id="payable-editor-title" className="font-display text-xl font-bold">{heading}</h2>
        <button type="button" aria-label="Fechar conta" disabled={saving} className="rounded-full p-2 hover:bg-surface-frost" onClick={onClose}><X className="size-5" /></button>
      </div>
      <form onSubmit={submit} className="grid gap-3">
        <label className="grid gap-1 text-sm font-semibold">Despesa
          <input className={controlClass} name="description" defaultValue={entry?.description} required maxLength={120} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-semibold">Valor em reais
            <input className={controlClass} name="amount" inputMode="decimal" placeholder="0,00" defaultValue={entry ? formatCentsForInput(entry.amountCents) : ""} required />
          </label>
          <label className="grid gap-1 text-sm font-semibold">Categoria
            <select className={controlClass} name="categoryId" defaultValue={entry?.categoryId ?? ""} required>
              <option value="" disabled>Selecione uma categoria</option>
              {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">Vencimento
            <input className={controlClass} type="date" name="dueOn" defaultValue={entry?.payable.dueOn ?? dueOn} required />
          </label>
          <label className="grid gap-1 text-sm font-semibold">Data da compra
            <input className={controlClass} type="date" name="purchasedOn" defaultValue={entry?.payable.purchasedOn ?? ""} />
          </label>
          <label className="grid gap-1 text-sm font-semibold">Status
            <select className={controlClass} value={paid ? "paid" : "pending"} onChange={event => setPaid(event.target.value === "paid")}>
              <option value="pending">Pendente</option>
              <option value="paid">Pago</option>
            </select>
          </label>
          {paid && (
            <label className="grid gap-1 text-sm font-semibold">Data do pagamento
              <input className={controlClass} type="date" name="paidOn" max={today} defaultValue={entry?.payable.paidOn ?? today} required />
            </label>
          )}
        </div>
        <label className="grid gap-1 text-sm font-semibold">Comentário
          <textarea className={controlClass} name="note" defaultValue={entry?.payable.note} maxLength={500} rows={2} />
        </label>
        {error && <p role="alert" className="dindin-error-banner rounded-xl px-3 py-2 text-sm">{error}</p>}
        <button type="submit" className="dindin-cta-primary rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50" disabled={saving}>
          {saving ? "Salvando…" : "Salvar conta"}
        </button>
      </form>
    </dialog>
  );
}
