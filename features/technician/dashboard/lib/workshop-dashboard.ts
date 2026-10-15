import type { GlobalFolioState } from "@/features/employee/repairs/lib/repair-list";

export const WORKSHOP_DASHBOARD_RECENT_LIMIT = 5;

export const WORKSHOP_DASHBOARD_METRICS = [
  {
    key: "incoming",
    group: "Equipos",
    label: "Equipos por llegar",
    href: "/tecnico/proximos",
  },
  {
    key: "inRepair",
    group: "Equipos",
    label: "Equipos en reparación",
    href: "/tecnico/equipos?state=en_reparacion",
  },
  {
    key: "finished",
    group: "Equipos",
    label: "Equipos listos para entrega",
    href: "/tecnico/entregas",
  },
  {
    key: "authorizedRepairs",
    group: "Reparaciones",
    label: "Reparaciones autorizadas",
    href: "/tecnico/equipos?repair=autorizada",
  },
  {
    key: "pendingQuotationRepairs",
    group: "Reparaciones",
    label: "Pendientes de cotización",
    href: "/tecnico/equipos?repair=pendiente_cotizacion",
  },
] as const;

export type WorkshopDashboardMetricKey =
  (typeof WORKSHOP_DASHBOARD_METRICS)[number]["key"];

export type WorkshopDashboardMetrics = Record<
  WorkshopDashboardMetricKey,
  number | null
>;

export type WorkshopDashboardRecentEquipment = {
  id: string;
  folio: string;
  equipmentName: string;
  repairCount: number;
  state: GlobalFolioState;
  branchName: string;
  updatedAt: string;
};

export type WorkshopDashboardRecentResult =
  | { status: "success"; items: WorkshopDashboardRecentEquipment[] }
  | { status: "error"; message: string };

export type WorkshopDashboardData = {
  metrics: WorkshopDashboardMetrics;
  recentEquipment: WorkshopDashboardRecentResult;
};
