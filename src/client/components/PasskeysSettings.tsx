import { KeyRound } from "lucide-react";
import { useEffect, useState } from "react";
import type { PasskeysClient } from "../adapters/auth.ts";

export function PasskeysSettings({ client }: { client: PasskeysClient }) {
  const [keys, setKeys] = useState<Awaited<ReturnType<PasskeysClient["list"]>> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void client.list().then(
      result => { if (active) setKeys(result); },
      failure => { if (active) setError(failure.message); },
    );
    return () => { active = false; };
  }, [client]);

  async function change(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
      setKeys(await client.list());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Não foi possível atualizar as passkeys.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-5" aria-labelledby="passkeys-title">
      <h2 id="passkeys-title" className="text-[12px] font-semibold text-ink-muted">Passkeys</h2>
      <div className="mt-2 rounded-[14px] border border-border px-3 py-2">
        <button
          type="button"
          onClick={() => void change(() => client.add())}
          disabled={busy}
          className="flex w-full items-center gap-2 py-1.5 text-left text-sm font-semibold text-accent-limao-text disabled:opacity-60"
        >
          <KeyRound size={16} aria-hidden="true" />
          Adicionar passkey
        </button>
        {keys?.length === 0 && <p className="py-1 text-xs text-ink-muted">Use a biometria, o PIN ou uma chave de segurança para entrar.</p>}
        {keys && keys.length > 0 && (
          <ul className="text-sm">
            {keys.map(({ id, name }) => (
              <li key={id} className="flex items-center justify-between gap-2 border-t border-border py-2">
                <span className="truncate">{name || "Passkey"}</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void change(() => client.remove(id))}
                  className="shrink-0 text-xs font-semibold text-ink-muted hover:underline"
                  aria-label={`Remover ${name || "passkey"}`}
                >
                  Remover
                </button>
              </li>
            ))}
          </ul>
        )}
        {busy && <p role="status" className="py-1 text-xs text-ink-muted">Atualizando passkeys…</p>}
        {error && <p role="alert" className="py-1 text-xs text-[var(--dindin-error-text)]">{error}</p>}
      </div>
    </section>
  );
}
