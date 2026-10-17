export const LIVE_QUOTATION_PROTOCOL_VERSION = 1 as const;

export const LIVE_QUOTATION_REQUESTS_CHANNEL =
  "marcelfix:quotation-requests:v1";

export const LIVE_QUOTATION_EVENTS = {
  request: "quotation-request",
  response: "quotation-response",
  closed: "quotation-closed",
} as const;

export type LiveQuotationEquipment = {
  // Opcional para solicitudes protegidas emitidas antes del catálogo propio.
  catalogModelId?: string;
  brand: string;
  model: string;
  modelNumber: string;
  capacity: string;
  color: string;
  imei: string;
  serialNumber: string;
  generalDescription: string;
};

export type LiveQuotationRepair = {
  repairTypeId: string;
  categoryName: string;
  repairTypeName: string;
  problemDescription: string;
};

export type LiveQuotationRequestPayload = {
  version: typeof LIVE_QUOTATION_PROTOCOL_VERSION;
  requestId: string;
  branchId: string;
  branchName: string;
  equipment: LiveQuotationEquipment;
  repairs: LiveQuotationRepair[];
  createdAt: string;
  expiresAt: number;
};

export type LiveQuotationRequestMessage = {
  token: string;
};

export type LiveQuotationResponseItem = {
  repairTypeId: string;
  partsAmount: number;
  laborAmount: number;
};

export type LiveQuotationResponsePayload = {
  version: typeof LIVE_QUOTATION_PROTOCOL_VERSION;
  requestId: string;
  branchId: string;
  requestTokenDigest: string;
  technicianId: string;
  technicianName: string;
  items: LiveQuotationResponseItem[];
  quotedAt: string;
  expiresAt: number;
};

export type LiveQuotationResponseMessage = {
  token: string;
};

export type LiveQuotationClosureReason =
  | "cancelled"
  | "customer_rejected"
  | "accepted";

export type LiveQuotationClosurePayload = {
  version: typeof LIVE_QUOTATION_PROTOCOL_VERSION;
  requestId: string;
  branchId: string;
  requestTokenDigest: string;
  reason: LiveQuotationClosureReason;
  closedAt: string;
  expiresAt: number;
};

export type LiveQuotationClosureMessage = {
  token: string;
};

export function getLiveQuotationResponseChannel(requestId: string) {
  return `marcelfix:quotation-response:v1:${requestId}`;
}

export function getQuotationRequestReference(requestId: string) {
  return `SOL-${requestId.replaceAll("-", "").slice(0, 8).toUpperCase()}`;
}
