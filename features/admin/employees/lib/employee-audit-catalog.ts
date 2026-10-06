export const employeeAuditModules = {
  "Registró recepción": "Recepción",
  "Modificó recepción": "Recepción",
  "Actualizó seguridad": "Recepción",
  "Envió cotización": "Cotizaciones",
  "Registró autorización": "Cotizaciones",
  "Registró rechazo": "Cotizaciones",
  "Registró anticipo": "Pagos",
  "Registró liquidación": "Pagos",
  "Confirmó traslado": "Traslados",
  "Recibió equipo": "Traslados",
  "Entregó equipo": "Entregas",
} as const;

export type EmployeeAuditAction = keyof typeof employeeAuditModules;

export type EmployeeAuditModule =
  (typeof employeeAuditModules)[EmployeeAuditAction];

export function getEmployeeAuditModule(action: string) {
  return employeeAuditModules[action as EmployeeAuditAction] ?? null;
}

export function isReceptionMetricAction(action: string) {
  return action === "Registró recepción";
}

export function isDeliveryMetricAction(action: string) {
  return action === "Entregó equipo";
}

export function isTransferMetricAction(action: string) {
  return action === "Confirmó traslado" || action === "Recibió equipo";
}
