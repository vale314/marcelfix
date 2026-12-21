import type { LiveQuotationResponseItem } from "@/features/quotations/lib/live-quotation-protocol";

export type AiQuotationReference = { title: string; url: string };

export function isAiQuotationReference(value: unknown): value is AiQuotationReference {
  if (!value || typeof value !== "object") return false;
  const reference = value as Record<string, unknown>;
  if (typeof reference.title !== "string" || reference.title.trim().length === 0 || reference.title.length > 120 ||
    typeof reference.url !== "string" || reference.url.length > 800) return false;
  try {
    const url = new URL(reference.url);
    return url.protocol === "https:" && !url.username && !url.password &&
      (!url.port || url.port === "443") &&
      /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(url.hostname) &&
      !/\.(?:localhost|local|internal)$/i.test(url.hostname);
  } catch { return false; }
}

export type AiQuotationItem = {
  repairTypeId: string;
  minimumAmount: number;
  maximumAmount: number;
  confidence: "alta" | "media" | "baja";
  references?: AiQuotationReference[];
};

export type ReceptionQuotation = {
  requestId: string;
  quotedAt: string;
  verificationToken: string;
} & (
  | {
      source: "technician";
      technicianId: string;
      technicianName: string;
      items: LiveQuotationResponseItem[];
    }
  | { source: "ai"; items: AiQuotationItem[] }
);

export type PriceRange = { minimumAmount: number; maximumAmount: number };

export function getSelectedQuotation(
  quotation: ReceptionQuotation,
  repairTypeIds: readonly string[],
): ReceptionQuotation {
  const selectedIds = new Set(repairTypeIds);

  if (quotation.source === "ai") {
    return {
      ...quotation,
      items: quotation.items.filter((item) => selectedIds.has(item.repairTypeId)),
    };
  }

  return {
    ...quotation,
    items: quotation.items.filter((item) => selectedIds.has(item.repairTypeId)),
  };
}

export function getQuotationItemRange(item: LiveQuotationResponseItem | AiQuotationItem): PriceRange {
  if ("minimumAmount" in item) return item;
  const total = (Math.round(item.partsAmount * 100) + Math.round(item.laborAmount * 100)) / 100;
  return { minimumAmount: total, maximumAmount: total };
}

export function getQuotationRange(quotation: ReceptionQuotation): PriceRange {
  const cents = quotation.items.reduce((total, item) => {
    const range = getQuotationItemRange(item);
    return {
      minimumAmount: total.minimumAmount + Math.round(range.minimumAmount * 100),
      maximumAmount: total.maximumAmount + Math.round(range.maximumAmount * 100),
    };
  }, { minimumAmount: 0, maximumAmount: 0 });
  return { minimumAmount: cents.minimumAmount / 100, maximumAmount: cents.maximumAmount / 100 };
}

const currency = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

export function formatQuotationRange(range: PriceRange) {
  return range.minimumAmount === range.maximumAmount
    ? currency.format(range.maximumAmount)
    : `Desde ${currency.format(range.minimumAmount)} hasta ${currency.format(range.maximumAmount)}`;
}

export function getRemainingQuotationRange(range: PriceRange, advance: number): PriceRange {
  const paid = Math.round(advance * 100);
  return {
    minimumAmount: Math.max(0, Math.round(range.minimumAmount * 100) - paid) / 100,
    maximumAmount: Math.max(0, Math.round(range.maximumAmount * 100) - paid) / 100,
  };
}
