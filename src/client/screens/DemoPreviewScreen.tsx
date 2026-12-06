import {
  ChevronDown,
  ChevronUp,
  CreditCard,
  Eye,
  Moon,
  RotateCcw,
  Sun,
} from "lucide-react";
import { useState } from "react";
import {
  CARD_COLORS,
  CATEGORY_FLAVORS,
  formatCurrencyBRL,
  type ThemeMode,
} from "../../shared/index.ts";
import { CategoryIcon } from "../components/CategoryIcon.tsx";
import { CurrencyDisplay } from "../components/CurrencyDisplay.tsx";
import { DindinBot } from "../components/DindinBot.tsx";
import { TuboDeSobra } from "../components/TuboDeSobra.tsx";
import {
  formatCompetenciaLabel,
  summarizeDemoCompetencia,
  type DemoState,
} from "../demo/demoStore.ts";

export interface DemoPreviewScreenProps {
  demoState: DemoState;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onResetDemo: () => void;
  onBackHome: () => void;
  onCreateAccount: () => void;
}

/**
 * Painel interativo do Modo Exemplo (UC-02 / 02 · Painel do Mês),
 * 100% client-side com persistência local isolada da API.
 */
export function DemoPreviewScreen({
  demoState,
  theme,
  onToggleTheme,
  onResetDemo,
  onBackHome,
  onCreateAccount,
}: DemoPreviewScreenProps) {
  const [expandedCardIds, setExpandedCardIds] = useState<Record<string, boolean>>(
    {},
  );

  const summary = summarizeDemoCompetencia(demoState);
  const tubeSegments = summary.categoryBreakdown.map((item) => ({
    id: item.category.id,
    label: item.category.name,
    flavor: item.category.flavor,
    amountCents: item.amountCents,
  }));

  const isNegative = summary.sobraCents < 0;
  const toggleThemeLabel =
    theme === "light"
      ? "Alternar para tema escuro"
      : "Alternar para tema claro";

  const toggleInvoice = (cardId: string) => {
    setExpandedCardIds((prev) => ({
      ...prev,
      [cardId]: !prev[cardId],
    }));
  };

  return (
    <div className="flex flex-1 flex-col">
      {/* Faixa discreta de Modo Exemplo com atalho direto para criar conta real */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-frost px-4 py-2 text-[11px]">
        <div className="inline-flex items-center gap-1.5 font-semibold text-ink-muted">
          <Eye className="h-3.5 w-3.5" strokeWidth={2.2} />
          <span>Modo exemplo</span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onCreateAccount}
            className="font-semibold text-accent-limao-text hover:underline"
          >
            Criar conta
          </button>
          <button
            type="button"
            onClick={onResetDemo}
            className="inline-flex items-center gap-1 font-medium text-ink-muted hover:text-ink"
          >
            <RotateCcw className="h-3 w-3" strokeWidth={2.2} />
            Reiniciar exemplo
          </button>
          <button
            type="button"
            onClick={onBackHome}
            className="font-medium text-ink-muted hover:text-ink"
          >
            Voltar ao início
          </button>
        </div>
      </div>

      {/* Cabeçalho do Painel */}
      <header className="flex items-center justify-between px-[22px] pt-4 pb-2">
        <div className="flex items-center gap-2">
          <DindinBot
            flavor={demoState.profile.mascotFlavor}
            theme={theme}
            size="mini"
          />
          <span className="font-display text-[19px] font-extrabold tracking-[-0.03em] text-ink">
            dindin
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="dindin-card-frost rounded-full px-3 py-1.5 text-[12px] font-semibold text-ink">
            {formatCompetenciaLabel(summary.competencia)}
          </span>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={toggleThemeLabel}
            className="dindin-card-frost inline-flex h-8 w-8 items-center justify-center rounded-full text-ink transition-opacity hover:opacity-85"
          >
            {theme === "light" ? (
              <Moon className="h-4 w-4" strokeWidth={2} />
            ) : (
              <Sun className="h-4 w-4" strokeWidth={2} />
            )}
          </button>
        </div>
      </header>

      {/* Conteúdo principal do Painel */}
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-[22px] pt-2 pb-6">
        {/* Sobra do mês */}
        <section>
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-ink-muted">
              Sobra no fim do mês
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                isNegative
                  ? "bg-surface-frost text-flavor-goiaba"
                  : "bg-accent-limao-soft text-accent-limao-text"
              }`}
            >
              {isNegative
                ? "Acima da renda"
                : `${summary.freePercent}% livre`}
            </span>
          </div>

          <div className="mt-1">
            <CurrencyDisplay
              testId="demo-sobra-value"
              cents={summary.sobraCents}
              className="text-[44px] leading-[1.08]"
            />
          </div>

          <div className="mt-3">
            <TuboDeSobra
              segments={tubeSegments}
              incomeCents={summary.incomeCents}
              size="panel"
            />
          </div>
        </section>

        {/* Poços Você ganha / Você gastou (Single-Elevation: superfície fosca sem borda) */}
        <section className="grid grid-cols-2 gap-2.5">
          <div className="dindin-card-frost rounded-[16px] px-[15px] py-[13px]">
            <p className="text-[12px] font-semibold text-ink-muted">
              Você ganha
            </p>
            <p className="mt-1 font-display text-[19px] font-bold tracking-[-0.02em] text-ink tabular-nums">
              {formatCurrencyBRL(summary.incomeCents)}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-ink-soft">
              {summary.incomeCount}{" "}
              {summary.incomeCount === 1 ? "entrada" : "entradas"}
            </p>
          </div>

          <div className="dindin-card-frost rounded-[16px] px-[15px] py-[13px]">
            <p className="text-[12px] font-semibold text-ink-muted">
              Você gastou
            </p>
            <p className="mt-1 font-display text-[19px] font-bold tracking-[-0.02em] text-ink tabular-nums">
              {formatCurrencyBRL(summary.expenseCents)}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-ink-soft">
              {summary.expenseCount}{" "}
              {summary.expenseCount === 1 ? "lançamento" : "lançamentos"}
            </p>
          </div>
        </section>

        {/* Ranking de Gastos por categoria */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-display text-[16px] font-bold tracking-[-0.02em] text-ink">
              Gastos por categoria
            </h2>
            <span className="text-[11px] font-medium text-ink-muted">
              {summary.categoryBreakdown.length} categorias
            </span>
          </div>

          <div className="flex flex-col gap-2">
            {summary.categoryBreakdown.map(
              ({ category, amountCents, percentOfExpenses }) => {
                const palette = CATEGORY_FLAVORS[category.flavor][theme];
                return (
                  <div
                    key={category.id}
                    className="dindin-card-bordered flex items-center justify-between rounded-[15px] px-[14px] py-[11px]"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="h-6 w-1 rounded-full"
                        style={{ backgroundColor: palette.color }}
                        aria-hidden="true"
                      />
                      <span
                        className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px]"
                        style={{ backgroundColor: palette.softBg }}
                      >
                        <CategoryIcon
                          icon={category.icon}
                          color={palette.iconColor}
                          className="h-4 w-4"
                        />
                      </span>
                      <div>
                        <p className="text-[14px] font-semibold leading-tight text-ink">
                          {category.name}
                        </p>
                        <p className="mt-0.5 text-[11px] font-medium text-ink-muted">
                          {percentOfExpenses}% dos gastos
                        </p>
                      </div>
                    </div>

                    <span className="text-[14px] font-semibold text-ink tabular-nums">
                      {formatCurrencyBRL(amountCents)}
                    </span>
                  </div>
                );
              },
            )}
          </div>
        </section>

        {/* Fatura exemplo destrinchada (sem dupla contagem) */}
        {summary.invoices.length > 0 && (
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-display text-[16px] font-bold tracking-[-0.02em] text-ink">
                Faturas do mês
              </h2>
              <span className="text-[11px] font-medium text-ink-muted">
                Somadas nas categorias
              </span>
            </div>

            <div className="flex flex-col gap-2">
              {summary.invoices.map((invoice) => {
                const isExpanded = Boolean(expandedCardIds[invoice.card.id]);
                const cardColor = CARD_COLORS[invoice.card.color][theme];
                return (
                  <div
                    key={invoice.card.id}
                    className="dindin-card-bordered overflow-hidden rounded-[15px]"
                  >
                    <button
                      type="button"
                      onClick={() => toggleInvoice(invoice.card.id)}
                      aria-expanded={isExpanded}
                      className="flex w-full items-center justify-between px-[14px] py-[12px] text-left"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-surface-frost"
                          style={{ color: cardColor }}
                        >
                          <CreditCard className="h-4 w-4" strokeWidth={2} />
                        </span>
                        <div>
                          <p className="text-[14px] font-semibold leading-tight text-ink">
                            Fatura {invoice.card.name}
                          </p>
                          <p className="mt-0.5 text-[11px] font-medium text-ink-muted">
                            {invoice.fixedCount} fixos · {invoice.items.length}{" "}
                            itens
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-[14px] font-semibold text-ink tabular-nums">
                          {formatCurrencyBRL(invoice.totalCents)}
                        </span>
                        {isExpanded ? (
                          <ChevronUp
                            className="h-4 w-4 text-ink-muted"
                            strokeWidth={2}
                          />
                        ) : (
                          <ChevronDown
                            className="h-4 w-4 text-ink-muted"
                            strokeWidth={2}
                          />
                        )}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="border-t border-border bg-ground/60 px-[14px] py-2">
                        <ul className="flex flex-col divide-y divide-border">
                          {invoice.items.map(({ entry, category, isFixed }) => {
                            const dotColor = category
                              ? CATEGORY_FLAVORS[category.flavor][theme].color
                              : "var(--dindin-ink-soft)";
                            return (
                              <li
                                key={entry.id}
                                className="flex items-center justify-between py-2 text-[13px]"
                              >
                                <div className="flex items-center gap-2">
                                  <span
                                    className="h-2 w-2 rounded-full"
                                    style={{ backgroundColor: dotColor }}
                                    aria-hidden="true"
                                  />
                                  <span className="font-medium text-ink">
                                    {entry.description}
                                  </span>
                                  {isFixed && (
                                    <span className="rounded-full bg-surface-frost px-2 py-0.5 text-[10px] font-semibold text-ink-muted">
                                      Fixo
                                    </span>
                                  )}
                                </div>
                                <span className="font-semibold text-ink tabular-nums">
                                  {formatCurrencyBRL(entry.amountCents)}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
