// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import {
  InMemoryAuthAdapter,
  InMemoryStorageAdapter,
} from "../server/adapters/in-memory.ts";
import { createApp } from "../server/app.ts";
import { MASCOT_FLAVOR_IDS, MASCOT_FLAVORS } from "../shared/index.ts";
import { createAppRequestApiClient } from "./adapters/http.ts";
import { App } from "./App.tsx";
import { DindinBot } from "./components/DindinBot.tsx";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

function createTestApiClient() {
  const honoApp = createApp({
    authAdapter: new InMemoryAuthAdapter(),
    storageAdapter: new InMemoryStorageAdapter(),
    now: () => new Date("2026-12-06T12:00:00.000Z"),
  });
  return createAppRequestApiClient(honoApp);
}

afterEach(() => {
  cleanup();
  document.documentElement.dataset.theme = "light";
});

describe("Seam 2 · App Shell, Design System e Alternância de Tema", () => {
  it("renderiza o shell mobile-first com wordmark dindin, Dindin Bot silencioso e prévia da Página Inicial", () => {
    const storage = createMemoryStorage();
    const apiClient = createTestApiClient();

    render(<App apiClient={apiClient} storage={storage} />);

    expect(screen.getByTestId("dindin-shell")).toBeInTheDocument();
    expect(screen.getByText("dindin")).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: /Dindin Bot/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Entrar no dindin/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Ver painel com exemplo/i }),
    ).toBeInTheDocument();
  });

  it("alterna entre tema Claro (Gelado Fosco) e Escuro (Companion Noturno) e persiste no storage", async () => {
    const user = userEvent.setup();
    const storage = createMemoryStorage();
    const apiClient = createTestApiClient();

    const { unmount } = render(<App apiClient={apiClient} storage={storage} />);

    expect(document.documentElement.dataset.theme).toBe("light");

    const toggleButton = screen.getByRole("button", {
      name: /Alternar para tema escuro/i,
    });
    await user.click(toggleButton);

    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(storage.getItem("dindin:theme")).toBe("dark");
    expect(
      screen.getByRole("button", { name: /Alternar para tema claro/i }),
    ).toBeInTheDocument();

    unmount();

    // Novo carregamento respeita preferência persistida
    render(<App apiClient={apiClient} storage={storage} />);
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("renderiza o Dindin Bot vetorial em todos os 10 Sabores oficiais nos modos Claro e Escuro", () => {
    for (const flavor of MASCOT_FLAVOR_IDS) {
      const { unmount } = render(
        <div>
          <DindinBot flavor={flavor} theme="light" size="hero" />
          <DindinBot flavor={flavor} theme="dark" size="mini" />
        </div>,
      );

      const label = MASCOT_FLAVORS[flavor].label;
      const bots = screen.getAllByRole("img", {
        name: new RegExp(`Dindin Bot.*${label}`, "i"),
      });
      expect(bots).toHaveLength(2);
      expect(bots[0]).toHaveAttribute("data-flavor", flavor);
      expect(bots[0]).toHaveAttribute("data-theme", "light");
      expect(bots[1]).toHaveAttribute("data-theme", "dark");

      unmount();
    }
  });
});
