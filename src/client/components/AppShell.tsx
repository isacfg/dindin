import type { ReactNode } from "react";

export interface AppShellProps {
  children: ReactNode;
}

/**
 * Moldura mobile-first 390×844 centralizada em telas maiores (DESIGN.md).
 */
export function AppShell({ children }: AppShellProps) {
  return (
    <div className="min-h-dvh w-full bg-surface-frost text-ink flex justify-center sm:items-center sm:py-8">
      <main
        data-testid="dindin-shell"
        className="dindin-device-frame relative flex min-h-dvh w-full max-w-[390px] flex-col overflow-hidden bg-ground text-ink sm:min-h-[844px] sm:rounded-[36px]"
      >
        {children}
      </main>
    </div>
  );
}
