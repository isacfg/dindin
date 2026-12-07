import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  MASCOT_FLAVOR_IDS,
  getCurrentCompetencia,
  shiftCompetencia,
  type Competencia,
  type CreateEntryRequest,
  type MascotFlavorId,
  type MeResponse,
  type MonthSummaryResponse,
  type ThemeMode,
  type UpdateEntryRequest,
  type UpdateProfileRequest,
} from "../shared/index.ts";
import {
  createSupabaseAuthClient,
  type AuthAdapterClient,
  type AuthSession,
} from "./adapters/auth.ts";
import { createHttpApiClient, type ApiClient } from "./adapters/http.ts";
import { AppShell } from "./components/AppShell.tsx";
import type { DockTab } from "./components/FloatingDock.tsx";
import { PreferencesSheet } from "./components/PreferencesSheet.tsx";
import {
  addDemoEntry,
  copyPreviousDemoIncome,
  deleteDemoEntry,
  loadDemoState,
  resetDemoState,
  setDemoCompetencia,
  summarizeDemoCompetencia,
  updateDemoEntry,
  updateDemoProfile,
  type DemoState,
} from "./demo/demoStore.ts";
import { AuthScreen, type AuthScreenMode } from "./screens/AuthScreen.tsx";
import { HomeScreen } from "./screens/HomeScreen.tsx";
import { IncomeScreen } from "./screens/IncomeScreen.tsx";
import { PanelScreen } from "./screens/PanelScreen.tsx";
import { QuickAddScreen } from "./screens/QuickAddScreen.tsx";

const THEME_STORAGE_KEY = "dindin:theme";
const MASCOT_FLAVOR_STORAGE_KEY = "dindin:mascot-flavor";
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
  | { kind: "income"; origin: "panel" | "demo" }
  | { kind: "quick-add"; origin: "panel" | "demo" }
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

function isMascotFlavorId(value: string | null | undefined): value is MascotFlavorId {
  return (
    typeof value === "string" &&
    (MASCOT_FLAVOR_IDS as readonly string[]).includes(value)
  );
}

function readInitialMascotFlavor(storage: Storage | null): MascotFlavorId {
  try {
    const saved = storage?.getItem(MASCOT_FLAVOR_STORAGE_KEY);
    if (isMascotFlavorId(saved)) {
      return saved;
    }
  } catch {
    // Storage indisponível; usa limão padrão.
  }
  return "limao";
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

  const [activeFlavor, setActiveFlavor] = useState<MascotFlavorId>(() =>
    readInitialMascotFlavor(resolvedStorage),
  );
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
  const [preferencesError, setPreferencesError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const hydratedTokenRef = useRef<string | null>(null);
  const hydratingTokenRef = useRef<string | null>(null);
  const profilePatchSeqRef = useRef(0);

  useEffect(() => {
    applyThemeToDocument(theme);
    try {
      resolvedStorage?.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignora falha de escrita em storage restrito.
    }
  }, [theme, resolvedStorage]);

  useEffect(() => {
    try {
      resolvedStorage?.setItem(MASCOT_FLAVOR_STORAGE_KEY, activeFlavor);
    } catch {
      // Ignora falha de escrita em storage restrito.
    }
  }, [activeFlavor, resolvedStorage]);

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
        setMonthSummary(null);
        setSummaryError(null);
        setPreferencesOpen(false);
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

  const accountUserId = account?.user.id ?? null;

  useEffect(() => {
    if (!accountUserId || !accessToken) {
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
  }, [accountUserId, accessToken, activeCompetencia, resolvedClient]);

  const persistAuthenticatedProfilePatch = useCallback(
    async (patch: UpdateProfileRequest) => {
      if (!accessToken) {
        return;
      }
      const seq = ++profilePatchSeqRef.current;
      setPreferencesError(null);
      try {
        const updatedProfile = await resolvedClient.updateProfile(
          accessToken,
          patch,
        );
        if (seq === profilePatchSeqRef.current) {
          setAccount((prev) =>
            prev ? { ...prev, profile: updatedProfile } : prev,
          );
        }
      } catch (error) {
        if (seq === profilePatchSeqRef.current) {
          setPreferencesError(
            error instanceof Error
              ? error.message
              : "Não foi possível salvar suas preferências.",
          );
        }
      }
    },
    [accessToken, resolvedClient],
  );

  const handleSelectTheme = (nextTheme: ThemeMode) => {
    setTheme(nextTheme);
    if (account && accessToken) {
      void persistAuthenticatedProfilePatch({ theme: nextTheme });
    } else if (
      demoState &&
      (screen.kind === "demo" ||
        (screen.kind === "income" && screen.origin === "demo"))
    ) {
      setDemoState(
        updateDemoProfile(
          resolvedStorage,
          demoState,
          { theme: nextTheme },
          getNow(),
        ),
      );
    }
  };

  const handleSelectFlavor = (nextFlavor: MascotFlavorId) => {
    setActiveFlavor(nextFlavor);
    if (account && accessToken) {
      void persistAuthenticatedProfilePatch({ mascotFlavor: nextFlavor });
    } else if (
      demoState &&
      (screen.kind === "demo" ||
        (screen.kind === "income" && screen.origin === "demo"))
    ) {
      setDemoState(
        updateDemoProfile(
          resolvedStorage,
          demoState,
          { mascotFlavor: nextFlavor },
          getNow(),
        ),
      );
    }
  };

  const toggleTheme = () => {
    handleSelectTheme(theme === "light" ? "dark" : "light");
  };

  const openDemoMode = () => {
    const loaded = loadDemoState(resolvedStorage);
    const synced =
      loaded.profile.theme !== theme ||
      loaded.profile.mascotFlavor !== activeFlavor
        ? updateDemoProfile(
            resolvedStorage,
            loaded,
            { theme, mascotFlavor: activeFlavor },
            getNow(),
          )
        : loaded;
    setDemoState(synced);
    setPreferencesOpen(false);
    setPreferencesError(null);
    setScreen({ kind: "demo" });
  };

  const handleResetDemo = () => {
    const reset = resetDemoState(resolvedStorage);
    setDemoState(
      updateDemoProfile(
        resolvedStorage,
        reset,
        { theme, mascotFlavor: activeFlavor },
        getNow(),
      ),
    );
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await resolvedAuthClient.signOut();
      hydratedTokenRef.current = null;
      hydratingTokenRef.current = null;
      setAccessToken(null);
      setAccount(null);
      setMonthSummary(null);
      setSummaryError(null);
      setPreferencesError(null);
      setPreferencesOpen(false);
      setActiveFlavor("limao");
      setScreen({ kind: "home" });
    } finally {
      setSigningOut(false);
    }
  };

  // Slots limpos para os tickets paralelos #6 (Lançar Gasto), #7 (Categorias), #8 (Renda)
  const handleOpenQuickAdd = () => {
    if (account && accessToken) {
      setScreen({ kind: "quick-add", origin: "panel" });
      return;
    }
    if (demoState) {
      setScreen({ kind: "quick-add", origin: "demo" });
    }
  };

  const handleSubmitQuickAdd = async (payload: CreateEntryRequest) => {
    if (
      account &&
      accessToken &&
      screen.kind === "quick-add" &&
      screen.origin === "panel"
    ) {
      const created = await resolvedClient.createEntry(accessToken, payload);
      const targetCompetencia = created.competencia;
      const summary = await resolvedClient.getMonthSummary(
        accessToken,
        targetCompetencia,
      );
      setMonthSummary(summary);
      setActiveCompetencia(targetCompetencia);
      setScreen({ kind: "panel" });
      return;
    }

    if (demoState && screen.kind === "quick-add" && screen.origin === "demo") {
      const nextDemo = addDemoEntry(
        resolvedStorage,
        demoState,
        payload,
        DEMO_REFERENCE_DATE,
      );
      setDemoState(nextDemo);
      setScreen({ kind: "demo" });
    }
  };

  const handleOpenIncome = () => {
    if (account && accessToken) {
      setScreen({ kind: "income", origin: "panel" });
      return;
    }
    if (demoState) {
      setScreen({ kind: "income", origin: "demo" });
    }
  };

  const handleCreateIncome = async (payload: CreateEntryRequest) => {
    if (account && accessToken) {
      const created = await resolvedClient.createEntry(accessToken, payload);
      const targetCompetencia = created.competencia;
      const summary = await resolvedClient.getMonthSummary(
        accessToken,
        targetCompetencia,
      );
      setMonthSummary(summary);
      setActiveCompetencia(targetCompetencia);
      return;
    }

    if (demoState) {
      setDemoState(
        addDemoEntry(
          resolvedStorage,
          demoState,
          payload,
          DEMO_REFERENCE_DATE,
        ),
      );
    }
  };

  const handleUpdateEntry = async (
    entryId: string,
    patch: UpdateEntryRequest,
  ) => {
    if (account && accessToken) {
      await resolvedClient.updateEntry(accessToken, entryId, patch);
      const summary = await resolvedClient.getMonthSummary(
        accessToken,
        activeCompetencia,
      );
      setMonthSummary(summary);
      return;
    }

    if (demoState) {
      setDemoState(
        updateDemoEntry(
          resolvedStorage,
          demoState,
          entryId,
          patch,
          DEMO_REFERENCE_DATE,
        ),
      );
    }
  };

  const handleDeleteEntry = async (entryId: string) => {
    if (account && accessToken) {
      await resolvedClient.deleteEntry(accessToken, entryId);
      const summary = await resolvedClient.getMonthSummary(
        accessToken,
        activeCompetencia,
      );
      setMonthSummary(summary);
      return;
    }

    if (demoState) {
      setDemoState(deleteDemoEntry(resolvedStorage, demoState, entryId));
    }
  };

  const handleCopyPreviousIncome = async () => {
    if (account && accessToken) {
      await resolvedClient.copyPreviousIncome(accessToken, activeCompetencia);
      const summary = await resolvedClient.getMonthSummary(
        accessToken,
        activeCompetencia,
      );
      setMonthSummary(summary);
      return;
    }

    if (demoState) {
      setDemoState(
        copyPreviousDemoIncome(
          resolvedStorage,
          demoState,
          demoState.activeCompetencia,
          DEMO_REFERENCE_DATE,
        ),
      );
    }
  };

  const handleOpenCategories = () => {
    // Ticket #7 conectará o gerenciamento de Categorias aqui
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

  const preferencesDisplayName =
    account?.profile.displayName ||
    account?.user.displayName ||
    account?.user.email ||
    "Modo exemplo";

  const preferencesSheet = (
    <PreferencesSheet
      open={preferencesOpen}
      theme={theme}
      mascotFlavor={activeFlavor}
      displayName={preferencesDisplayName}
      email={account?.user.email}
      isAuthenticated={Boolean(account)}
      isSigningOut={signingOut}
      errorMessage={preferencesError}
      onSelectTheme={handleSelectTheme}
      onSelectFlavor={handleSelectFlavor}
      onSignOut={() => void handleSignOut()}
      onClose={() => {
        setPreferencesOpen(false);
        setPreferencesError(null);
      }}
    />
  );

  if (account && accessToken && screen.kind === "quick-add") {
    return (
      <AppShell>
        <QuickAddScreen
          categories={monthSummary?.categories ?? account.categories}
          currentSobraCents={monthSummary?.sobraCents ?? 0}
          theme={theme}
          referenceDate={getNow()}
          onBack={() => setScreen({ kind: "panel" })}
          onSubmit={handleSubmitQuickAdd}
        />
      </AppShell>
    );
  }

  if (account && accessToken && screen.kind !== "home") {
    if (screen.kind === "income") {
      return (
        <AppShell>
          <IncomeScreen
            summary={monthSummary}
            competencia={activeCompetencia}
            theme={theme}
            mascotFlavor={activeFlavor}
            referenceDate={getNow()}
            isLoading={summaryLoading}
            errorMessage={summaryError}
            onRetry={() =>
              void refreshMonthSummary(accessToken, activeCompetencia)
            }
            onPreviousCompetencia={() =>
              setActiveCompetencia((prev) => shiftCompetencia(prev, -1))
            }
            onNextCompetencia={() =>
              setActiveCompetencia((prev) => shiftCompetencia(prev, 1))
            }
            onOpenPreferences={() => {
              setPreferencesError(null);
              setPreferencesOpen(true);
            }}
            onOpenQuickAdd={handleOpenQuickAdd}
            onOpenCategories={handleOpenCategories}
            onSelectTab={handleDockSelectTab}
            onCreateIncome={handleCreateIncome}
            onUpdateEntry={handleUpdateEntry}
            onDeleteEntry={handleDeleteEntry}
            onCopyPreviousIncome={handleCopyPreviousIncome}
          />
          {preferencesSheet}
        </AppShell>
      );
    }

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
          onOpenPreferences={() => {
            setPreferencesError(null);
            setPreferencesOpen(true);
          }}
          onOpenIncome={handleOpenIncome}
          onOpenQuickAdd={handleOpenQuickAdd}
          onOpenCategories={handleOpenCategories}
          onSelectTab={handleDockSelectTab}
        />
        {preferencesSheet}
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
            mascotFlavor={activeFlavor}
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
            onOpenPreferences={() => {
              setPreferencesError(null);
              setPreferencesOpen(true);
            }}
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
          {preferencesSheet}
        </>
      )}

      {screen.kind === "income" && screen.origin === "demo" && demoState && (
        <>
          <IncomeScreen
            summary={summarizeDemoCompetencia(
              demoState,
              demoState.activeCompetencia,
              DEMO_REFERENCE_DATE,
            )}
            competencia={demoState.activeCompetencia}
            theme={theme}
            mascotFlavor={activeFlavor}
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
            onOpenPreferences={() => {
              setPreferencesError(null);
              setPreferencesOpen(true);
            }}
            onOpenQuickAdd={handleOpenQuickAdd}
            onOpenCategories={handleOpenCategories}
            onSelectTab={(tab) => {
              if (tab === "home") {
                setScreen({ kind: "home" });
              } else if (tab === "panel") {
                setScreen({ kind: "demo" });
              }
            }}
            onCreateAccount={() =>
              setScreen({ kind: "auth", mode: "signup" })
            }
            onResetDemo={handleResetDemo}
            onBackHome={() => setScreen({ kind: "home" })}
            onCreateIncome={handleCreateIncome}
            onUpdateEntry={handleUpdateEntry}
            onDeleteEntry={handleDeleteEntry}
            onCopyPreviousIncome={handleCopyPreviousIncome}
          />
          {preferencesSheet}
        </>
      )}

      {screen.kind === "quick-add" &&
        screen.origin === "demo" &&
        demoState && (
          <QuickAddScreen
            categories={demoState.categories}
            currentSobraCents={
              summarizeDemoCompetencia(
                demoState,
                demoState.activeCompetencia,
                DEMO_REFERENCE_DATE,
              ).sobraCents
            }
            theme={theme}
            referenceDate={DEMO_REFERENCE_DATE}
            onBack={() => setScreen({ kind: "demo" })}
            onSubmit={handleSubmitQuickAdd}
          />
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
