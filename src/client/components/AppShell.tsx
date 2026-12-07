import type { ReactNode } from "react";

export interface AppShellProps {
  children: ReactNode;
}

/**
 * Moldura mobile-first 390×844 centralizada em telas maiores (DESIGN.md).
 */
export function AppShell({ children }: AppShellProps) {
  return (
    <div className="flex min-h-dvh w-full justify-center overflow-x-hidden bg-surface-frost text-ink sm:items-center sm:py-8">
      <main
        data-testid="dindin-shell"
        className="dindin-device-frame dindin-safe-top relative flex h-dvh w-full max-w-[390px] flex-col overflow-x-hidden overflow-y-hidden bg-ground text-ink sm:h-[844px] sm:max-h-[calc(100dvh-2rem)] sm:rounded-[36px]"
      >
        {children}
      </main>
    </div>
  );
}
