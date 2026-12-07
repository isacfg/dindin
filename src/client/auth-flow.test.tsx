// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import {
  InMemoryAuthAdapter,
  InMemoryStorageAdapter,
} from "../server/adapters/in-memory.ts";
import { createApp } from "../server/app.ts";
import { InMemoryAuthClient } from "./adapters/auth.ts";
import { createAppRequestApiClient } from "./adapters/http.ts";
import { App } from "./App.tsx";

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

function createTestHarness() {
  const authAdapter = new InMemoryAuthAdapter();
  const storageAdapter = new InMemoryStorageAdapter();
  const honoApp = createApp({
    authAdapter,
    storageAdapter,
    now: () => new Date("2026-12-06T12:00:00.000Z"),
  });
  const apiClient = createAppRequestApiClient(honoApp);
  const authClient = new InMemoryAuthClient({ tokenRegistry: authAdapter });
  const storage = createMemoryStorage();

  return { authAdapter, storageAdapter, apiClient, authClient, storage };
}

afterEach(() => {
  cleanup();
  document.documentElement.dataset.theme = "light";
});

describe("Seam 2 · Fluxos de Autenticação e Onboarding (UC-01)", () => {
  it("permite criar conta com nome, e-mail e senha, executa onboarding das 5 categorias padrão e permite sair da conta", async () => {
    const user = userEvent.setup();
    const { apiClient, authClient, storage } = createTestHarness();

    render(
      <App apiClient={apiClient} authClient={authClient} storage={storage} />,
    );

    await user.click(
      screen.getByRole("button", { name: /Começar meu mês/i }),
    );

    expect(
      screen.getByText(/Já começa com 5 categorias prontas/i),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Seu nome/i), "Maria Souza");
    await user.type(screen.getByLabelText(/^E-mail/i), "maria@dindin.app");
    await user.type(screen.getByLabelText(/^Senha/i), "segredo123");

    await user.click(
      screen.getByRole("button", { name: /Criar minha conta/i }),
    );

    await waitFor(() => {
      expect(screen.getByTestId("panel-sobra-value")).toHaveTextContent(
        "R$ 0,00",
      );
    });

    expect(screen.getByText("Sobra no fim do mês")).toBeInTheDocument();
    expect(screen.getByText("Você ganha")).toBeInTheDocument();
    expect(screen.getByText("Você gastou")).toBeInTheDocument();
    expect(
      screen.getByText(/Moradia, Mercado, Transporte, Lazer, Assinaturas/),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /Preferências e conta/i }),
    );
    expect(screen.getByText("Maria Souza")).toBeInTheDocument();
    expect(screen.getByText("maria@dindin.app")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Sair da conta/i }));

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Começar meu mês/i }),
      ).toBeInTheDocument();
    });
  });

  it("permite login de usuário existente com e-mail e senha, alternância de visibilidade da senha e acesso via Continuar com Google", async () => {
    const user = userEvent.setup();
    const authAdapter = new InMemoryAuthAdapter();
    const storageAdapter = new InMemoryStorageAdapter();
    const honoApp = createApp({
      authAdapter,
      storageAdapter,
      now: () => new Date("2026-12-06T12:00:00.000Z"),
    });
    const apiClient = createAppRequestApiClient(honoApp);
    const authClient = new InMemoryAuthClient({
      tokenRegistry: authAdapter,
      initialUsers: [
        {
          id: "user-carlos",
          name: "Carlos Lima",
          email: "carlos@dindin.app",
          password: "minhasenha8",
        },
      ],
      googleUser: {
        id: "user-google-lia",
        name: "Lia Google",
        email: "lia@gmail.com",
      },
    });
    await storageAdapter.upsertProfile({
      userId: "user-carlos",
      displayName: "Carlos Lima",
      theme: "dark",
      mascotFlavor: "acai",
      createdAt: "2026-12-01T10:00:00.000Z",
      updatedAt: "2026-12-01T10:00:00.000Z",
    });

    const storage = createMemoryStorage();

    render(
      <App apiClient={apiClient} authClient={authClient} storage={storage} />,
    );

    await user.click(screen.getByRole("button", { name: /^Painel$/i }));

    const passwordInput = screen.getByLabelText(/^Senha/i);
    expect(passwordInput).toHaveAttribute("type", "password");
    await user.click(screen.getByRole("button", { name: /Mostrar senha/i }));
    expect(passwordInput).toHaveAttribute("type", "text");

    await user.type(screen.getByLabelText(/^E-mail/i), "carlos@dindin.app");
    await user.type(passwordInput, "minhasenha8");
    await user.click(screen.getByRole("button", { name: /Entrar no dindin/i }));

    await waitFor(() => {
      expect(screen.getByTestId("panel-sobra-value")).toHaveTextContent(
        "R$ 0,00",
      );
    });
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(
      screen.getByText(/Moradia, Mercado, Transporte, Lazer, Assinaturas/),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /Preferências e conta/i }),
    );
    expect(screen.getByText("Carlos Lima")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Sair da conta/i }));
    await user.click(screen.getByRole("button", { name: /^Painel$/i }));

    await user.click(
      screen.getByRole("button", { name: /Continuar com Google/i }),
    );

    await waitFor(() => {
      expect(screen.getByTestId("panel-sobra-value")).toHaveTextContent(
        "R$ 0,00",
      );
    });
    await user.click(
      screen.getByRole("button", { name: /Preferências e conta/i }),
    );
    expect(screen.getByText("Lia Google")).toBeInTheDocument();
    expect(screen.getByText("lia@gmail.com")).toBeInTheDocument();
  });

  it("permite alternar entre Login e Cadastro preservando o e-mail, exibe os 5 sabores de categoria (sem Limão) e aciona Esqueci minha senha", async () => {
    const user = userEvent.setup();
    const { apiClient, authClient, storage } = createTestHarness();

    const { container } = render(
      <App apiClient={apiClient} authClient={authClient} storage={storage} />,
    );

    await user.click(screen.getByRole("button", { name: /^Painel$/i }));
    await user.type(screen.getByLabelText(/^E-mail/i), "ana@dindin.app");

    // Troca para Cadastro preservando o e-mail digitado
    const switchButtons = screen.getAllByRole("button", {
      name: /^Criar conta$/i,
    });
    await user.click(switchButtons[0]!);

    expect(screen.getByLabelText(/^E-mail/i)).toHaveValue("ana@dindin.app");
    expect(screen.getByLabelText(/Seu nome/i)).toBeInTheDocument();
    expect(screen.getByText(/Mínimo de 8 caracteres/i)).toBeInTheDocument();

    const dots = Array.from(
      container.querySelectorAll("[data-flavor-dot]"),
    ).map((el) => el.getAttribute("data-flavor-dot"));
    expect(dots).toEqual(["goiaba", "maracuja", "ceu", "acai", "cupuacu"]);
    expect(dots).not.toContain("limao");

    // Volta para Login preservando e-mail e abre recuperação inline
    const loginSwitchButtons = screen.getAllByRole("button", {
      name: /^Entrar$/i,
    });
    await user.click(loginSwitchButtons[0]!);
    expect(screen.getByLabelText(/^E-mail/i)).toHaveValue("ana@dindin.app");

    await user.click(
      screen.getByRole("button", { name: /Esqueci minha senha/i }),
    );
    expect(screen.getByLabelText(/E-mail da conta/i)).toHaveValue(
      "ana@dindin.app",
    );

    await user.click(
      screen.getByRole("button", { name: /Enviar link de recuperação/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Enviamos um link de recuperação para ana@dindin.app/i),
      ).toBeInTheDocument();
    });
    expect(authClient.passwordResetRequests).toEqual(["ana@dindin.app"]);
  });

  it("exibe erros claros E1 e E2 em português preservando o e-mail digitado", async () => {
    const user = userEvent.setup();
    const authAdapter = new InMemoryAuthAdapter();
    const storageAdapter = new InMemoryStorageAdapter();
    const honoApp = createApp({ authAdapter, storageAdapter });
    const apiClient = createAppRequestApiClient(honoApp);
    const authClient = new InMemoryAuthClient({
      tokenRegistry: authAdapter,
      initialUsers: [
        {
          name: "Pedro",
          email: "pedro@dindin.app",
          password: "password123",
        },
      ],
    });
    const storage = createMemoryStorage();

    render(
      <App apiClient={apiClient} authClient={authClient} storage={storage} />,
    );

    // E2 no Cadastro: campos obrigatórios e senha curta preservando e-mail
    await user.click(
      screen.getByRole("button", { name: /Começar meu mês/i }),
    );
    await user.type(screen.getByLabelText(/^E-mail/i), "pedro@dindin.app");
    await user.type(screen.getByLabelText(/^Senha/i), "12345");
    await user.click(
      screen.getByRole("button", { name: /Criar minha conta/i }),
    );

    expect(screen.getByText(/Informe seu nome\./i)).toBeInTheDocument();
    expect(
      screen.getByText(/A senha precisa ter pelo menos 8 caracteres\./i),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^E-mail/i)).toHaveValue("pedro@dindin.app");

    // E1 no Cadastro: e-mail já em uso preservando e-mail
    await user.type(screen.getByLabelText(/Seu nome/i), "Pedro Novo");
    await user.clear(screen.getByLabelText(/^Senha/i));
    await user.type(screen.getByLabelText(/^Senha/i), "novaSenha123");
    await user.click(
      screen.getByRole("button", { name: /Criar minha conta/i }),
    );

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        /Este e-mail já está cadastrado/i,
      );
    });
    expect(screen.getByLabelText(/^E-mail/i)).toHaveValue("pedro@dindin.app");

    // E1 no Login: credenciais inválidas preservando e-mail
    await user.click(screen.getAllByRole("button", { name: /^Entrar$/i })[0]!);
    expect(screen.getByLabelText(/^E-mail/i)).toHaveValue("pedro@dindin.app");

    await user.type(screen.getByLabelText(/^Senha/i), "senha-errada");
    await user.click(screen.getByRole("button", { name: /Entrar no dindin/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        /E-mail ou senha incorretos/i,
      );
    });
    expect(screen.getByLabelText(/^E-mail/i)).toHaveValue("pedro@dindin.app");
  });

  it("executa fluxo completo de recuperação de senha (PASSWORD_RECOVERY -> Definir nova senha -> updatePassword -> Painel)", async () => {
    const user = userEvent.setup();
    const authAdapter = new InMemoryAuthAdapter();
    const storageAdapter = new InMemoryStorageAdapter();
    const honoApp = createApp({
      authAdapter,
      storageAdapter,
      now: () => new Date("2026-12-06T12:00:00.000Z"),
    });
    const apiClient = createAppRequestApiClient(honoApp);
    const authClient = new InMemoryAuthClient({
      tokenRegistry: authAdapter,
      initialUsers: [
        {
          id: "user-ana",
          name: "Ana Silva",
          email: "ana@dindin.app",
          password: "segredo123",
        },
      ],
    });
    const storage = createMemoryStorage();

    render(
      <App apiClient={apiClient} authClient={authClient} storage={storage} />,
    );

    // Dispara evento de recuperação de senha (simula retorno do link de e-mail)
    authClient.triggerPasswordRecovery("ana@dindin.app");

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /Definir nova senha/i }),
      ).toBeInTheDocument();
    });
    expect(screen.queryByTestId("panel-sobra-value")).not.toBeInTheDocument();

    // Valida senha < 6 caracteres e divergência na confirmação
    await user.type(screen.getByLabelText(/^Nova senha$/i), "12345");
    await user.type(screen.getByLabelText(/^Confirmar nova senha$/i), "12345");
    await user.click(
      screen.getByRole("button", { name: /Salvar nova senha/i }),
    );
    expect(
      screen.getByText(/A nova senha precisa ter pelo menos 6 caracteres\./i),
    ).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/^Nova senha$/i));
    await user.clear(screen.getByLabelText(/^Confirmar nova senha$/i));
    await user.type(screen.getByLabelText(/^Nova senha$/i), "novaSenha99");
    await user.type(screen.getByLabelText(/^Confirmar nova senha$/i), "outra99");
    await user.click(
      screen.getByRole("button", { name: /Salvar nova senha/i }),
    );
    expect(screen.getByText(/As senhas não coincidem\./i)).toBeInTheDocument();

    // Submete senha válida
    await user.clear(screen.getByLabelText(/^Confirmar nova senha$/i));
    await user.type(
      screen.getByLabelText(/^Confirmar nova senha$/i),
      "novaSenha99",
    );
    await user.click(
      screen.getByRole("button", { name: /Salvar nova senha/i }),
    );

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(
        /Senha atualizada com sucesso/i,
      );
    });

    await user.click(
      screen.getByRole("button", { name: /Continuar para o painel/i }),
    );

    await waitFor(() => {
      expect(screen.getByTestId("panel-sobra-value")).toHaveTextContent(
        "R$ 0,00",
      );
    });

    // Sai e entra novamente usando a nova senha
    await user.click(
      screen.getByRole("button", { name: /Preferências e conta/i }),
    );
    await user.click(screen.getByRole("button", { name: /Sair da conta/i }));
    await user.click(screen.getByRole("button", { name: /^Painel$/i }));
    await user.type(screen.getByLabelText(/^E-mail/i), "ana@dindin.app");
    await user.type(screen.getByLabelText(/^Senha/i), "novaSenha99");
    await user.click(screen.getByRole("button", { name: /Entrar no dindin/i }));

    await waitFor(() => {
      expect(screen.getByTestId("panel-sobra-value")).toHaveTextContent(
        "R$ 0,00",
      );
    });
  });

  it("redireciona para Página Inicial sem tela branca quando onAuthStateChange emite null em tela autenticada", async () => {
    const user = userEvent.setup();
    const authAdapter = new InMemoryAuthAdapter();
    const storageAdapter = new InMemoryStorageAdapter();
    const honoApp = createApp({
      authAdapter,
      storageAdapter,
      now: () => new Date("2026-12-06T12:00:00.000Z"),
    });
    const apiClient = createAppRequestApiClient(honoApp);
    const authClient = new InMemoryAuthClient({
      tokenRegistry: authAdapter,
      initialUsers: [
        {
          id: "user-ana",
          name: "Ana Silva",
          email: "ana@dindin.app",
          password: "segredo123",
        },
      ],
    });
    const storage = createMemoryStorage();

    render(
      <App apiClient={apiClient} authClient={authClient} storage={storage} />,
    );

    await user.click(screen.getByRole("button", { name: /^Painel$/i }));
    await user.type(screen.getByLabelText(/^E-mail/i), "ana@dindin.app");
    await user.type(screen.getByLabelText(/^Senha/i), "segredo123");
    await user.click(screen.getByRole("button", { name: /Entrar no dindin/i }));

    await waitFor(() => {
      expect(screen.getByTestId("panel-sobra-value")).toBeInTheDocument();
    });

    // Simula expiração/encerramento externo de sessão emitindo null em onAuthStateChange
    await authClient.signOut();

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Começar meu mês/i }),
      ).toBeInTheDocument();
    });
  });
});
