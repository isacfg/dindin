import { useEffect, useState, type FormEvent } from "react";
import { agentApi } from "../adapters/agent-auth.ts";

export function AgentsSettings({ mcp = false }: { mcp?: boolean }) {
  const [devices, setDevices] = useState<Awaited<ReturnType<typeof agentApi.listHosts>>>([]);
  const [token, setToken] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const mcpConfig = JSON.stringify({
    mcpServers: {
      dindin: {
        command: "npx",
        args: ["--yes", "@auth/agent-cli@0.5.1", "mcp", "--url", origin],
      },
    },
  }, null, 2);

  useEffect(() => {
    let active = true;
    void agentApi.listHosts().then(hosts => {
      if (active) setDevices(hosts);
    }).catch(failure => {
      if (active) setError(failure instanceof Error ? failure.message : "Não foi possível carregar os dispositivos.");
    });
    return () => { active = false; };
  }, []);

  async function change(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await action(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Não foi possível atualizar os agentes."); }
    finally { setBusy(false); }
  }

  function createHost(event: FormEvent) {
    event.preventDefault();
    const device = name.trim();
    if (!device) return;
    void change(async () => {
      const result = await agentApi.createHost(device);
      setToken(result.enrollmentToken);
      setCopiedToken(false);
      setName("");
      setDevices(await agentApi.listHosts());
    });
  }

  return (
    <section className="mt-5" aria-labelledby="agents-title">
      <h2 id="agents-title" className="text-[12px] font-semibold text-ink-muted">Agentes da minha conta</h2>
      <div className="mt-2 rounded-[14px] border border-border p-3">
        <p className="mb-3 text-xs text-ink-muted">Dispositivos pareados podem consultar e alterar os dados disponíveis pelo MCP da sua conta.</p>
        <form onSubmit={createHost} className="flex flex-wrap items-center gap-2">
          <input aria-label="Nome do dispositivo do agente" required maxLength={80} placeholder="Nome do dispositivo" value={name} onChange={event => setName(event.target.value)} className="min-w-40 flex-1 rounded-lg border border-border px-2 py-1.5 text-xs" />
          <button type="submit" disabled={busy} className="dindin-cta-primary rounded-lg px-2 py-1.5 text-xs font-semibold">Gerar código de pareamento</button>
        </form>
        {mcp && (
          <details className="mt-3 text-xs">
            <summary className="cursor-pointer font-semibold">Conectar via MCP</summary>
            <ol className="mt-2 list-decimal space-y-1 pl-4 text-ink-muted">
              <li>Adicione a configuração abaixo ao cliente MCP do agente.</li>
              <li>Na ponte, use <code>discover_provider</code> com a origem do DinDin. Em seguida, use <code>enroll_host</code> com o código de uso único.</li>
              <li>Use <code>connect_agent</code> para conectar o agente à sua conta e começar a usar as ferramentas.</li>
            </ol>
            <label className="mt-2 grid gap-1">Endpoint HTTP
              <input readOnly value={`${origin}/mcp`} onFocus={event => event.currentTarget.select()} className="w-full rounded border border-border p-1 font-mono" />
            </label>
            <button type="button" className="mt-2 underline" onClick={() => void navigator.clipboard.writeText(mcpConfig).then(() => setCopied(true)).catch(() => setError("Selecione e copie a configuração abaixo."))}>
              {copied ? "Configuração copiada" : "Copiar configuração MCP"}
            </button>
            <pre className="mt-2 overflow-x-auto rounded bg-ground p-2 font-mono">{mcpConfig}</pre>
          </details>
        )}
        {token && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-ink-muted">Código de pareamento de uso único</span>
            <button type="button" className="font-semibold underline" onClick={() => void navigator.clipboard.writeText(token).then(() => setCopiedToken(true)).catch(() => setError("Não foi possível copiar o código."))}>
              {copiedToken ? "Código copiado" : "Copiar código"}
            </button>
          </div>
        )}
        {devices.length > 0 && <ul className="mt-2">
          {devices.map(device => <li key={device.id} className="flex justify-between gap-2 border-t border-border py-2 text-xs">
            <div><p className="font-semibold">{device.name}</p><p className="text-ink-muted">{device.status === "active" ? "Pareado" : "Aguardando pareamento"}</p></div>
            <button type="button" disabled={busy} className="shrink-0 underline" onClick={() => void change(async () => {
              await agentApi.revokeHost(device.id);
              setDevices(current => current.filter(item => item.id !== device.id));
              if (device.status === "pending_enrollment") setToken("");
            })}>Revogar dispositivo</button>
          </li>)}
        </ul>}
        {error && <p role="alert" className="mt-2 text-xs text-[var(--dindin-error-text)]">{error}</p>}
      </div>
    </section>
  );
}
