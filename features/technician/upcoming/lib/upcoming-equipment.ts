import type { EmployeeFolioSummary } from "@/features/employee/repairs/lib/folio-summary";
import type { WorkshopReceivingFilters } from "@/features/technician/receiving/lib/workshop-receiving";

export type WorkshopUpcomingFolioTab = "resumen" | "equipo" | "estado-fisico";

export type WorkshopUpcomingFolioSummary = Omit<EmployeeFolioSummary, "payment"> & {
  state: "en_transito";
  transferId: string;
  sentAt: string;
  problemDescription: string;
};

export type WorkshopUpcomingFolioSummaryResult =
  | { status: "success"; data: WorkshopUpcomingFolioSummary }
  | { status: "not_found" }
  | { status: "error"; message: string };

export function getWorkshopUpcomingHref(filters: WorkshopReceivingFilters) {
  const params = new URLSearchParams();
  if (filters.search) params.set("q", filters.search);
  if (filters.sort === "oldest") params.set("sort", filters.sort);
  if (filters.page > 1) params.set("page", String(filters.page));
  const query = params.toString();
  return `/tecnico/proximos${query ? `?${query}` : ""}`;
}
