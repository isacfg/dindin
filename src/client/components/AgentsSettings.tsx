import { useEffect, useState, type FormEvent } from "react";
import { agentApi, capabilityLabel } from "../adapters/agent-auth.ts";

export function AgentsSettings() {
  const [agents, setAgents] = useState<Awaited<ReturnType<typeof agentApi.list>>>([]);
  const [token, setToken] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void agentApi.list().then(items => { if (active) setAgents(items); }, failure => {
      if (active) setError(failure.message);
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
      setName("");
    });
  }

  return (
    <section className="mt-5" aria-labelledby="agents-title">
      <h2 id="agents-title" className="text-[12px] font-semibold text-ink-muted">Agentes da minha conta</h2>
      <div className="mt-2 rounded-[14px] border border-border p-3">
        <form onSubmit={createHost} className="flex flex-wrap items-center gap-2">
          <input aria-label="Nome do dispositivo do agente" required maxLength={80} placeholder="Nome do dispositivo" value={name} onChange={event => setName(event.target.value)} className="min-w-40 flex-1 rounded-lg border border-border px-2 py-1.5 text-xs" />
          <button type="submit" disabled={busy} className="dindin-cta-primary rounded-lg px-2 py-1.5 text-xs font-semibold">Gerar código de pareamento</button>
        </form>
        {token && <label className="mt-2 grid gap-1 text-xs text-ink-muted">
          Código de pareamento de uso único
          <input readOnly value={token} onFocus={event => event.currentTarget.select()} className="w-full rounded border border-border p-1 font-mono text-ink" />
        </label>}
        {agents.length > 0 && <ul className="mt-2">
          {agents.map(agent => <li key={agent.agent_id} className="flex justify-between gap-2 border-t border-border py-2 text-xs">
            <div><p className="font-semibold">{agent.name}</p><p className="text-ink-muted">{agent.agent_capability_grants.filter(grant => grant.status === "active").map(grant => capabilityLabel(grant.capability)).join(", ")}</p></div>
            <button type="button" disabled={busy} className="shrink-0 underline" onClick={() => void change(async () => {
              await agentApi.revoke(agent.agent_id);
              setAgents(current => current.filter(item => item.agent_id !== agent.agent_id));
            })}>Revogar</button>
          </li>)}
        </ul>}
        {error && <p role="alert" className="mt-2 text-xs text-[var(--dindin-error-text)]">{error}</p>}
      </div>
    </section>
  );
}
