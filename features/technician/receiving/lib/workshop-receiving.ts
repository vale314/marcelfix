import type { RepairState } from "@/features/employee/repairs/lib/folio-summary";
import {
  normalizeRepairListFilters,
  type RepairListFilterInput,
} from "@/features/employee/repairs/lib/repair-list";

export const WORKSHOP_RECEIVING_PAGE_SIZE = 10;
export const WORKSHOP_RECEIVING_SORT_OPTIONS = [
  { value: "newest", label: "Envíos más recientes" },
  { value: "oldest", label: "Envíos más antiguos" },
] as const;

export type WorkshopReceivingFilters = {
  search: string;
  sort: "newest" | "oldest";
  page: number;
};

export type WorkshopIncomingEquipment = {
  transferId: string;
  folioId: string;
  folio: string;
  branchId: string;
  branchName: string;
  customerName: string;
  customerPhone: string;
  brand: string;
  model: string;
  problemDescription: string;
  sentAt: string;
  repairs: Array<{
    id: string;
    subfolio: string;
    repairTypeName: string;
    problemDescription: string;
    state: RepairState;
  }>;
};

export type WorkshopIncomingEquipmentResult =
  | {
      status: "success";
      filters: WorkshopReceivingFilters;
      items: WorkshopIncomingEquipment[];
      total: number;
      pageCount: number;
    }
  | {
      status: "error";
      filters: WorkshopReceivingFilters;
      message: string;
    };

export type WorkshopIncomingLookupResult =
  | { status: "success"; equipment: WorkshopIncomingEquipment }
  | { status: "error"; message: string; sessionExpired: boolean };

export type ConfirmedWorkshopReceipt = {
  transferId: string;
  folioId: string;
  folio: string;
  brand: string;
  model: string;
  branchId: string;
  branchName: string;
  technicianId: string;
  technicianName: string;
  direction: "sucursal_a_taller";
  sentAt: string;
  receivedAt: string;
  globalState: "en_reparacion";
};

export type ReceiveWorkshopEquipmentState = {
  status: "idle" | "error" | "success";
  message: string;
  fieldErrors: { technicianNip?: string };
  refreshRequired: boolean;
  sessionExpired: boolean;
  confirmation: ConfirmedWorkshopReceipt | null;
};

export const initialReceiveWorkshopEquipmentState: ReceiveWorkshopEquipmentState = {
  status: "idle",
  message: "",
  fieldErrors: {},
  refreshRequired: false,
  sessionExpired: false,
  confirmation: null,
};

export function normalizeWorkshopReceivingFilters(
  input: RepairListFilterInput = {},
): WorkshopReceivingFilters {
  const filters = normalizeRepairListFilters(input);
  return {
    ...filters,
    sort: filters.sort === "oldest" ? "oldest" : "newest",
  };
}

export function getWorkshopReceivingHref(filters: WorkshopReceivingFilters) {
  const params = new URLSearchParams();
  if (filters.search) params.set("q", filters.search);
  if (filters.sort === "oldest") params.set("sort", filters.sort);
  if (filters.page > 1) params.set("page", String(filters.page));
  const query = params.toString();
  return `/tecnico/recibir-equipo${query ? `?${query}` : ""}`;
}

// El manifiesto y la etiqueta de recepción codifican el folio como texto plano.
export function normalizeWorkshopScannedFolio(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 128) return null;
  const folio = value.trim().replace(/\s/g, "").toUpperCase();
  return folio.length <= 64 && /^MF-[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(folio)
    ? folio
    : null;
}

export function uncertainWorkshopReceiptState(): ReceiveWorkshopEquipmentState {
  return {
    ...initialReceiveWorkshopEquipmentState,
    status: "error",
    message:
      "No fue posible confirmar el resultado de la recepción. Actualiza la lista y revisa si el equipo ya aparece en Equipos antes de intentarlo nuevamente.",
    refreshRequired: true,
  };
}
