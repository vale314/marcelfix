import type { RepairListFilters } from "@/features/employee/repairs/lib/repair-list";
import { WORKSHOP_TRANSFER_DESTINATION } from "@/features/employee/transfers/lib/transfer-confirmation";

export const WORKSHOP_DELIVERIES_PAGE_SIZE = 10;
export const MAX_WORKSHOP_RETURN_BATCH_SIZE = 100;
export const WORKSHOP_RETURN_DIRECTION = "taller_a_sucursal";

export type WorkshopDeliveryItem = Readonly<{
  id: string;
  folio: string;
  branchId: string;
  branchName: string;
  customerName: string;
  customerPhone: string;
  brand: string;
  model: string;
  repairCount: number;
  receivedAt: string;
  readyAt: string;
  updatedAt: string;
}>;

export type WorkshopDeliveriesResult =
  | { status: "success"; filters: RepairListFilters; items: WorkshopDeliveryItem[]; total: number; pageCount: number }
  | { status: "error"; filters: RepairListFilters; message: string };

export type ConfirmedWorkshopReturnItem = Readonly<{
  transferId: string;
  folioId: string;
  folio: string;
  brand: string;
  model: string;
  branchId: string;
  branchName: string;
}>;

export type ConfirmedWorkshopReturn = Readonly<{
  technicianId: string;
  technicianName: string;
  origin: typeof WORKSHOP_TRANSFER_DESTINATION;
  direction: typeof WORKSHOP_RETURN_DIRECTION;
  sentAt: string;
  count: number;
  items: ReadonlyArray<ConfirmedWorkshopReturnItem>;
}>;

export type ConfirmWorkshopReturnState = Readonly<{
  status: "idle" | "error" | "success";
  message: string | null;
  fieldErrors: Readonly<{ technicianNip?: string }>;
  refreshRequired: boolean;
  sessionExpired: boolean;
  confirmation: ConfirmedWorkshopReturn | null;
}>;

export const initialConfirmWorkshopReturnState: ConfirmWorkshopReturnState = {
  status: "idle", message: null, fieldErrors: {}, refreshRequired: false, sessionExpired: false, confirmation: null,
};

export function getWorkshopDeliveriesHref(filters: RepairListFilters) {
  const params = new URLSearchParams();
  if (filters.search) params.set("q", filters.search);
  if (filters.sort !== "updated") params.set("sort", filters.sort);
  if (filters.page > 1) params.set("page", String(filters.page));
  const query = params.toString();
  return `/tecnico/entregas${query ? `?${query}` : ""}`;
}

export function groupWorkshopReturnItems<T extends { branchId: string; branchName: string }>(items: readonly T[]) {
  const groups = new Map<string, { branchId: string; branchName: string; items: T[] }>();
  for (const item of items) {
    const group = groups.get(item.branchId) ?? { branchId: item.branchId, branchName: item.branchName, items: [] };
    group.items.push(item);
    groups.set(item.branchId, group);
  }
  return [...groups.values()].sort((a, b) => a.branchName.localeCompare(b.branchName, "es"));
}

export function uncertainWorkshopReturnState(): ConfirmWorkshopReturnState {
  return {
    ...initialConfirmWorkshopReturnState,
    status: "error",
    message: "No fue posible confirmar el resultado de la salida. Actualiza la lista y revisa los folios antes de intentarlo nuevamente.",
    refreshRequired: true,
  };
}
