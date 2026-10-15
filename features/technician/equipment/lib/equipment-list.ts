import {
  normalizeRepairListFilters,
  type GlobalFolioState,
  type RepairListFilterInput,
  type RepairListFilters,
} from "@/features/employee/repairs/lib/repair-list";

export {
  GLOBAL_FOLIO_STATES,
  REPAIR_LIST_SORT_OPTIONS as WORKSHOP_EQUIPMENT_SORT_OPTIONS,
  getRepairListPages as getWorkshopEquipmentListPages,
} from "@/features/employee/repairs/lib/repair-list";

export const WORKSHOP_EQUIPMENT_PAGE_SIZE = 10;

export const WORKSHOP_EQUIPMENT_STATE_OPTIONS = [
  { value: "en_reparacion", label: "En reparación" },
  { value: "esperando_cliente", label: "Esperando cliente" },
  { value: "finalizado", label: "Finalizado" },
] as const;

export const WORKSHOP_EQUIPMENT_REPAIR_OPTIONS = [
  { value: "autorizada", label: "Con reparaciones autorizadas" },
  { value: "pendiente_cotizacion", label: "Con pendientes de cotización" },
] as const;

type WorkshopEquipmentState = (typeof WORKSHOP_EQUIPMENT_STATE_OPTIONS)[number]["value"];
type WorkshopEquipmentRepairState = (typeof WORKSHOP_EQUIPMENT_REPAIR_OPTIONS)[number]["value"];

export type WorkshopEquipmentFilters = RepairListFilters & {
  state: WorkshopEquipmentState | null;
  repairState: WorkshopEquipmentRepairState | null;
};

export type WorkshopEquipmentFilterInput = RepairListFilterInput & {
  state?: string | string[];
  repairState?: string | string[];
};

export function normalizeWorkshopEquipmentFilters(
  input: WorkshopEquipmentFilterInput = {},
): WorkshopEquipmentFilters {
  const state = Array.isArray(input.state) ? input.state[0] : input.state;
  const repairState = Array.isArray(input.repairState) ? input.repairState[0] : input.repairState;

  return {
    ...normalizeRepairListFilters(input),
    state: WORKSHOP_EQUIPMENT_STATE_OPTIONS.find((option) => option.value === state)?.value ?? null,
    repairState: WORKSHOP_EQUIPMENT_REPAIR_OPTIONS.find((option) => option.value === repairState)?.value ?? null,
  };
}

export type WorkshopEquipmentListItem = {
  id: string;
  folio: string;
  equipmentName: string;
  state: GlobalFolioState;
  updatedAt: string;
};

export type WorkshopEquipmentListResult =
  | {
      status: "success";
      filters: WorkshopEquipmentFilters;
      items: WorkshopEquipmentListItem[];
      total: number;
      pageCount: number;
    }
  | {
      status: "error";
      filters: WorkshopEquipmentFilters;
      message: string;
    };

export function getWorkshopEquipmentListHref(
  filters: WorkshopEquipmentFilters,
) {
  const params = new URLSearchParams();

  if (filters.search) {
    params.set("q", filters.search);
  }

  if (filters.sort !== "updated") {
    params.set("sort", filters.sort);
  }

  if (filters.state) {
    params.set("state", filters.state);
  }

  if (filters.repairState) {
    params.set("repair", filters.repairState);
  }

  if (filters.page > 1) {
    params.set("page", String(filters.page));
  }

  const query = params.toString();

  return `/tecnico/equipos${query ? `?${query}` : ""}`;
}
