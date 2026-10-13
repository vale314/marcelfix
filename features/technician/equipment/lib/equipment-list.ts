import type {
  GlobalFolioState,
  RepairListFilterInput,
  RepairListFilters,
} from "@/features/employee/repairs/lib/repair-list";

export {
  GLOBAL_FOLIO_STATES,
  REPAIR_LIST_SORT_OPTIONS as WORKSHOP_EQUIPMENT_SORT_OPTIONS,
  getRepairListPages as getWorkshopEquipmentListPages,
  normalizeRepairListFilters as normalizeWorkshopEquipmentFilters,
} from "@/features/employee/repairs/lib/repair-list";

export const WORKSHOP_EQUIPMENT_PAGE_SIZE = 10;

export type WorkshopEquipmentFilters = RepairListFilters;

export type WorkshopEquipmentFilterInput = RepairListFilterInput;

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

  if (filters.page > 1) {
    params.set("page", String(filters.page));
  }

  const query = params.toString();

  return `/tecnico/equipos${query ? `?${query}` : ""}`;
}
