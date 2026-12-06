import { ArrowLeft } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { ThemeMode } from "../shared/index.ts";
import { createHttpApiClient, type ApiClient } from "./adapters/http.ts";
import { AppShell } from "./components/AppShell.tsx";
import { DindinBot } from "./components/DindinBot.tsx";
import {
  loadDemoState,
  resetDemoState,
  type DemoState,
} from "./demo/demoStore.ts";
import { DemoPreviewScreen } from "./screens/DemoPreviewScreen.tsx";
import { HomeScreen } from "./screens/HomeScreen.tsx";

const THEME_STORAGE_KEY = "dindin:theme";

export interface AppProps {
  apiClient?: ApiClient;
  storage?: Storage;
}

type AppScreen =
  | { kind: "home" }
  | { kind: "demo" }
  | { kind: "auth"; mode: "login" | "register" };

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

export function App({ apiClient, storage }: AppProps) {
  const resolvedStorage = useMemo(() => getSafeStorage(storage), [storage]);
  // Mantido no contrato de AppProps para integração do fluxo autenticado (#4+)
  useMemo(() => apiClient ?? createHttpApiClient(), [apiClient]);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    const initial = readInitialTheme(resolvedStorage);
    applyThemeToDocument(initial);
    return initial;
  });

  const [screen, setScreen] = useState<AppScreen>({ kind: "home" });
  const [demoState, setDemoState] = useState<DemoState | null>(null);

  useEffect(() => {
    applyThemeToDocument(theme);
    try {
      resolvedStorage?.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignora falha de escrita em storage restrito.
    }
  }, [theme, resolvedStorage]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  const openDemoMode = () => {
    setDemoState(loadDemoState(resolvedStorage));
    setScreen({ kind: "demo" });
  };

  const handleResetDemo = () => {
    setDemoState(resetDemoState(resolvedStorage));
  };

  return (
    <AppShell>
      {screen.kind === "home" && (
        <HomeScreen
          theme={theme}
          onToggleTheme={toggleTheme}
          onStartMonth={() => setScreen({ kind: "auth", mode: "register" })}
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
          onCreateAccount={() => setScreen({ kind: "auth", mode: "register" })}
        />
      )}

      {screen.kind === "auth" && (
        <div className="flex flex-1 flex-col justify-between p-6">
          <header className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => setScreen({ kind: "home" })}
              className="dindin-card-frost inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold text-ink"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2.2} />
              Voltar ao início
            </button>
            <span className="font-display text-[18px] font-extrabold tracking-[-0.03em] text-ink">
              dindin
            </span>
          </header>

          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <DindinBot flavor="limao" theme={theme} size="auth" />
            <h1 className="mt-5 font-display text-[26px] font-extrabold tracking-[-0.03em] text-ink">
              {screen.mode === "register" ? "Criar conta" : "Entrar no dindin"}
            </h1>
            <p className="mt-2 max-w-[280px] text-[14px] text-ink-muted">
              Acesso em construção no fluxo de autenticação.
            </p>
          </div>
        </div>
      )}
    </AppShell>
  );
}
