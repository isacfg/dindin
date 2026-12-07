import { Home, LayoutGrid, Plus, Wallet } from "lucide-react";

export type DockTab = "home" | "panel" | "income";

export interface FloatingDockProps {
  activeTab: DockTab;
  onSelectTab: (tab: DockTab) => void;
  onQuickAdd: () => void;
}

const DOCK_TABS: readonly {
  id: DockTab;
  label: string;
  Icon: typeof Home;
}[] = [
  { id: "home", label: "Início", Icon: Home },
  { id: "panel", label: "Painel", Icon: LayoutGrid },
  { id: "income", label: "Renda", Icon: Wallet },
];

/**
 * Barra de navegação flutuante + FAB circular `+` (DESIGN.md · Single-Elevation Rule).
 */
export function FloatingDock({
  activeTab,
  onSelectTab,
  onQuickAdd,
}: FloatingDockProps) {
  return (
    <div className="dindin-safe-bottom-dock shrink-0 px-[22px] pt-2">
      <div className="flex items-center gap-[10px]">
        <nav
          aria-label="Navegação principal"
          className="dindin-card-bordered flex h-[54px] flex-1 items-center rounded-full p-[5px]"
        >
          {DOCK_TABS.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                aria-current={isActive ? "page" : undefined}
                className={`flex h-[42px] flex-1 items-center justify-center gap-1.5 rounded-full text-[12px] font-semibold transition-colors ${
                  isActive
                    ? "bg-surface-frost text-ink"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                <Icon className="h-[15px] w-[15px]" strokeWidth={2} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onQuickAdd}
          aria-label="Novo lançamento"
          className="dindin-cta-primary inline-flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-full transition-opacity hover:opacity-95 active:scale-95"
        >
          <Plus className="h-[22px] w-[22px]" strokeWidth={2.4} />
        </button>
      </div>
    </div>
  );
}
