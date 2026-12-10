import { createContext, type ReactNode } from "react";
import { AmountPrivacy } from "./AmountPrivacy.tsx";
import type { SidebarActionsProps } from "./SidebarActions.tsx";

export const SidebarMenu = createContext<SidebarActionsProps | null>(null);

export interface AppShellProps {
  children: ReactNode;
  amountsHidden?: boolean;
  menu?: SidebarActionsProps;
}

export function AppShell({ children, amountsHidden = false, menu }: AppShellProps) {
  return (
    <AmountPrivacy.Provider value={amountsHidden}>
      <SidebarMenu.Provider value={menu ?? null}>
        <main
          data-testid="dindin-shell"
          className="dindin-safe-top relative flex h-dvh w-full flex-col overflow-x-hidden overflow-y-hidden bg-ground text-ink"
        >
          {children}
        </main>
      </SidebarMenu.Provider>
    </AmountPrivacy.Provider>
  );
}
