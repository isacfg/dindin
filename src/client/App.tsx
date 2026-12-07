import { LogOut, Moon, Sun, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  getCurrentCompetencia,
  shiftCompetencia,
  type Competencia,
  type CreateCategoryRequest,
  type DeleteCategoryRequest,
  type MascotFlavorId,
  type MeResponse,
  type MonthSummaryResponse,
  type ThemeMode,
  type UpdateCategoryRequest,
} from "../shared/index.ts";
import {
  createSupabaseAuthClient,
  type AuthAdapterClient,
  type AuthSession,
} from "./adapters/auth.ts";
import { createHttpApiClient, type ApiClient } from "./adapters/http.ts";
import { AppShell } from "./components/AppShell.tsx";
import { CategoriesManager } from "./components/CategoriesManager.tsx";
import type { DockTab } from "./components/FloatingDock.tsx";
import {
  countDemoEntriesByCategory,
  createDemoCategory,
  deleteDemoCategory,
  loadDemoState,
  resetDemoState,
  setDemoCompetencia,
  summarizeDemoCompetencia,
  updateDemoCategory,
  type DemoState,
} from "./demo/demoStore.ts";
import { AuthScreen, type AuthScreenMode } from "./screens/AuthScreen.tsx";
import { HomeScreen } from "./screens/HomeScreen.tsx";
import { PanelScreen } from "./screens/PanelScreen.tsx";

const THEME_STORAGE_KEY = "dindin:theme";
const DEMO_REFERENCE_DATE = new Date("2026-12-18T12:00:00.000Z");

export interface AppProps {
  apiClient?: ApiClient;
  authClient?: AuthAdapterClient;
  storage?: Storage;
  now?: () => Date;
}

type AppScreen =
  | { kind: "home" }
  | { kind: "panel" }
  | { kind: "demo" }
  | { kind: "auth"; mode: AuthScreenMode };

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

export function App({ apiClient, authClient, storage, now }: AppProps) {
  const resolvedStorage = useMemo(() => getSafeStorage(storage), [storage]);
  const resolvedClient = useMemo(
    () => apiClient ?? createHttpApiClient(),
    [apiClient],
  );
  const resolvedAuthClient = useMemo(
    () => authClient ?? createSupabaseAuthClient(),
    [authClient],
  );
  const getNow = useCallback(() => (now ? now() : new Date()), [now]);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    const initial = readInitialTheme(resolvedStorage);
    applyThemeToDocument(initial);
    return initial;
  });

  const [activeFlavor, setActiveFlavor] = useState<MascotFlavorId>("limao");
  const [screen, setScreen] = useState<AppScreen>({ kind: "home" });
  const [demoState, setDemoState] = useState<DemoState | null>(null);

  const [account, setAccount] = useState<MeResponse | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [activeCompetencia, setActiveCompetencia] = useState<Competencia>(() =>
    getCurrentCompetencia(getNow()),
  );
  const [monthSummary, setMonthSummary] = useState<MonthSummaryResponse | null>(
    null,
  );
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [categoryEntryCounts, setCategoryEntryCounts] = useState<
    Record<string, number>
  >({});
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);

  const hydratedTokenRef = useRef<string | null>(null);
  const hydratingTokenRef = useRef<string | null>(null);

  useEffect(() => {
    applyThemeToDocument(theme);
    try {
      resolvedStorage?.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignora falha de escrita em storage restrito.
    }
  }, [theme, resolvedStorage]);

  const hydrateAuthenticatedSession = useCallback(
    async (
      session: AuthSession,
      options?: { isSignUp?: boolean; displayName?: string },
    ) => {
      if (
        !options?.isSignUp &&
        (hydratedTokenRef.current === session.accessToken ||
          hydratingTokenRef.current === session.accessToken)
      ) {
        return;
      }

      hydratingTokenRef.current = session.accessToken;
      const wasUnauthenticated = hydratedTokenRef.current === null;
      try {
        const me = options?.isSignUp
          ? await resolvedClient.onboarding(
              session.accessToken,
              options.displayName ?? session.user.displayName,
            )
          : await resolvedClient.getMe(session.accessToken);

        hydratedTokenRef.current = session.accessToken;
        setAccessToken(session.accessToken);
        setAccount(me);
        if (!options?.isSignUp) {
          setTheme(me.profile.theme);
        }
        setActiveFlavor(me.profile.mascotFlavor);
        if (wasUnauthenticated || options !== undefined) {
          setActiveCompetencia(getCurrentCompetencia(getNow()));
          setPreferencesOpen(false);
          setScreen({ kind: "panel" });
        }
      } finally {
        if (hydratingTokenRef.current === session.accessToken) {
          hydratingTokenRef.current = null;
        }
      }
    },
    [resolvedClient, getNow],
  );

  useEffect(() => {
    let active = true;

    resolvedAuthClient
      .getSession()
      .then((session) => {
        if (active && session) {
          return hydrateAuthenticatedSession(session);
        }
        return undefined;
      })
      .catch(() => {
        // Falha silenciosa na restauração inicial; usuário permanece deslogado.
      });

    const unsubscribe = resolvedAuthClient.onAuthStateChange((session) => {
      if (!active) {
        return;
      }
      if (!session) {
        hydratedTokenRef.current = null;
        hydratingTokenRef.current = null;
        setAccessToken(null);
        setAccount(null);
        setSummaryLoading(false);
        setSummaryError(null);
        setPreferencesOpen(false);
        setCategoriesOpen(false);
        setCategoryEntryCounts({});
        setCategoriesError(null);
        return;
      }
      void hydrateAuthenticatedSession(session).catch(() => {
        // Falha tratada pelo fluxo de login quando interativo.
      });
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [resolvedAuthClient, hydrateAuthenticatedSession]);

  const refreshMonthSummary = useCallback(
    async (token: string, competencia: Competencia) => {
      setSummaryLoading(true);
      setSummaryError(null);
      try {
        const summary = await resolvedClient.getMonthSummary(
          token,
          competencia,
        );
        setMonthSummary(summary);
      } catch (error) {
        setSummaryError(
          error instanceof Error
            ? error.message
            : "Não foi possível carregar o painel do mês.",
        );
      } finally {
        setSummaryLoading(false);
      }
    },
    [resolvedClient],
  );

  useEffect(() => {
    if (!account || !accessToken) {
      return;
    }

    let cancelled = false;
    setSummaryLoading(true);
    setSummaryError(null);

    resolvedClient
      .getMonthSummary(accessToken, activeCompetencia)
      .then((summary) => {
        if (!cancelled) {
          setMonthSummary(summary);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setSummaryError(
            error instanceof Error
              ? error.message
              : "Não foi possível carregar o painel do mês.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setSummaryLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [account, accessToken, activeCompetencia, resolvedClient]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  const toggleLabel =
    theme === "light"
      ? "Alternar para tema escuro"
      : "Alternar para tema claro";

  const openDemoMode = () => {
    setDemoState(loadDemoState(resolvedStorage));
    setPreferencesOpen(false);
    setScreen({ kind: "demo" });
  };

  const handleResetDemo = () => {
    setDemoState(resetDemoState(resolvedStorage));
  };

  const handleSignOut = async () => {
    await resolvedAuthClient.signOut();
    hydratedTokenRef.current = null;
    hydratingTokenRef.current = null;
    setAccessToken(null);
    setAccount(null);
    setMonthSummary(null);
    setSummaryError(null);
    setPreferencesOpen(false);
    setCategoriesOpen(false);
    setCategoryEntryCounts({});
    setCategoriesError(null);
    setActiveFlavor("limao");
    setScreen({ kind: "home" });
  };

  // Slots limpos para os tickets paralelos #6 (Lançar Gasto), #7 (Categorias), #8 (Renda)
  const handleOpenQuickAdd = () => {
    // Ticket #6 conectará a tela 03 · Lançar Gasto aqui
  };

  const handleOpenIncome = () => {
    // Ticket #8 conectará a tela 04 · Ganho & Fechamento aqui
  };

  const handleOpenCategories = () => {
    setCategoriesOpen(true);
    setCategoriesError(null);

    if (account && accessToken) {
      setCategoriesLoading(true);
      void resolvedClient
        .listCategories(accessToken)
        .then((res) => {
          setAccount((prev) =>
            prev ? { ...prev, categories: res.categories } : prev,
          );
          setCategoryEntryCounts(res.entryCounts);
        })
        .catch((error) => {
          setCategoriesError(
            error instanceof Error
              ? error.message
              : "Não foi possível carregar as categorias.",
          );
        })
        .finally(() => {
          setCategoriesLoading(false);
        });
    }
  };

  const handleAuthCreateCategory = async (input: CreateCategoryRequest) => {
    if (!accessToken) {
      throw new Error("Sessão inválida.");
    }
    const res = await resolvedClient.createCategory(accessToken, input);
    setAccount((prev) =>
      prev
        ? {
            ...prev,
            categories: [...prev.categories, res.category].sort(
              (a, b) => a.sortOrder - b.sortOrder,
            ),
          }
        : prev,
    );
    void refreshMonthSummary(accessToken, activeCompetencia);
    return res.category;
  };

  const handleAuthUpdateCategory = async (
    categoryId: string,
    patch: UpdateCategoryRequest,
  ) => {
    if (!accessToken) {
      throw new Error("Sessão inválida.");
    }
    const res = await resolvedClient.updateCategory(
      accessToken,
      categoryId,
      patch,
    );
    setAccount((prev) =>
      prev
        ? {
            ...prev,
            categories: prev.categories
              .map((c) => (c.id === categoryId ? res.category : c))
              .sort((a, b) => a.sortOrder - b.sortOrder),
          }
        : prev,
    );
    void refreshMonthSummary(accessToken, activeCompetencia);
    return res.category;
  };

  const handleAuthDeleteCategory = async (
    categoryId: string,
    options?: DeleteCategoryRequest,
  ) => {
    if (!accessToken) {
      throw new Error("Sessão inválida.");
    }
    const res = await resolvedClient.deleteCategory(
      accessToken,
      categoryId,
      options,
    );
    setAccount((prev) =>
      prev ? { ...prev, categories: res.categories } : prev,
    );
    const listRes = await resolvedClient.listCategories(accessToken);
    setAccount((prev) =>
      prev ? { ...prev, categories: listRes.categories } : prev,
    );
    setCategoryEntryCounts(listRes.entryCounts);
    void refreshMonthSummary(accessToken, activeCompetencia);
    return res;
  };

  const handleDemoCreateCategory = async (input: CreateCategoryRequest) => {
    if (!demoState) {
      throw new Error("Modo exemplo indisponível.");
    }
    const { state: nextState, category } = createDemoCategory(
      resolvedStorage,
      demoState,
      input,
      getNow(),
    );
    setDemoState(nextState);
    return category;
  };

  const handleDemoUpdateCategory = async (
    categoryId: string,
    patch: UpdateCategoryRequest,
  ) => {
    if (!demoState) {
      throw new Error("Modo exemplo indisponível.");
    }
    const { state: nextState, category } = updateDemoCategory(
      resolvedStorage,
      demoState,
      categoryId,
      patch,
      getNow(),
    );
    setDemoState(nextState);
    return category;
  };

  const handleDemoDeleteCategory = async (
    categoryId: string,
    options?: DeleteCategoryRequest,
  ) => {
    if (!demoState) {
      throw new Error("Modo exemplo indisponível.");
    }
    const { state: nextState, result } = deleteDemoCategory(
      resolvedStorage,
      demoState,
      categoryId,
      options,
      getNow(),
    );
    setDemoState(nextState);
    return result;
  };

  const handleDockSelectTab = (tab: DockTab) => {
    if (tab === "home") {
      setScreen({ kind: "home" });
    } else if (tab === "panel") {
      setScreen({ kind: account ? "panel" : "demo" });
    } else if (tab === "income") {
      handleOpenIncome();
    }
  };

  const renderPreferencesSheet = () => {
    if (!preferencesOpen) {
      return null;
    }

    const displayName =
      account?.profile.displayName ||
      account?.user.displayName ||
      account?.user.email ||
      "Modo exemplo";

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Preferências e conta"
        className="absolute inset-0 z-20 flex flex-col justify-end bg-ink/30"
      >
        <div className="rounded-t-[30px] border-t border-border bg-surface px-6 pt-5 pb-7">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-display text-[18px] font-bold tracking-[-0.02em] text-ink">
                {displayName}
              </p>
              {account && (
                <p className="mt-0.5 text-[12px] text-ink-muted">
                  {account.user.email}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setPreferencesOpen(false)}
              aria-label="Fechar preferências"
              className="dindin-card-frost inline-flex h-9 w-9 items-center justify-center rounded-full text-ink"
            >
              <X className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>

          <div className="mt-4 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={toggleLabel}
              className="dindin-card-frost flex h-12 w-full items-center justify-between rounded-[14px] px-4 text-[14px] font-semibold text-ink transition-opacity hover:opacity-85"
            >
              <span>
                {theme === "light"
                  ? "Tema claro (Gelado Fosco)"
                  : "Tema escuro (Companion Noturno)"}
              </span>
              {theme === "light" ? (
                <Moon className="h-4 w-4" strokeWidth={2} />
              ) : (
                <Sun className="h-4 w-4" strokeWidth={2} />
              )}
            </button>

            {account && (
              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Sair da conta"
                className="dindin-error-banner flex h-12 w-full items-center justify-center gap-2 rounded-[14px] px-4 text-[14px] font-semibold transition-opacity hover:opacity-90"
              >
                <LogOut className="h-4 w-4" strokeWidth={2} />
                <span>Sair da conta</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  if (account && accessToken && screen.kind !== "home") {
    return (
      <AppShell>
        <PanelScreen
          summary={monthSummary}
          competencia={activeCompetencia}
          theme={theme}
          mascotFlavor={activeFlavor}
          referenceDate={getNow()}
          isLoading={summaryLoading}
          errorMessage={summaryError}
          onRetry={() => void refreshMonthSummary(accessToken, activeCompetencia)}
          onPreviousCompetencia={() =>
            setActiveCompetencia((prev) => shiftCompetencia(prev, -1))
          }
          onNextCompetencia={() =>
            setActiveCompetencia((prev) => shiftCompetencia(prev, 1))
          }
          onOpenPreferences={() => setPreferencesOpen(true)}
          onOpenIncome={handleOpenIncome}
          onOpenQuickAdd={handleOpenQuickAdd}
          onOpenCategories={handleOpenCategories}
          onSelectTab={handleDockSelectTab}
        />
        <CategoriesManager
          open={categoriesOpen}
          theme={theme}
          categories={account.categories}
          entryCounts={categoryEntryCounts}
          isLoading={categoriesLoading}
          errorMessage={categoriesError}
          onClose={() => setCategoriesOpen(false)}
          onCreateCategory={handleAuthCreateCategory}
          onUpdateCategory={handleAuthUpdateCategory}
          onDeleteCategory={handleAuthDeleteCategory}
        />
        {renderPreferencesSheet()}
      </AppShell>
    );
  }

  return (
    <AppShell>
      {screen.kind === "home" && (
        <HomeScreen
          theme={theme}
          mascotFlavor={activeFlavor}
          onToggleTheme={toggleTheme}
          onStartMonth={() =>
            account
              ? setScreen({ kind: "panel" })
              : setScreen({ kind: "auth", mode: "signup" })
          }
          onOpenPanel={() =>
            account
              ? setScreen({ kind: "panel" })
              : setScreen({ kind: "auth", mode: "login" })
          }
          onOpenDemo={openDemoMode}
        />
      )}

      {screen.kind === "demo" && demoState && (
        <>
          <PanelScreen
            summary={summarizeDemoCompetencia(
              demoState,
              demoState.activeCompetencia,
              DEMO_REFERENCE_DATE,
            )}
            competencia={demoState.activeCompetencia}
            theme={theme}
            mascotFlavor={demoState.profile.mascotFlavor}
            referenceDate={DEMO_REFERENCE_DATE}
            isDemo
            onPreviousCompetencia={() =>
              setDemoState((prev) =>
                prev
                  ? setDemoCompetencia(
                      resolvedStorage,
                      prev,
                      shiftCompetencia(prev.activeCompetencia, -1),
                    )
                  : prev,
              )
            }
            onNextCompetencia={() =>
              setDemoState((prev) =>
                prev
                  ? setDemoCompetencia(
                      resolvedStorage,
                      prev,
                      shiftCompetencia(prev.activeCompetencia, 1),
                    )
                  : prev,
              )
            }
            onOpenPreferences={() => setPreferencesOpen(true)}
            onOpenIncome={handleOpenIncome}
            onOpenQuickAdd={handleOpenQuickAdd}
            onOpenCategories={handleOpenCategories}
            onSelectTab={(tab) => {
              if (tab === "home") {
                setScreen({ kind: "home" });
              } else if (tab === "income") {
                handleOpenIncome();
              }
            }}
            onCreateAccount={() =>
              setScreen({ kind: "auth", mode: "signup" })
            }
            onResetDemo={handleResetDemo}
            onBackHome={() => setScreen({ kind: "home" })}
          />
          <CategoriesManager
            open={categoriesOpen}
            theme={theme}
            categories={demoState.categories}
            entryCounts={countDemoEntriesByCategory(demoState)}
            onClose={() => setCategoriesOpen(false)}
            onCreateCategory={handleDemoCreateCategory}
            onUpdateCategory={handleDemoUpdateCategory}
            onDeleteCategory={handleDemoDeleteCategory}
          />
          {renderPreferencesSheet()}
        </>
      )}

      {screen.kind === "auth" && (
        <AuthScreen
          mode={screen.mode}
          theme={theme}
          mascotFlavor={activeFlavor}
          authClient={resolvedAuthClient}
          onModeChange={(nextMode) =>
            setScreen({ kind: "auth", mode: nextMode })
          }
          onBack={() => setScreen({ kind: "home" })}
          onAuthenticated={hydrateAuthenticatedSession}
        />
      )}
    </AppShell>
  );
}
