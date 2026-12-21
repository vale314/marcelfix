import type { LiveQuotationEquipment } from "@/features/quotations/lib/live-quotation-protocol";
import type { Database } from "@/types/database.types";

type RepairState = Database["public"]["Enums"]["estado_reparacion"];
type FolioState = Database["public"]["Enums"]["estado_global_folio"];
type Confidence = Database["public"]["Enums"]["nivel_confianza_ia"];

export type PendingAiQuotationRepair = {
  repairId: string;
  subfolio: string;
  repairTypeId: string;
  categoryName: string;
  repairTypeName: string;
  problemDescription: string;
  minimumAmount: number;
  maximumAmount: number;
  confidence: Confidence;
};

export type PendingAiQuotation = {
  folioId: string;
  folio: string;
  branchId: string;
  branchName: string;
  createdAt: string;
  revision: string;
  equipment: LiveQuotationEquipment;
  repairs: PendingAiQuotationRepair[];
};

export type PendingAiQuotationsPage = {
  total: number;
  requests: PendingAiQuotation[];
};

export type QuoteAiReceptionConfirmation = {
  folioId: string;
  globalState: FolioState;
  updatedAt: string;
  technicianName: string;
  alreadyQuoted: boolean;
  repairs: Array<{
    repairId: string;
    state: RepairState;
    withinRange: boolean;
  }>;
};

export const aiQuotationPageSize = 20;

export function isQuotationUuid(value: unknown): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function isQuotationDate(value: unknown): value is string {
  return typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    Number.isFinite(Date.parse(value));
}

export function quotationAmountInCents(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) ||
    value < 0 || value > 9_999_999_999.99) return null;
  const cents = Math.round(value * 100);
  return Math.abs(value * 100 - cents) < 0.000001 ? cents : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function parseRepair(value: unknown): PendingAiQuotationRepair | null {
  if (!isRecord(value) || !isQuotationUuid(value.repairId) ||
    !isQuotationUuid(value.repairTypeId) || !nonEmpty(value.subfolio) ||
    !nonEmpty(value.categoryName) || !nonEmpty(value.repairTypeName) ||
    !nonEmpty(value.problemDescription) ||
    (value.confidence !== "alta" && value.confidence !== "media" && value.confidence !== "baja")) return null;
  const minimum = quotationAmountInCents(value.minimumAmount);
  const maximum = quotationAmountInCents(value.maximumAmount);
  if (minimum === null || maximum === null || maximum <= 0 || maximum < minimum) return null;
  return {
    repairId: value.repairId, subfolio: value.subfolio,
    repairTypeId: value.repairTypeId, categoryName: value.categoryName,
    repairTypeName: value.repairTypeName, problemDescription: value.problemDescription,
    minimumAmount: minimum / 100, maximumAmount: maximum / 100,
    confidence: value.confidence,
  };
}

function parseRequest(value: unknown): PendingAiQuotation | null {
  if (!isRecord(value) || !isQuotationUuid(value.folioId) ||
    !isQuotationUuid(value.branchId) || !nonEmpty(value.folio) ||
    !nonEmpty(value.branchName) || !isQuotationDate(value.createdAt) ||
    !isQuotationDate(value.revision) || !isRecord(value.equipment) ||
    !Array.isArray(value.repairs) || value.repairs.length < 1 || value.repairs.length > 40) return null;
  const equipment = value.equipment;
  if (!nonEmpty(equipment.brand) || !nonEmpty(equipment.model) ||
    !nonEmpty(equipment.generalDescription)) return null;
  for (const key of ["modelNumber", "capacity", "color", "imei", "serialNumber"]) {
    if (typeof equipment[key] !== "string") return null;
  }
  const repairs: PendingAiQuotationRepair[] = [];
  for (const item of value.repairs) {
    const parsed = parseRepair(item);
    if (!parsed) return null;
    repairs.push(parsed);
  }
  if (new Set(repairs.map(item => item.repairId)).size !== repairs.length ||
    new Set(repairs.map(item => item.repairTypeId)).size !== repairs.length) return null;
  return {
    folioId: value.folioId, folio: value.folio, branchId: value.branchId,
    branchName: value.branchName, createdAt: value.createdAt, revision: value.revision,
    equipment: {
      brand: equipment.brand, model: equipment.model,
      modelNumber: equipment.modelNumber as string, capacity: equipment.capacity as string,
      color: equipment.color as string, imei: equipment.imei as string,
      serialNumber: equipment.serialNumber as string, generalDescription: equipment.generalDescription,
    },
    repairs,
  };
}

export function parsePendingAiQuotations(value: unknown): PendingAiQuotationsPage | null {
  if (!isRecord(value) || typeof value.total !== "number" ||
    !Number.isSafeInteger(value.total) || value.total < 0 ||
    !Array.isArray(value.requests) || value.requests.length > 100 ||
    value.requests.length > value.total) return null;
  const requests: PendingAiQuotation[] = [];
  for (const item of value.requests) {
    const parsed = parseRequest(item);
    if (!parsed) return null;
    requests.push(parsed);
  }
  if (new Set(requests.map(item => item.folioId)).size !== requests.length) return null;
  return { total: value.total, requests };
}

export function parseQuoteAiReceptionConfirmation(
  value: unknown,
  folioId: string,
  repairIds: string[],
): QuoteAiReceptionConfirmation | null {
  if (!isRecord(value) || value.folioId !== folioId ||
    !isQuotationDate(value.updatedAt) || !nonEmpty(value.technicianName) ||
    typeof value.alreadyQuoted !== "boolean" || !Array.isArray(value.repairs) ||
    value.repairs.length !== repairIds.length) return null;
  const folioStates: FolioState[] = ["en_sucursal", "en_transito", "en_reparacion",
    "esperando_cliente", "finalizado", "listo_para_entregar", "entregado"];
  const repairStates: RepairState[] = ["pendiente_cotizacion", "esperando_cliente",
    "autorizada", "en_reparacion", "rechazada_por_cliente", "rechazada_por_tecnico", "finalizada"];
  if (!folioStates.includes(value.globalState as FolioState)) return null;
  const repairs: QuoteAiReceptionConfirmation["repairs"] = [];
  for (const item of value.repairs) {
    if (!isRecord(item) || !isQuotationUuid(item.repairId) ||
      !repairIds.includes(item.repairId) || typeof item.withinRange !== "boolean" ||
      !repairStates.includes(item.state as RepairState)) return null;
    repairs.push({ repairId: item.repairId, withinRange: item.withinRange, state: item.state as RepairState });
  }
  if (new Set(repairs.map(item => item.repairId)).size !== repairIds.length) return null;
  return {
    folioId, globalState: value.globalState as FolioState, updatedAt: value.updatedAt,
    technicianName: value.technicianName, alreadyQuoted: value.alreadyQuoted, repairs,
  };
}
