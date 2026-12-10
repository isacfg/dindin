import { Eye, EyeOff, LogOut, Menu, Moon, Settings2, Sun, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { ThemeMode } from "../../shared/domain.ts";
import { useAmountsHidden } from "./AmountPrivacy.tsx";

export interface SidebarActionsProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onToggleAmounts: () => void;
  onOpenPreferences: () => void;
  onSignOut?: () => void;
  signingOut: boolean;
  error: string | null;
}

const actionClass = "flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold text-ink hover:bg-surface-frost focus-visible:outline focus-visible:outline-accent-limao disabled:opacity-60";

export function SidebarActions({
  theme, onToggleTheme, onToggleAmounts, onOpenPreferences, onSignOut, signingOut, error,
}: SidebarActionsProps) {
  const [open, setOpen] = useState(false);
  const hidden = useAmountsHidden();
  const actionsId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const ThemeIcon = theme === "dark" ? Sun : Moon;
  const VisibilityIcon = hidden ? Eye : EyeOff;
  const themeLabel = theme === "dark" ? "Alternar para tema claro" : "Alternar para tema escuro";

  useEffect(() => {
    if (open) closeButton.current?.focus();
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <>
      <button
        type="button" ref={trigger} aria-label="Menu lateral" aria-expanded={open} aria-controls={actionsId}
        className="dindin-card-bordered flex size-10 shrink-0 items-center justify-center rounded-full lg:hidden"
        onClick={() => setOpen(true)}
      ><Menu aria-hidden="true" className="size-5" /></button>
      {open && <div aria-hidden="true" className="fixed inset-0 z-30 bg-ink/40 lg:hidden" onClick={close} />}
      <aside
        id={actionsId}
        aria-label="Menu lateral"
        className={`${open ? "flex" : "hidden"} fixed inset-y-0 left-0 z-40 w-[min(17rem,85vw)] flex-col gap-1 overflow-y-auto border-r border-border bg-surface px-3 py-4 lg:static lg:mt-auto lg:flex lg:w-full lg:border-0 lg:px-0 lg:py-4`}
        onKeyDown={event => {
          if (!open || closeButton.current?.getClientRects().length === 0) return;
          if (event.key === "Escape") {
            event.stopPropagation();
            close();
          } else if (event.key === "Tab") {
            const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)");
            const first = buttons[0];
            const last = buttons[buttons.length - 1];
            if (event.shiftKey && event.target === first) {
              event.preventDefault();
              last?.focus();
            } else if (!event.shiftKey && event.target === last) {
              event.preventDefault();
              first?.focus();
            }
          }
        }}
      >
        <button ref={closeButton} type="button" aria-label="Fechar menu lateral" className="mb-2 flex size-9 items-center justify-center self-end rounded-full bg-surface-frost lg:hidden" onClick={close}>
          <X aria-hidden="true" className="size-5" />
        </button>
        <button type="button" className={actionClass} onClick={() => { if (open) close(); onOpenPreferences(); }}>
          <Settings2 aria-hidden="true" className="size-4 shrink-0" />Preferências e conta
        </button>
        <button type="button" className={actionClass} aria-label={themeLabel} onClick={onToggleTheme}>
          <ThemeIcon aria-hidden="true" className="size-4 shrink-0" />Tema {theme === "dark" ? "claro" : "escuro"}
        </button>
        <button type="button" className={actionClass} onClick={onToggleAmounts}>
          <VisibilityIcon aria-hidden="true" className="size-4 shrink-0" />{hidden ? "Mostrar valores" : "Ocultar valores"}
        </button>
        {onSignOut && (
          <button type="button" className={actionClass} disabled={signingOut} onClick={onSignOut}>
            <LogOut aria-hidden="true" className="size-4 shrink-0" />{signingOut ? "Saindo…" : "Sair"}
          </button>
        )}
        {error && <p role="alert" className="dindin-error-banner rounded-xl px-3 py-2 text-xs">{error}</p>}
      </aside>
    </>
  );
}
