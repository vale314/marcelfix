import {
  employeeAuditModules,
  type EmployeeAuditModule,
} from "@/features/admin/employees/lib/employee-audit-catalog";
import { technicianAuditLabels } from "@/features/admin/technicians/lib/technician-audit-catalog";

export const employeeAuditModuleOptions = Array.from(
  new Set<EmployeeAuditModule>(Object.values(employeeAuditModules)),
).map((module) => ({
  value: module,
  label: module,
}));

export const technicianAuditActionOptions = Object.entries(
  technicianAuditLabels,
).map(([action, label]) => ({
  value: action,
  label,
}));

const employeeModuleValues = new Set<string>(
  employeeAuditModuleOptions.map((option) => option.value),
);

const technicianActionValues = new Set<string>(
  technicianAuditActionOptions.map((option) => option.value),
);

export function isEmployeeAuditModule(value: string) {
  return employeeModuleValues.has(value);
}

export function isTechnicianAuditAction(value: string) {
  return technicianActionValues.has(value);
}

export function getEmployeeActionsForModule(module: string) {
  return Object.entries(employeeAuditModules)
    .filter(([, actionModule]) => actionModule === module)
    .map(([action]) => action);
}
