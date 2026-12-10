import { useEffect, useState } from "react";
import { agentApi } from "../adapters/agent-auth.ts";
import { AgentPermissionForm } from "../components/AgentPermissionForm.tsx";

export function AgentApprovalScreen({ onConfirmPasskey }: { onConfirmPasskey?: () => Promise<unknown> }) {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("agent_id") ?? "";
  const code = params.get("code") ?? "";
  const [agent, setAgent] = useState<{ name: string; capabilities: string[]; approvalId?: string } | null>(null);
  const [approved, setApproved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id || !code) return;
    let active = true;
    async function load() {
      const requests = await agentApi.listPending();
      const pending = requests.filter(request => request.agent_id === id && request.capabilities.length);
      const request = pending[0];
      if (request) return {
        name: request.agent_name,
        capabilities: [...new Set(pending.flatMap(item => item.capabilities))],
        approvalId: pending.length === 1 ? request.approval_id : undefined,
      };
      const item = await agentApi.get(id);
      return {
        name: item.name,
        capabilities: item.agent_capability_grants.filter(grant => grant.status === "pending").map(grant => grant.capability),
      };
    }
    void load().then(item => {
      if (active) setAgent(item);
    }, () => {
      if (active) setError("Pedido indisponível. Confira se o dispositivo foi pareado com esta conta.");
    });
    return () => { active = false; };
  }, [id, code]);

  return (
    <section className="mx-auto my-auto w-full max-w-lg overflow-y-auto px-5 py-6">
      <h1 className="font-display text-2xl font-bold">Acesso de agente</h1>
      <div className="my-4">
        {approved ? <p role="status">Permissões concedidas. Volte ao agente para continuar.</p> :
          agent ? <AgentPermissionForm agentId={id} approvalId={agent.approvalId} name={agent.name} linkCode={code}
            capabilities={[...new Set(agent.capabilities)]}
            onConfirmPasskey={onConfirmPasskey} onApproved={() => setApproved(true)} /> :
          !id || !code ? <p className="text-sm">Abra o link de aprovação fornecido pelo agente.</p> : null}
        {error && <p role="alert" className="text-sm text-[var(--dindin-error-text)]">{error}</p>}
      </div>
      <a href="/" className="mt-2 inline-block text-sm font-semibold text-accent-limao-text">Voltar ao dindin</a>
    </section>
  );
}
