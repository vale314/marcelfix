import {
  normalizeRepairListFilters,
  type GlobalFolioState,
  type RepairListFilterInput,
  type RepairListFilters,
} from "@/features/employee/repairs/lib/repair-list";
import type { Database } from "@/types/database.types";

export const EMPLOYEE_TRANSFERS_PAGE_SIZE = 10;

export const TRANSFER_LIST_TABS = [
  { value: "pending", label: "Pendientes de envío" },
  { value: "transit", label: "En tránsito" },
  { value: "workshop", label: "En taller" },
] as const;

export type TransferListTab = (typeof TRANSFER_LIST_TABS)[number]["value"];

export type TransferDirection =
  Database["public"]["Enums"]["direccion_traslado"];

export type TransferListFilters = RepairListFilters & {
  tab: TransferListTab;
};

export type TransferListFilterInput = RepairListFilterInput & {
  tab?: string | string[];
};

export type TransferListMovement = {
  id: string;
  direction: TransferDirection;
  sentAt: string;
  receivedAt: string | null;
};

export type EmployeeTransferListItem = {
  id: string;
  folio: string;
  customerName: string;
  customerPhone: string;
  brand: string;
  model: string;
  categories: string[];
  state: GlobalFolioState;
  createdAt: string;
  updatedAt: string;
  originName: string;
  destinationName: string;
  movement: TransferListMovement | null;
};

export type TransferListCounts = Record<TransferListTab, number>;

export type EmployeeTransferListResult =
  | {
      status: "success";
      filters: TransferListFilters;
      items: EmployeeTransferListItem[];
      counts: TransferListCounts;
      total: number;
      pageCount: number;
    }
  | {
      status: "error";
      filters: TransferListFilters;
      message: string;
    };

export function normalizeTransferListFilters(
  input: TransferListFilterInput = {},
): TransferListFilters {
  const tabValue = Array.isArray(input.tab) ? input.tab[0] : input.tab;

  const tab =
    TRANSFER_LIST_TABS.find((option) => option.value === tabValue)?.value ??
    "pending";

  return { ...normalizeRepairListFilters(input), tab };
}

export function getTransferListHref(filters: TransferListFilters) {
  const params = new URLSearchParams();

  if (filters.tab !== "pending") params.set("tab", filters.tab);
  if (filters.search) params.set("q", filters.search);
  if (filters.sort !== "updated") params.set("sort", filters.sort);
  if (filters.page > 1) params.set("page", String(filters.page));

  const query = params.toString();

  return `/empleado/traslados${query ? `?${query}` : ""}`;
}
