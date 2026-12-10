import { LayoutGrid, ListChecks, Plus, Wallet } from "lucide-react";
import { useContext } from "react";
import { SidebarMenu } from "./AppShell.tsx";
import { SidebarActions } from "./SidebarActions.tsx";

export type DockTab = "panel" | "income" | "payables";

export interface FloatingDockProps {
  activeTab: DockTab;
  onSelectTab: (tab: DockTab) => void;
  onQuickAdd: () => void;
  showPayables?: boolean;
  quickAddLabel?: string;
}

const DOCK_TABS: readonly {
  id: DockTab;
  label: string;
  Icon: typeof LayoutGrid;
}[] = [
  { id: "panel", label: "Painel", Icon: LayoutGrid },
  { id: "income", label: "Renda", Icon: Wallet },
  { id: "payables", label: "Contas a pagar", Icon: ListChecks },
];

/**
 * Barra de navegação flutuante + FAB circular `+` (DESIGN.md · Single-Elevation Rule).
 */
export function FloatingDock({
  activeTab,
  onSelectTab,
  onQuickAdd,
  showPayables = false,
  quickAddLabel = "Novo lançamento",
}: FloatingDockProps) {
  const menu = useContext(SidebarMenu);
  return (
    <div className="dindin-dock dindin-safe-bottom-dock shrink-0 px-3 lg:flex lg:flex-col pt-2 lg:border-r lg:border-border lg:bg-surface lg:px-4 lg:pt-8">
      <div className="flex items-center gap-1.5 min-[390px]:gap-[10px] lg:h-full lg:flex-col lg:items-stretch lg:gap-4">
        <nav
          aria-label="Navegação principal"
          className="dindin-card-bordered flex h-[54px] flex-1 items-center rounded-full p-[5px] lg:h-auto lg:flex-none lg:flex-col lg:items-stretch lg:gap-1 lg:rounded-none lg:p-0"
        >
          {DOCK_TABS.filter(tab => tab.id !== "payables" || showPayables).map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                aria-label={label}
                aria-current={isActive ? "page" : undefined}
                className={`flex h-[42px] flex-1 items-center justify-center gap-1 rounded-full text-[11px] min-[390px]:gap-1.5 min-[390px]:text-[12px] font-semibold transition-colors lg:flex-none lg:justify-start lg:gap-3 lg:rounded-xl lg:px-3 lg:text-sm ${
                  isActive
                    ? "bg-surface-frost text-ink"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                <Icon className="hidden h-[15px] w-[15px] min-[390px]:inline lg:inline" strokeWidth={2} />
                {id === "payables" ? (
                  <>
                    <span className="hidden lg:inline">{label}</span>
                    <span className="lg:hidden">Contas</span>
                  </>
                ) : <span>{label}</span>}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onQuickAdd}
          aria-label={quickAddLabel}
          className="dindin-cta-primary inline-flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-full transition-opacity hover:opacity-95 active:scale-95 lg:h-11 lg:w-full lg:gap-2 lg:rounded-xl lg:text-sm lg:font-semibold"
        >
          <Plus className="h-[22px] w-[22px] lg:h-[18px] lg:w-[18px]" strokeWidth={2.4} />
          <span className="hidden lg:inline">{quickAddLabel}</span>
        </button>
        {menu && <SidebarActions {...menu} />}
      </div>
    </div>
  );
}
