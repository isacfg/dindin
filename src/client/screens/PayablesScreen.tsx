import { ChevronLeft, ChevronRight, Search, Settings2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { formatCurrencyBRL, parseBRLInputToCents } from "../../shared/currency.ts";
import {
  competenciaSchema,
  savePayableSchema,
  type Category,
  type Competencia,
} from "../../shared/domain.ts";
import { shiftCompetencia } from "../../shared/summary.ts";
import type { ApiClient, PayablesClient } from "../adapters/http.ts";
import { FloatingDock, type DockTab } from "../components/FloatingDock.tsx";
import { PayableRow, payableRowValues, type PayableEntry, type PayableRowValues } from "./PayableRow.tsx";

interface PayablesScreenProps {
  api: PayablesClient;
  getMonthSummary: ApiClient["getMonthSummary"];
  token: string;
  categories: readonly Category[];
  month: Competencia;
  today: string;
  onSelectTab: (tab: DockTab) => void;
  onSaved: () => void;
  onMonthChange: (month: Competencia) => void;
  onOpenPreferences: () => void;
  signOutAction?: ReactNode;
}

const pageSize = 50;

const monthFormat = new Intl.DateTimeFormat("pt-BR", { month: "short", year: "numeric", timeZone: "UTC" });
const controlClass = "h-7 rounded-md border border-border bg-surface px-2 text-xs text-ink";
const monthButtonClass = "h-7 rounded-md border border-border px-2 text-xs aria-pressed:bg-surface-frost aria-pressed:font-bold";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Não foi possível carregar ou salvar a conta.";
}

export function PayablesScreen({
  api, getMonthSummary, token, categories, month, today, onSelectTab, onSaved, onMonthChange, onOpenPreferences, signOutAction,
}: PayablesScreenProps) {
  const [entries, setEntries] = useState<PayableEntry[] | null>(null);
  const [allMonths, setAllMonths] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [categoryId, setCategoryId] = useState("");
  const [order, setOrder] = useState("due");
  const [revision, setRevision] = useState(0);
  const [listError, setListError] = useState("");
  const [balance, setBalance] = useState<{ month: Competencia; cents: number; pendingCents: number } | null>(null);
  const [balanceError, setBalanceError] = useState("");
  const [page, setPage] = useState(0);
  const [draft, setDraft] = useState<PayableRowValues | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [listRetry, setListRetry] = useState(0);
  const pendingSave = useRef(false);
  const tableScroller = useRef<HTMLDivElement>(null);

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
  }, [api, token, listRetry]);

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

  const pageCount = Math.max(1, Math.ceil(visible.length / pageSize));
  const currentPage = Math.min(page, pageCount - 1);
  const rows = visible.slice(currentPage * pageSize, (currentPage + 1) * pageSize);

  function showPage(next: number) {
    setPage(next);
    if (tableScroller.current) tableScroller.current.scrollTop = 0;
  }

  function startDraft() {
    if (pendingSave.current || draft) return;
    setSaveError("");
    setDraft({
      emoji: "",
      description: "",
      amount: "",
      categoryId: "",
      purchasedOn: "",
      dueOn: today.startsWith(month) ? today : `${month}-01`,
      note: "",
      paidOn: "",
    });
    showPage(0);
  }

  async function save(values: PayableRowValues, id?: string) {
    if (pendingSave.current) return;
    const parsed = savePayableSchema.safeParse({
      ...values,
      emoji: values.emoji || null,
      categoryId: values.categoryId || undefined,
      amountCents: parseBRLInputToCents(values.amount),
      purchasedOn: values.purchasedOn || null,
      paidOn: values.paidOn || null,
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setSaveError(issue?.path[0] === "amountCents" ? "Informe um valor válido maior que zero." : issue?.message ?? "Confira os campos.");
      return;
    }

    pendingSave.current = true;
    setSaving(true);
    setSaveError("");
    try {
      const entry = await api.save(token, parsed.data, id);
      if (!entry.payable) throw new Error("A conta salva veio sem os dados do pagamento.");
      const updated = { ...entry, payable: entry.payable };
      setEntries(current => id
        ? (current ?? []).map(item => item.id === id ? updated : item)
        : [...(current ?? []), updated]);
      if (!id) {
        setDraft(null);
        onMonthChange(updated.payable.dueOn.slice(0, 7) as Competencia);
        setCategoryId("");
        setSearch("");
        setStatus("all");
      }
      setRevision(value => value + 1);
      onSaved();
    } catch (failure) {
      setSaveError(errorMessage(failure));
    } finally {
      pendingSave.current = false;
      setSaving(false);
    }
  }

  return (
    <div className="dindin-dashboard flex min-h-0 flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-[1440px] items-center justify-between px-3 pt-4 pb-2 lg:px-5">
        <h1 className="font-display text-xl font-extrabold tracking-tight">Contas a pagar</h1>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Preferências e conta" className="rounded-full bg-surface-frost p-2" onClick={onOpenPreferences}>
            <Settings2 className="size-4" />
          </button>
          {signOutAction}
        </div>
      </header>

      <div className="dindin-dashboard-content dindin-payables-content flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3 pb-2 lg:px-5">
        <div className="flex flex-wrap items-center gap-1.5" aria-label="Mês de vencimento">
          {months.map(option => (
            <button
              key={option}
              type="button"
              className={`${monthButtonClass} first-letter:uppercase`}
              aria-pressed={!allMonths && option === month}
              onClick={() => { onMonthChange(option); setAllMonths(false); showPage(0); }}
            >
              {monthFormat.format(new Date(`${option}-01T00:00:00Z`))}
            </button>
          ))}
          <button
            type="button"
            className={monthButtonClass}
            aria-pressed={allMonths}
            onClick={() => { setAllMonths(true); showPage(0); }}
          >
            Todas
          </button>
          <input
            aria-label="Escolher mês de vencimento"
            type="month"
            className={controlClass}
            value={month}
            onChange={event => {
              const parsed = competenciaSchema.safeParse(event.target.value);
              if (parsed.success) { onMonthChange(parsed.data); setAllMonths(false); showPage(0); }
            }}
          />
        </div>

        {!allMonths && (balance?.month === month && !balanceError ? (
          <dl className="flex flex-wrap gap-x-5 gap-y-1 rounded-md bg-surface-frost px-2.5 py-1.5 text-xs">
            <div className="flex items-baseline gap-1.5">
              <dt className="text-ink-muted">Sobra prevista</dt>
              <dd className="font-bold tabular-nums">{formatCurrencyBRL(balance.cents - balance.pendingCents)}</dd>
            </div>
            <div className="flex items-baseline gap-1.5">
              <dt className="text-ink-muted">Saldo atual do mês</dt>
              <dd className="font-semibold tabular-nums">{formatCurrencyBRL(balance.cents)}</dd>
            </div>
            <div className="flex items-baseline gap-1.5">
              <dt className="text-ink-muted">A pagar no mês</dt>
              <dd className="font-semibold tabular-nums">{formatCurrencyBRL(balance.pendingCents)}</dd>
            </div>
          </dl>
        ) : balanceError ? <p role="alert" className="text-xs">{balanceError}</p> : <p role="status" className="text-xs">Calculando o saldo…</p>)}

        <div className="dindin-card-bordered flex min-h-32 flex-1 flex-col overflow-hidden rounded-lg">
          <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-border p-1.5">
            <label className="relative min-w-28 flex-1">
              <Search aria-hidden="true" className="absolute top-1.5 left-2 size-3.5 text-ink-muted" />
              <input
                className={`${controlClass} w-full pl-7`}
                aria-label="Buscar contas"
                placeholder="Buscar contas"
                type="search"
                value={search}
                onChange={event => { setSearch(event.target.value); showPage(0); }}
              />
            </label>
            <select className={controlClass} aria-label="Filtrar por categoria" value={categoryId} onChange={event => { setCategoryId(event.target.value); showPage(0); }}>
              <option value="">Todas as categorias</option>
              {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
            <select className={controlClass} aria-label="Filtrar por status" value={status} onChange={event => { setStatus(event.target.value); showPage(0); }}>
              <option value="all">Todos os status</option>
              <option value="pending">Pendentes</option>
              <option value="paid">Pagas</option>
            </select>
            <select className={controlClass} aria-label="Ordenar contas" value={order} onChange={event => { setOrder(event.target.value); showPage(0); }}>
              <option value="due">Por vencimento</option>
              <option value="name">Por despesa</option>
            </select>
            {draft && (
              <div className="flex gap-1.5">
                <button type="button" disabled={saving} className="dindin-cta-primary h-7 rounded-md px-2 text-xs" onClick={() => void save(draft)}>Salvar conta</button>
                <button type="button" disabled={saving} className={controlClass} onClick={() => { setDraft(null); setSaveError(""); }}>Cancelar nova conta</button>
              </div>
            )}
          </div>

          {saveError && <p role="alert" className="dindin-error-banner shrink-0 px-2 py-1 text-xs">{saveError}</p>}

          {listError ? (
            <div role="alert" className="flex items-center justify-between gap-2 p-2 text-xs">
              {listError}
              <button type="button" className="font-semibold underline" onClick={() => setListRetry(value => value + 1)}>Tentar novamente</button>
            </div>
          ) : entries === null ? <p role="status" className="p-2 text-xs">Carregando contas…</p> : (
            <>
              <div ref={tableScroller} className="min-h-0 flex-1 overflow-auto focus-visible:outline focus-visible:outline-accent-limao" tabIndex={0} role="region" aria-label="Tabela de contas a pagar">
                <table className="dindin-payables-table w-full min-w-[920px] table-fixed text-left text-xs">
                  <colgroup>
                    <col className="w-10" />
                    <col className="w-[22%]" />
                    <col className="w-20" />
                    <col className="w-[13%]" />
                    <col className="w-24" />
                    <col className="w-24" />
                    <col />
                    <col className="w-[5.25rem]" />
                    <col className="w-24" />
                  </colgroup>
                  <thead className="sticky top-0 z-10 bg-surface-frost text-ink-muted">
                    <tr>
                      <th scope="col"><span className="sr-only">Emoji</span></th>
                      <th scope="col">Despesa</th>
                      <th scope="col" className="text-right">Valor</th>
                      <th scope="col">Categoria</th>
                      <th scope="col">Vencimento</th>
                      <th scope="col">Compra</th>
                      <th scope="col">Comentário</th>
                      <th scope="col">Status</th>
                      <th scope="col">Pagamento</th>
                    </tr>
                  </thead>
                  <tbody>
                    {draft && (
                      <PayableRow draft values={draft} categories={categories} today={today} saving={saving}
                        onChange={(key, value) => setDraft(current => current ? { ...current, [key]: value } : current)} />
                    )}
                    {rows.map(entry => {
                      const values = payableRowValues(entry);
                      return <PayableRow key={entry.id} suggestedEmoji={entry.payable.suggestedEmoji} values={values} categories={categories} today={today} saving={saving || draft !== null}
                        onChange={(key, value) => void save({ ...values, [key]: value }, entry.id)} />;
                    })}
                    {visible.length === 0 && !draft && <tr><td colSpan={9} className="py-3 text-center text-ink-muted">Nenhuma conta para os filtros selecionados.</td></tr>}
                  </tbody>
                </table>
              </div>
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-1 border-t border-border bg-ground px-2 py-1 text-xs">
                <span className="font-semibold">Total filtrado {formatCurrencyBRL(visibleTotal)}</span>
                <span role="status" className="text-ink-muted">{saving ? "Salvando…" : `${visible.length} ${visible.length === 1 ? "conta" : "contas"}`}</span>
                {pageCount > 1 && (
                  <div className="flex items-center gap-1" aria-label="Paginação das contas">
                    <button type="button" aria-label="Página anterior" className="rounded px-1 hover:bg-surface-frost disabled:opacity-40" disabled={currentPage === 0} onClick={() => showPage(currentPage - 1)}><ChevronLeft className="size-4" /></button>
                    <span>{currentPage + 1}/{pageCount}</span>
                    <button type="button" aria-label="Próxima página" className="rounded px-1 hover:bg-surface-frost disabled:opacity-40" disabled={currentPage + 1 >= pageCount} onClick={() => showPage(currentPage + 1)}><ChevronRight className="size-4" /></button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <FloatingDock activeTab="payables" showPayables onSelectTab={onSelectTab} onQuickAdd={startDraft} quickAddLabel="Nova conta" />
    </div>
  );
}
