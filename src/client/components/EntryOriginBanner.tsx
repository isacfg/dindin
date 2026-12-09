import { Landmark, Pencil } from "lucide-react";
import type { AccountOrigin, Entry } from "../../shared/index.ts";

function formatAccountMask(mask: string): string {
  const cleaned = mask.trim();
  if (!cleaned) {
    return "";
  }
  if (cleaned.length <= 4) {
    return `final ${cleaned}`;
  }
  if (cleaned.includes("-")) {
    return `••${cleaned.slice(-5)}`;
  }
  return `final ${cleaned.slice(-4)}`;
}

function formatRegisteredAt(isoDateTime: string): string {
  const parsed = new Date(isoDateTime);
  if (Number.isNaN(parsed.getTime())) {
    return "";
  }
  const datePart = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
  }).format(parsed);
  const timePart = new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(parsed);
  return `${datePart} às ${timePart}`;
}

export function formatEntryOriginTag(
  entry: Entry,
  accountOrigins?: Readonly<Record<string, AccountOrigin>>,
  options?: {
    showManual?: boolean;
    skipIfEquals?: string;
  },
): string | null {
  if (entry.externalSource === "pluggy") {
    const origin = entry.pluggyAccountId
      ? accountOrigins?.[entry.pluggyAccountId]
      : undefined;
    const label = origin?.name.trim() || "Open Finance";
    if (
      options?.skipIfEquals &&
      options.skipIfEquals.trim().toLowerCase() === label.toLowerCase()
    ) {
      return null;
    }
    return label;
  }

  return options?.showManual ? "Manual" : null;
}

export interface EntryOriginBannerProps {
  entry: Entry;
  accountOrigins?: Readonly<Record<string, AccountOrigin>>;
  cardName?: string;
  ownerLabel?: string;
}

export function EntryOriginBanner({
  entry,
  accountOrigins,
  cardName,
  ownerLabel,
}: EntryOriginBannerProps) {
  const isImported = entry.externalSource === "pluggy";
  const origin =
    isImported && entry.pluggyAccountId
      ? accountOrigins?.[entry.pluggyAccountId]
      : undefined;
  const registeredAt = formatRegisteredAt(entry.createdAt);

  if (isImported) {
    const accountTitle = origin?.name.trim()
      ? `Importado · ${origin.name.trim()}`
      : cardName
        ? `Importado · ${cardName}`
        : "Importado · Open Finance";
    const maskLabel = origin ? formatAccountMask(origin.numberMask) : "";
    const accountTypeLabel = origin
      ? `${origin.type === "CREDIT" ? "Cartão" : "Conta"}${maskLabel ? ` ${maskLabel}` : ""}`
      : null;
    const details = [
      accountTypeLabel,
      ownerLabel,
      registeredAt ? `Sincronizado em ${registeredAt}` : null,
    ].filter(Boolean);

    return (
      <div
        data-testid="entry-origin-banner"
        className="dindin-card-frost flex items-start gap-2.5 rounded-[14px] px-3 py-2.5"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-accent-limao-soft text-accent-limao-text">
          <Landmark className="h-3.5 w-3.5" strokeWidth={2.1} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] font-semibold leading-tight text-ink">
            {accountTitle}
          </p>
          {details.length > 0 && (
            <p className="mt-0.5 truncate text-[11px] font-medium text-ink-muted">
              {details.join(" · ")}
            </p>
          )}
        </div>
      </div>
    );
  }

  const manualTitle =
    entry.recurrenceId !== null
      ? "Lançamento manual · Fixo"
      : "Lançamento manual";
  const details = [
    cardName ? `Cartão ${cardName}` : null,
    ownerLabel,
    registeredAt ? `Registrado em ${registeredAt}` : null,
  ].filter(Boolean);

  return (
    <div
      data-testid="entry-origin-banner"
      className="dindin-card-frost flex items-start gap-2.5 rounded-[14px] px-3 py-2.5"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-border bg-surface text-ink-muted">
        <Pencil className="h-3.5 w-3.5" strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12px] font-semibold leading-tight text-ink">
          {manualTitle}
        </p>
        {details.length > 0 && (
          <p className="mt-0.5 truncate text-[11px] font-medium text-ink-muted">
            {details.join(" · ")}
          </p>
        )}
      </div>
    </div>
  );
}
