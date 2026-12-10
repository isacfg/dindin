import { useEffect, useState } from "react";
import { agentApi, capabilityLabel } from "../adapters/agent-auth.ts";

export function AgentApprovalScreen() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("agent_id") ?? "";
  const code = params.get("code") ?? "";
  const [agent, setAgent] = useState<Awaited<ReturnType<typeof agentApi.get>> | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [approved, setApproved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id || !code) return;
    let active = true;
    void agentApi.get(id).then(item => {
      if (active) setAgent(item);
    }, () => {
      if (active) setError("Pedido indisponível. Confira se o dispositivo foi pareado com esta conta.");
    });
    return () => { active = false; };
  }, [id, code]);

  async function approve() {
    if (!selected.length || busy) return;
    setBusy(true);
    setError("");
    try {
      await agentApi.approve(id, code, selected);
      setApproved(true);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Não foi possível aprovar o agente.");
    } finally {
      setBusy(false);
    }
  }

  const requests = agent?.agent_capability_grants.filter(grant => grant.status === "pending") ?? [];
  return (
    <section className="mx-auto my-auto w-full max-w-lg overflow-y-auto px-5 py-6">
      <h1 className="font-display text-2xl font-bold">Acesso de agente</h1>
      {approved ? <p role="status" className="my-3">Permissões concedidas. Volte ao agente para continuar.</p> : (
        <>
          {!id || !code ? <p className="my-3 text-sm">Abra o link de aprovação fornecido pelo agente.</p> : null}
          {agent && (
            <div className="my-4 grid gap-3 rounded-xl border border-border bg-surface p-4">
              <h2 className="font-semibold">{agent.name}</h2>
              <p className="text-xs text-ink-muted">Código {code}</p>
              {requests.length > 0 ? requests.map(({ capability }) => (
                <label key={capability} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={selected.includes(capability)} onChange={event => setSelected(current =>
                    event.target.checked ? [...current, capability] : current.filter(item => item !== capability))} />
                  {capabilityLabel(capability)}
                </label>
              )) : <p className="text-sm text-ink-muted">Este agente não tem pedidos pendentes.</p>}
              {requests.length > 0 && <button type="button" className="dindin-cta-primary rounded-xl px-3 py-2 text-sm font-semibold disabled:opacity-50" disabled={!selected.length || busy} onClick={() => void approve()}>Aprovar permissões</button>}
            </div>
          )}
          {error && <p role="alert" className="my-2 text-sm text-[var(--dindin-error-text)]">{error}</p>}
        </>
      )}
      <a href="/" className="mt-2 inline-block text-sm font-semibold text-accent-limao-text">Voltar ao dindin</a>
    </section>
  );
}
