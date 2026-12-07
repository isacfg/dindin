import { LogOut, Moon, Sun } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CATEGORY_FLAVORS,
  type MascotFlavorId,
  type MeResponse,
  type ThemeMode,
} from "../shared/index.ts";
import {
  createSupabaseAuthClient,
  type AuthAdapterClient,
  type AuthSession,
} from "./adapters/auth.ts";
import { createHttpApiClient, type ApiClient } from "./adapters/http.ts";
import { AppShell } from "./components/AppShell.tsx";
import { CategoryIcon } from "./components/CategoryIcon.tsx";
import { DindinBot } from "./components/DindinBot.tsx";
import {
  loadDemoState,
  resetDemoState,
  type DemoState,
} from "./demo/demoStore.ts";
import { AuthScreen, type AuthScreenMode } from "./screens/AuthScreen.tsx";
import { DemoPreviewScreen } from "./screens/DemoPreviewScreen.tsx";
import { HomeScreen } from "./screens/HomeScreen.tsx";

const THEME_STORAGE_KEY = "dindin:theme";

export interface AppProps {
  apiClient?: ApiClient;
  authClient?: AuthAdapterClient;
  storage?: Storage;
}

type AppScreen =
  | { kind: "home" }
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

export function App({ apiClient, authClient, storage }: AppProps) {
  const resolvedStorage = useMemo(() => getSafeStorage(storage), [storage]);
  const resolvedClient = useMemo(
    () => apiClient ?? createHttpApiClient(),
    [apiClient],
  );
  const resolvedAuthClient = useMemo(
    () => authClient ?? createSupabaseAuthClient(),
    [authClient],
  );

  const [theme, setTheme] = useState<ThemeMode>(() => {
    const initial = readInitialTheme(resolvedStorage);
    applyThemeToDocument(initial);
    return initial;
  });

  const [activeFlavor, setActiveFlavor] = useState<MascotFlavorId>("limao");
  const [screen, setScreen] = useState<AppScreen>({ kind: "home" });
  const [demoState, setDemoState] = useState<DemoState | null>(null);
  const [account, setAccount] = useState<MeResponse | null>(null);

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
      const me = options?.isSignUp
        ? await resolvedClient.onboarding(
            session.accessToken,
            options.displayName ?? session.user.displayName,
          )
        : await resolvedClient.getMe(session.accessToken);

      setAccount(me);
      if (!options?.isSignUp) {
        setTheme(me.profile.theme);
      }
      setActiveFlavor(me.profile.mascotFlavor);
      setScreen({ kind: "home" });
    },
    [resolvedClient],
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
        setAccount(null);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [resolvedAuthClient, hydrateAuthenticatedSession]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  const toggleLabel =
    theme === "light"
      ? "Alternar para tema escuro"
      : "Alternar para tema claro";

  const openDemoMode = () => {
    setDemoState(loadDemoState(resolvedStorage));
    setScreen({ kind: "demo" });
  };

  const handleResetDemo = () => {
    setDemoState(resetDemoState(resolvedStorage));
  };

  const handleSignOut = async () => {
    await resolvedAuthClient.signOut();
    setAccount(null);
    setActiveFlavor("limao");
    setScreen({ kind: "home" });
  };

  if (account) {
    const greetingName =
      account.profile.displayName || account.user.displayName || account.user.email;

    return (
      <AppShell>
        <header className="flex items-center justify-between px-[22px] pt-7 pb-3">
          <div className="flex items-center gap-2.5">
            <DindinBot flavor={activeFlavor} theme={theme} size="mini" />
            <span className="font-display text-[22px] font-extrabold tracking-[-0.03em] text-ink">
              dindin
            </span>
          </div>

          <div className="flex items-center gap-2">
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

            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sair da conta"
              className="dindin-card-frost inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold text-ink transition-opacity hover:opacity-85 active:scale-95"
            >
              <LogOut className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Sair</span>
            </button>
          </div>
        </header>

        <section className="flex flex-1 flex-col gap-5 px-[22px] py-4">
          <div>
            <p className="text-[12px] font-semibold text-ink-muted">
              Conta conectada
            </p>
            <h1 className="mt-1 font-display text-[28px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink">
              Olá, {greetingName}
            </h1>
            <p className="mt-1 text-[13px] text-ink-muted">
              {account.user.email}
            </p>
          </div>

          <div className="dindin-card-frost rounded-[16px] px-4 py-3.5">
            <div className="mb-2 flex items-center justify-between text-[12px] font-semibold text-ink-muted">
              <span>Tubo de Sobra</span>
              <span className="text-accent-limao-text">
                {account.categories.length} categorias prontas
              </span>
            </div>
            <div
              className="flex h-5 w-full items-center gap-[3px] rounded-full bg-tube-track p-1"
              aria-hidden="true"
            >
              {account.categories.map((category) => (
                <span
                  key={category.id}
                  className="h-full flex-1 rounded-full"
                  style={{
                    backgroundColor: `var(--dindin-flavor-${category.flavor})`,
                  }}
                />
              ))}
              <span className="h-full flex-[1.5] rounded-full bg-accent-limao" />
            </div>
          </div>

          <div>
            <h2 className="mb-2.5 text-[13px] font-semibold text-ink-muted">
              Suas categorias
            </h2>
            <ul className="flex flex-col gap-2">
              {account.categories.map((category) => {
                const palette = CATEGORY_FLAVORS[category.flavor][theme];
                return (
                  <li
                    key={category.id}
                    className="dindin-card-bordered flex items-center justify-between rounded-[15px] px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="inline-flex h-9 w-9 items-center justify-center rounded-[10px]"
                        style={{ backgroundColor: palette.softBg }}
                      >
                        <CategoryIcon
                          icon={category.icon}
                          color={palette.iconColor}
                        />
                      </span>
                      <span className="text-[14px] font-semibold text-ink">
                        {category.name}
                      </span>
                    </div>
                    <span className="text-[12px] font-medium text-ink-soft">
                      {CATEGORY_FLAVORS[category.flavor].label}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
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
          onStartMonth={() => setScreen({ kind: "auth", mode: "signup" })}
          onOpenPanel={() => setScreen({ kind: "auth", mode: "login" })}
          onOpenDemo={openDemoMode}
        />
      )}

      {screen.kind === "demo" && demoState && (
        <DemoPreviewScreen
          demoState={demoState}
          theme={theme}
          onToggleTheme={toggleTheme}
          onResetDemo={handleResetDemo}
          onBackHome={() => setScreen({ kind: "home" })}
          onCreateAccount={() => setScreen({ kind: "auth", mode: "signup" })}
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
