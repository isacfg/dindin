import { AlertCircle, Check, LogOut, Moon, Sun, X } from "lucide-react";
import {
  MASCOT_FLAVORS,
  MASCOT_FLAVOR_IDS,
  type MascotFlavorId,
  type ThemeMode,
} from "../../shared/index.ts";
import { DindinBot } from "./DindinBot.tsx";

export interface PreferencesSheetProps {
  open: boolean;
  theme: ThemeMode;
  mascotFlavor: MascotFlavorId;
  displayName: string;
  email?: string;
  isAuthenticated: boolean;
  isSigningOut?: boolean;
  errorMessage?: string | null;
  onSelectTheme: (theme: ThemeMode) => void;
  onSelectFlavor: (flavor: MascotFlavorId) => void;
  onSignOut: () => void;
  onClose: () => void;
}

/**
 * Sheet de Preferências e Conta (UC-10 / UC-01 A3 / DESIGN.md).
 * Permite alternar entre Gelado Fosco (Claro) e Companion Noturno (Escuro),
 * personalizar entre os 10 Sabores oficiais do Dindin Bot e encerrar a sessão.
 */
export function PreferencesSheet({
  open,
  theme,
  mascotFlavor,
  displayName,
  email,
  isAuthenticated,
  isSigningOut = false,
  errorMessage = null,
  onSelectTheme,
  onSelectFlavor,
  onSignOut,
  onClose,
}: PreferencesSheetProps) {
  if (!open) {
    return null;
  }

  const currentFlavorSpec = MASCOT_FLAVORS[mascotFlavor];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Preferências e conta"
      className="absolute inset-0 z-20 flex flex-col justify-end bg-ink/35"
    >
      <div className="dindin-safe-bottom-sheet max-h-[88%] overflow-y-auto rounded-t-[30px] border-t border-border bg-surface px-6 pt-5">
        {/* Cabeçalho com prévia ao vivo do Dindin Bot + conta */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="dindin-card-frost dindin-emerald-mist flex h-16 w-14 shrink-0 items-center justify-center rounded-[16px]">
              <DindinBot flavor={mascotFlavor} theme={theme} size="compact" />
            </div>

            <div className="min-w-0">
              <p className="truncate font-display text-[18px] font-bold tracking-[-0.02em] text-ink">
                {displayName}
              </p>
              <p className="mt-0.5 truncate text-[12px] text-ink-muted">
                {isAuthenticated && email ? email : "Exploração local sem conta"}
              </p>
              <p className="mt-1 text-[11px] font-semibold text-accent-limao-text">
                Sabor {currentFlavorSpec.label}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar preferências"
            className="dindin-card-frost inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink transition-opacity hover:opacity-85 active:scale-95"
          >
            <X className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="dindin-error-banner mt-4 flex items-center gap-2 rounded-[14px] px-3.5 py-2.5 text-[12px] font-medium"
          >
            <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={2} />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Seletor de tema Claro (Gelado Fosco) / Escuro (Companion Noturno) */}
        <section className="mt-5">
          <p className="text-[12px] font-semibold text-ink-muted">
            Tema do app
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onSelectTheme("light")}
              aria-pressed={theme === "light"}
              aria-label={
                theme === "light"
                  ? "Tema claro (Gelado Fosco)"
                  : "Alternar para tema claro (Gelado Fosco)"
              }
              className={`flex items-center justify-between rounded-[14px] px-3.5 py-3 text-left transition-colors ${
                theme === "light"
                  ? "border-[1.5px] border-accent-limao bg-accent-limao-soft text-ink"
                  : "dindin-card-frost text-ink hover:opacity-85"
              }`}
            >
              <div>
                <p className="text-[13px] font-semibold leading-tight text-ink">
                  Claro
                </p>
                <p
                  className={`mt-0.5 text-[11px] font-medium ${
                    theme === "light"
                      ? "text-accent-limao-text"
                      : "text-ink-muted"
                  }`}
                >
                  Gelado Fosco
                </p>
              </div>
              <Sun
                className={`h-4 w-4 shrink-0 ${
                  theme === "light"
                    ? "text-accent-limao-text"
                    : "text-ink-muted"
                }`}
                strokeWidth={2}
              />
            </button>

            <button
              type="button"
              onClick={() => onSelectTheme("dark")}
              aria-pressed={theme === "dark"}
              aria-label={
                theme === "dark"
                  ? "Tema escuro (Companion Noturno)"
                  : "Alternar para tema escuro (Companion Noturno)"
              }
              className={`flex items-center justify-between rounded-[14px] px-3.5 py-3 text-left transition-colors ${
                theme === "dark"
                  ? "border-[1.5px] border-accent-limao bg-accent-limao-soft text-ink"
                  : "dindin-card-frost text-ink hover:opacity-85"
              }`}
            >
              <div>
                <p className="text-[13px] font-semibold leading-tight text-ink">
                  Escuro
                </p>
                <p
                  className={`mt-0.5 text-[11px] font-medium ${
                    theme === "dark"
                      ? "text-accent-limao-text"
                      : "text-ink-muted"
                  }`}
                >
                  Companion Noturno
                </p>
              </div>
              <Moon
                className={`h-4 w-4 shrink-0 ${
                  theme === "dark" ? "text-accent-limao-text" : "text-ink-muted"
                }`}
                strokeWidth={2}
              />
            </button>
          </div>
        </section>

        {/* Seletor dos 10 Sabores oficiais do Dindin Bot */}
        <section className="mt-5">
          <div className="flex items-baseline justify-between">
            <p className="text-[12px] font-semibold text-ink-muted">
              Sabores do Dindin Bot
            </p>
            <span className="text-[11px] font-medium text-ink-muted">
              10 sabores
            </span>
          </div>

          <div
            role="group"
            aria-label="Sabores do Dindin Bot"
            className="mt-2 grid grid-cols-2 gap-2"
          >
            {MASCOT_FLAVOR_IDS.map((flavorId) => {
              const spec = MASCOT_FLAVORS[flavorId];
              const isSelected = mascotFlavor === flavorId;

              return (
                <button
                  key={flavorId}
                  type="button"
                  onClick={() => onSelectFlavor(flavorId)}
                  aria-pressed={isSelected}
                  data-mascot-flavor={flavorId}
                  className={`flex h-11 items-center justify-between gap-2 rounded-[13px] px-3 text-left transition-colors ${
                    isSelected
                      ? "border-[1.5px] border-accent-limao bg-accent-limao-soft text-ink"
                      : "dindin-card-frost text-ink hover:opacity-85"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-4 w-4 shrink-0 rounded-full border border-border-strong"
                      style={{ backgroundColor: spec.swatch }}
                      aria-hidden="true"
                    />
                    <span className="truncate text-[12px] font-semibold leading-tight text-ink">
                      {spec.label}
                    </span>
                  </span>

                  {isSelected && (
                    <Check
                      className="h-3.5 w-3.5 shrink-0 text-accent-limao-text"
                      strokeWidth={2.5}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Ação de logout (visível quando autenticado) */}
        {isAuthenticated && (
          <button
            type="button"
            onClick={onSignOut}
            disabled={isSigningOut}
            aria-label="Sair da conta"
            className="dindin-error-banner mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-[14px] px-4 text-[14px] font-semibold transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            <LogOut className="h-4 w-4" strokeWidth={2} />
            <span>{isSigningOut ? "Saindo..." : "Sair da conta"}</span>
          </button>
        )}
      </div>
    </div>
  );
}
