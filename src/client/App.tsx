import { AlertCircle, CheckCircle2, Loader2, Moon, Sun } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  DEFAULT_CATEGORIES,
  MASCOT_FLAVOR_IDS,
  MASCOT_FLAVORS,
  type MascotFlavorId,
  type ThemeMode,
} from "../shared/index.ts";
import { createHttpApiClient, type ApiClient } from "./adapters/http.ts";
import { AppShell } from "./components/AppShell.tsx";
import { DindinBot } from "./components/DindinBot.tsx";

const THEME_STORAGE_KEY = "dindin:theme";

export interface AppProps {
  apiClient?: ApiClient;
  storage?: Storage;
}

function getSafeStorage(explicitStorage?: Storage): Storage | null {
  if (explicitStorage) {
    return explicitStorage;
  }
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

function readInitialTheme(storage: Storage | null): ThemeMode {
  try {
    const saved = storage?.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") {
      return saved;
    }
  } catch {
    // Storage indisponível; usa claro por padrão.
  }
  return "light";
}

function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === "undefined") {
    return;
  }
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", theme === "dark" ? "#0D1015" : "#F6F8FA");
  }
}

type HealthState =
  | { status: "loading" }
  | { status: "ok"; timestamp: string }
  | { status: "error" };

export function App({ apiClient, storage }: AppProps) {
  const resolvedStorage = useMemo(() => getSafeStorage(storage), [storage]);
  const resolvedClient = useMemo(
    () => apiClient ?? createHttpApiClient(),
    [apiClient],
  );

  const [theme, setTheme] = useState<ThemeMode>(() => {
    const initial = readInitialTheme(resolvedStorage);
    applyThemeToDocument(initial);
    return initial;
  });

  const [activeFlavor, setActiveFlavor] = useState<MascotFlavorId>("limao");
  const [health, setHealth] = useState<HealthState>({ status: "loading" });

  useEffect(() => {
    applyThemeToDocument(theme);
    try {
      resolvedStorage?.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignora falha de escrita em storage restrito.
    }
  }, [theme, resolvedStorage]);

  useEffect(() => {
    let active = true;

    resolvedClient
      .getHealth()
      .then((response) => {
        if (active) {
          setHealth({ status: "ok", timestamp: response.timestamp });
        }
      })
      .catch(() => {
        if (active) {
          setHealth({ status: "error" });
        }
      });

    return () => {
      active = false;
    };
  }, [resolvedClient]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  const toggleLabel =
    theme === "light"
      ? "Alternar para tema escuro"
      : "Alternar para tema claro";

  return (
    <AppShell>
      {/* Topo do app */}
      <header className="flex items-center justify-between px-[22px] pt-7 pb-3">
        <span className="font-display text-[22px] font-extrabold tracking-[-0.03em] text-ink">
          dindin
        </span>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={toggleLabel}
          className="dindin-card-frost inline-flex h-10 w-10 items-center justify-center rounded-full text-ink transition-opacity hover:opacity-85 active:scale-95"
        >
          {theme === "light" ? (
            <Moon className="h-[18px] w-[18px]" strokeWidth={2} />
          ) : (
            <Sun className="h-[18px] w-[18px]" strokeWidth={2} />
          )}
        </button>
      </header>

      {/* Hero com Dindin Bot silencioso */}
      <section className="dindin-emerald-mist flex flex-1 flex-col items-center justify-center px-6 py-4 text-center">
        <DindinBot flavor={activeFlavor} theme={theme} size="hero" />

        <h1 className="mt-6 font-display text-[34px] font-extrabold leading-[1.06] tracking-[-0.035em] text-ink">
          Sobra no fim do mês, sem planilhas.
        </h1>

        <p className="mt-3 max-w-[300px] text-[14px] leading-[1.45] text-ink-muted">
          Saiba quanto ganhou, onde gastou e quanto ainda resta livre em segundos.
        </p>

        {/* Seletor rápido dos 10 Sabores oficiais do Dindin Bot */}
        <div
          aria-label="Sabores do Dindin Bot"
          className="mt-6 flex max-w-[300px] flex-wrap items-center justify-center gap-2"
        >
          {MASCOT_FLAVOR_IDS.map((flavorId) => {
            const spec = MASCOT_FLAVORS[flavorId];
            const isSelected = flavorId === activeFlavor;
            return (
              <button
                key={flavorId}
                type="button"
                onClick={() => setActiveFlavor(flavorId)}
                aria-label={`Sabor ${spec.label}`}
                aria-pressed={isSelected}
                title={spec.label}
                className="h-6 w-6 rounded-full transition-transform active:scale-90"
                style={{
                  backgroundColor: spec.swatch,
                  outline: isSelected
                    ? "2px solid var(--dindin-ink)"
                    : "1px solid var(--dindin-border-strong)",
                  outlineOffset: isSelected ? "2px" : "0px",
                }}
              />
            );
          })}
        </div>
      </section>

      {/* Painel inferior de estado da fundação (Single-Elevation Rule) */}
      <section className="rounded-t-[30px] border-t border-border bg-surface px-6 pt-5 pb-7">
        {/* Prévia de status da API */}
        <div className="dindin-card-frost flex items-center justify-between rounded-[16px] px-4 py-3">
          <div className="flex items-center gap-2.5">
            {health.status === "loading" && (
              <>
                <Loader2
                  className="h-4 w-4 animate-spin text-ink-muted"
                  strokeWidth={2}
                />
                <span className="text-[13px] font-semibold text-ink-muted">
                  Conectando à API...
                </span>
              </>
            )}

            {health.status === "ok" && (
              <>
                <CheckCircle2
                  className="h-4 w-4 text-accent-limao-text"
                  strokeWidth={2.2}
                />
                <span className="text-[13px] font-semibold text-accent-limao-text">
                  API conectada
                </span>
              </>
            )}

            {health.status === "error" && (
              <>
                <AlertCircle
                  className="h-4 w-4 text-flavor-goiaba"
                  strokeWidth={2.2}
                />
                <span className="text-[13px] font-semibold text-flavor-goiaba">
                  API indisponível
                </span>
              </>
            )}
          </div>

          <span className="rounded-full bg-accent-limao-soft px-2.5 py-1 text-[11px] font-semibold text-accent-limao-text">
            {theme === "light" ? "Gelado Fosco" : "Companion Noturno"}
          </span>
        </div>

        {/* Amostra do Tubo de Sobra com os 5 sabores padrão + Limão */}
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between text-[12px] font-semibold text-ink-muted">
            <span>Tubo de Sobra</span>
            <span className="text-accent-limao-text">5 categorias + Limão</span>
          </div>
          <div
            className="flex h-5 w-full items-center gap-[3px] rounded-full bg-tube-track p-1"
            aria-hidden="true"
          >
            {DEFAULT_CATEGORIES.map((category) => (
              <span
                key={category.name}
                className="h-full flex-1 rounded-full"
                style={{
                  backgroundColor: `var(--dindin-flavor-${category.flavor})`,
                }}
              />
            ))}
            <span className="h-full flex-[1.5] rounded-full bg-accent-limao" />
          </div>
        </div>
      </section>
    </AppShell>
  );
}
