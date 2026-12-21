import type {
  EmployeeFolioRepair,
  EmployeeFolioSummary,
} from "@/features/employee/repairs/lib/folio-summary";

export { REPAIR_STATES } from "@/features/employee/repairs/lib/folio-summary";

export type WorkshopFolioRepair = EmployeeFolioRepair;

export type WorkshopFolioSummary = Omit<EmployeeFolioSummary, "payment"> & {
  workshopReceivedAt: string;
};

export type WorkshopFolioSummaryResult =
  | {
      status: "success";
      data: WorkshopFolioSummary;
    }
  | {
      status: "not_found";
    }
  | {
      status: "error";
      message: string;
    };
