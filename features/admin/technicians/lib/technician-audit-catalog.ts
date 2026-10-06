export const technicianAuditLabels = {
  RECIBIO_EQUIPO: "Recibió equipo",
  ENVIO_EQUIPO: "Envió equipo",
  COTIZO_REPARACION: "Registró cotización",
  RECOTIZO_REPARACION: "Registró recotización",
  FINALIZO_REPARACION: "Finalizó reparación",
  CANCELO_REPARACION: "Canceló reparación",
} as const;

export type TechnicianAuditAction = keyof typeof technicianAuditLabels;

export function getTechnicianAuditLabel(action: string) {
  return technicianAuditLabels[action as TechnicianAuditAction] ?? action;
}

export function isRepairedDeviceAction(action: string) {
  return action === "FINALIZO_REPARACION";
}

export function isQuotationAction(action: string) {
  return action === "COTIZO_REPARACION" || action === "RECOTIZO_REPARACION";
}

export function isDeliveredDeviceAction(action: string) {
  return action === "ENVIO_EQUIPO";
}
