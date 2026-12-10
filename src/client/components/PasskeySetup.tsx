import { KeyRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { PasskeysClient } from "../adapters/auth.ts";

export function PasskeySetup({ accountId, client }: { accountId: string; client: PasskeysClient }) {
  const key = `dindin:passkey-dismissed:${accountId}`;
  const dialog = useRef<HTMLDialogElement>(null);
  const [needsKey, setNeedsKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (!sessionStorage.getItem(key)) {
      void client.list().then(keys => {
        if (active && keys.length === 0) setNeedsKey(true);
      }).catch(() => {});
    }
    return () => { active = false; };
  }, [client, key]);

  useEffect(() => {
    const element = dialog.current;
    if (needsKey) element?.showModal();
    return () => element?.close();
  }, [needsKey]);

  function dismiss() {
    sessionStorage.setItem(key, "true");
    setNeedsKey(false);
  }

  async function setup() {
    setBusy(true);
    setError("");
    try {
      await client.add();
      dismiss();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Não foi possível cadastrar a passkey.");
    } finally {
      setBusy(false);
    }
  }

  return needsKey && (
    <dialog
      ref={dialog}
      aria-labelledby="passkey-setup-title"
      className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-border bg-surface p-5 text-ink backdrop:bg-black/50"
      onCancel={event => { event.preventDefault(); if (!busy) dismiss(); }}
    >
      <KeyRound className="mb-2 size-5 text-accent-limao-text" aria-hidden="true" />
      <h2 id="passkey-setup-title" className="font-display text-xl font-bold">Configure sua passkey</h2>
      <p className="my-3 text-sm text-ink-muted">Entre no dindin com a biometria, o PIN ou a chave de segurança do seu dispositivo.</p>
      {error && <p role="alert" className="my-2 text-sm text-[var(--dindin-error-text)]">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" disabled={busy} className="rounded-xl border border-border px-3 py-2 text-sm" onClick={dismiss}>Agora não</button>
        <button type="button" disabled={busy} className="dindin-cta-primary rounded-xl px-3 py-2 text-sm font-semibold" onClick={() => void setup()}>
          {busy ? "Aguardando dispositivo…" : "Configurar passkey"}
        </button>
      </div>
    </dialog>
  );
}
