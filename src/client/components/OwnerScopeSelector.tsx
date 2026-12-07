import type { MonthOwnerScope } from "../../shared/index.ts";

export interface OwnerScopeSelectorProps {
  ownerScope: MonthOwnerScope;
  partnerLabel: string;
  onChange: (scope: MonthOwnerScope) => void;
}

/**
 * Seletor segmentado do espaço do casal (Casal | Meu | Parceiro) seguindo
 * Gelado Fosco & Companion Noturno e a Single-Elevation Rule (DESIGN.md).
 */
export function OwnerScopeSelector({
  ownerScope,
  partnerLabel,
  onChange,
}: OwnerScopeSelectorProps) {
  const options: readonly { id: MonthOwnerScope; label: string }[] = [
    { id: "all", label: "Casal" },
    { id: "me", label: "Meu" },
    { id: "partner", label: partnerLabel },
  ];

  return (
    <div
      role="tablist"
      aria-label="Filtro do casal"
      className="dindin-card-frost grid grid-cols-3 gap-1 rounded-full p-1"
    >
      {options.map((option) => {
        const isSelected = ownerScope === option.id;
        return (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={isSelected}
            onClick={() => onChange(option.id)}
            className={`h-8 truncate rounded-full px-3 text-[12px] font-semibold transition-colors ${
              isSelected
                ? "bg-surface text-ink"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
