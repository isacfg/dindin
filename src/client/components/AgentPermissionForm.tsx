import { useState, type FormEvent } from "react";
import { AgentReauthenticationRequired, agentApi, capabilityLabel } from "../adapters/agent-auth.ts";

interface AgentPermissionFormProps {
  agentId: string;
  approvalId?: string;
  name: string;
  capabilities: string[];
  linkCode?: string;
  onConfirmPasskey?: () => Promise<unknown>;
  onApproved: () => void;
}

export function AgentPermissionForm({
  agentId, approvalId, name, capabilities, linkCode, onConfirmPasskey, onApproved,
}: AgentPermissionFormProps) {
  const [selected, setSelected] = useState<string[]>([]);
  const [code, setCode] = useState(linkCode ?? "");
  const [busy, setBusy] = useState(false);
  const [needsPasskey, setNeedsPasskey] = useState(false);
  const [error, setError] = useState("");

  async function approve(event: FormEvent) {
    event.preventDefault();
    if (!selected.length || !code.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      if (needsPasskey) {
        await onConfirmPasskey?.();
        setNeedsPasskey(false);
      }
      await agentApi.approve(agentId, code, selected, approvalId);
      onApproved();
    } catch (failure) {
      if (failure instanceof AgentReauthenticationRequired && onConfirmPasskey) setNeedsPasskey(true);
      setError(failure instanceof Error ? failure.message : "Não foi possível aprovar o agente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="grid gap-2 rounded-xl border border-border p-3" onSubmit={approve}>
      <h3 className="font-semibold">{name}</h3>
      {linkCode && <p className="text-xs text-ink-muted">Código {linkCode}</p>}
      {capabilities.length === 0 ? <p className="text-xs text-ink-muted">Este agente não tem permissões pendentes.</p> : (
        <>
          <fieldset disabled={busy} className="grid gap-2">
            <legend className="mb-1 text-xs text-ink-muted">Permissões solicitadas</legend>
            {capabilities.map(capability => (
              <label key={capability} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={selected.includes(capability)} onChange={event => {
                  const checked = event.target.checked;
                  setSelected(current => checked ? [...current, capability] : current.filter(item => item !== capability));
                }} />
                {capabilityLabel(capability)}
              </label>
            ))}
          </fieldset>
          {!linkCode && (
            <label className="grid gap-1 text-xs">
              Código de aprovação fornecido pelo agente
              <input required autoComplete="off" autoCapitalize="characters" spellCheck={false} value={code}
                onChange={event => setCode(event.target.value)} disabled={busy}
                className="rounded-lg border border-border bg-ground px-2 py-1.5 font-mono" />
            </label>
          )}
          <button type="submit" disabled={!selected.length || !code.trim() || busy}
            className="dindin-cta-primary rounded-xl px-3 py-2 text-xs font-semibold disabled:opacity-50">
            {busy ? "Confirmando…" : needsPasskey ? "Confirmar com passkey" : "Aprovar permissões"}
          </button>
        </>
      )}
      {error && <p role="alert" className="text-xs text-[var(--dindin-error-text)]">{error}</p>}
    </form>
  );
}
