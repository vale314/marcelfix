import {
  normalizeRepairListFilters,
  type RepairListFilterInput,
  type RepairListFilters,
} from "@/features/employee/repairs/lib/repair-list";
import type { RepairState } from "@/features/employee/repairs/lib/folio-summary";

export const CUSTOMER_DELIVERIES_PAGE_SIZE = 5;
export type DeliverySection = "delivery" | "receipt";
export type DeliveryPaymentMethod = "efectivo" | "tarjeta" | "transferencia";
export const DELIVERY_PAYMENT_METHODS: ReadonlyArray<{ value: DeliveryPaymentMethod; label: string }> = [
  { value: "efectivo", label: "Efectivo" },
  { value: "tarjeta", label: "Tarjeta" },
  { value: "transferencia", label: "Transferencia" },
];

export type DeliveryTotals = {
  totalCents: number;
  advanceCents: number;
  settlementCents: number;
  paidCents: number;
  balanceCents: number;
  creditCents: number;
  confirmed: boolean;
};
export type DeliveryRevision = {
  updatedAt: string;
  totalCents: number;
  paidCents: number;
  balanceCents: number;
};
export type CustomerDeliveryItem = {
  id: string;
  folio: string;
  customerName: string;
  customerPhone: string;
  equipmentName: string;
  categories: string[];
  date: string;
  totals: DeliveryTotals | null;
};
export type CustomerDeliveryListResult =
  | { status: "success"; section: DeliverySection; filters: RepairListFilters;
      items: CustomerDeliveryItem[]; total: number; pageCount: number;
      counts: { ready: number; deliveredToday: number; unpaid: number } | null }
  | { status: "error"; section: DeliverySection; filters: RepairListFilters; message: string };

export type CustomerDeliveryRepair = {
  id: string;
  subfolio: string;
  name: string;
  categoryName: string;
  problem: string;
  diagnosis: string | null;
  state: RepairState;
  priceCents: number | null;
  excluded: boolean;
};
export type CustomerDeliveryDetail = CustomerDeliveryItem & {
  section: DeliverySection;
  branchName: string;
  description: string;
  color: string | null;
  capacity: string | null;
  imeiLastFour: string | null;
  transferId: string | null;
  branchReceivedAt: string | null;
  branchReceivedBy: string | null;
  revision: DeliveryRevision | null;
  deliveredAt: string | null;
  deliveredBy: string | null;
  deliveryNotes: string | null;
  repairs: CustomerDeliveryRepair[];
  payments: Array<{ id: string; type: "anticipo" | "liquidacion"; cents: number;
    method: DeliveryPaymentMethod; employee: string | null; date: string }>;
};
export type CustomerDeliveryDetailResult =
  | { status: "success"; data: CustomerDeliveryDetail }
  | { status: "not_found" }
  | { status: "error"; message: string };
export type DeliveryOperation = "receipt" | "payment" | "delivery";
export type DeliveryConfirmation = {
  operation: DeliveryOperation;
  folioId: string;
  folio: string;
  employeeName: string;
  occurredAt: string;
  amountCents: number;
};
export type DeliveryActionState = {
  status: "idle" | "error" | "success";
  message: string;
  nipError: string | null;
  refreshRequired: boolean;
  sessionExpired: boolean;
  confirmation: DeliveryConfirmation | null;
};
export const initialDeliveryActionState: DeliveryActionState = {
  status: "idle", message: "", nipError: null, refreshRequired: false,
  sessionExpired: false, confirmation: null,
};

export function normalizeDeliveryFilters(input: RepairListFilterInput = {}): RepairListFilters {
  return normalizeRepairListFilters(input);
}
export function deliverySectionHref(section: DeliverySection) {
  return section === "delivery" ? "/empleado/entregas" : "/empleado/recibir-equipo";
}
export function customerDeliveryListHref(section: DeliverySection, filters: RepairListFilters) {
  const params = new URLSearchParams();
  if (filters.search) params.set("q", filters.search);
  if (filters.sort !== "updated") params.set("sort", filters.sort);
  if (filters.page > 1) params.set("page", String(filters.page));
  const query = params.toString();
  return `${deliverySectionHref(section)}${query ? `?${query}` : ""}`;
}
export function normalizeBranchScannedFolio(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 128) return null;
  const folio = value.trim().replace(/\s/g, "").toUpperCase();
  return folio.length <= 64 && /^MF-[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(folio) ? folio : null;
}
export function deliveryRevisionKey(revision: DeliveryRevision | null) {
  return revision ? `${revision.updatedAt}:${revision.totalCents}:${revision.paidCents}:${revision.balanceCents}` : "";
}
