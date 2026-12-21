import type { GlobalFolioState } from "@/features/employee/repairs/lib/repair-list";

export const REPAIR_STATES = {
  pendiente_cotizacion: {
    label: "Pendiente de cotización",
    className: "bg-amber-50 text-amber-700",
  },
  esperando_cliente: {
    label: "Esperando cliente",
    className: "bg-orange-50 text-orange-700",
  },
  autorizada: {
    label: "Autorizada",
    className: "bg-violet-50 text-violet-700",
  },
  en_reparacion: {
    label: "En reparación",
    className: "bg-blue-50 text-blue-700",
  },
  rechazada_por_cliente: {
    label: "Rechazada por cliente",
    className: "bg-red-50 text-red-700",
  },
  rechazada_por_tecnico: {
    label: "Rechazada por técnico",
    className: "bg-rose-50 text-rose-700",
  },
  finalizada: {
    label: "Finalizada",
    className: "bg-emerald-50 text-emerald-700",
  },
} as const;

export type RepairState = keyof typeof REPAIR_STATES;

export type QuotationState = "pendiente" | "autorizada" | "rechazada";

type DatabaseAmount = number | string;

export type FolioQuotationRow = {
  monto_refacciones: DatabaseAmount;
  monto_honorarios: DatabaseAmount;
  estado_cotizacion: QuotationState;
  monto_recotizacion: DatabaseAmount | null;
  estado_recotizacion: QuotationState | null;
};

export type FolioEstimateRow = {
  monto_minimo: DatabaseAmount;
  monto_maximo: DatabaseAmount;
};

export type FolioPaymentRow = {
  tipo_pago: "anticipo" | "liquidacion";
  monto: DatabaseAmount;
};

export type FolioRepairPrice = {
  source: "quotation" | "estimate" | "none";
  minimumCents: number | null;
  maximumCents: number | null;
  quotationState: QuotationState | null;
  extraCents: number | null;
  extraState: QuotationState | null;
};

export type EmployeeFolioRepair = {
  id: string;
  subfolio: string;
  categoryName: string;
  repairTypeName: string;
  problemDescription: string;
  state: RepairState;
  updatedAt: string;
  price: FolioRepairPrice;
};

export type FolioPaymentSummary = {
  minimumCents: number;
  maximumCents: number;
  advanceCents: number;
  settlementCents: number;
  paidCents: number;
  missingPrices: number;
  hasEstimates: boolean;
  pendingExtras: number;
};

export type EmployeeFolioEquipment = Readonly<{
  brand: string;
  model: string;
  modelNumber: string | null;
  capacity: string | null;
  color: string | null;
  imei: string | null;
  serialNumber: string | null;
  description: string;
}>;

export type EmployeeFolioSummary = {
  id: string;
  folio: string;
  branchName: string;
  customerName: string;
  customerPhone: string;
  equipmentName: string;
  color: string | null;
  imeiLastFour: string | null;
  equipment: EmployeeFolioEquipment | null;
  state: GlobalFolioState;
  receivedBy: string | null;
  receivedAt: string;
  deliveredBy: string | null;
  deliveredAt: string | null;
  repairs: EmployeeFolioRepair[];
  payment: FolioPaymentSummary;
};

function toCents(value: DatabaseAmount) {
  const amount = Number(value);
  const cents = Math.round(amount * 100);

  if (
    (typeof value === "string" && value.trim() === "") ||
    !Number.isFinite(amount) ||
    amount < 0 ||
    !Number.isSafeInteger(cents)
  ) {
    throw new Error("Importe inválido en el resumen del folio.");
  }

  return cents;
}

export function isRejectedRepair(state: RepairState) {
  return state === "rechazada_por_cliente" || state === "rechazada_por_tecnico";
}

export function getCommercialRepairPrice(
  quotation: Pick<FolioQuotationRow, "estado_cotizacion" | "estado_recotizacion"> | null,
  estimate: FolioEstimateRow | null,
  sale: { inicial: number; adicional: number | null } | undefined,
): FolioRepairPrice {
  if (!quotation) return getFolioRepairPrice(null, estimate);
  if (!sale || (sale.adicional === null) !== (quotation.estado_recotizacion === null)) {
    // El estado y la venta se leen por separado. Rechazar una mezcla de versiones.
    throw new Error("Actualiza la reparación para confirmar el precio.");
  }
  const extraCents = sale.adicional === null ? null : toCents(sale.adicional);
  const total = toCents(sale.inicial) +
    (quotation.estado_recotizacion === "autorizada" ? (extraCents ?? 0) : 0);
  return {
    source: "quotation",
    minimumCents: total,
    maximumCents: total,
    quotationState: quotation.estado_cotizacion,
    extraCents,
    extraState: quotation.estado_recotizacion,
  };
}

// El taller ve el importe que cotizó, sin parámetros ni precios de venta.
export function getFolioRepairPrice(
  quotation: FolioQuotationRow | null,
  estimate: FolioEstimateRow | null,
): FolioRepairPrice {
  if (quotation) {
    const extraCents =
      quotation.monto_recotizacion === null
        ? null
        : toCents(quotation.monto_recotizacion);

    const total =
      toCents(quotation.monto_refacciones) +
      toCents(quotation.monto_honorarios) +
      (quotation.estado_recotizacion === "autorizada" ? (extraCents ?? 0) : 0);

    return {
      source: "quotation",
      minimumCents: total,
      maximumCents: total,
      quotationState: quotation.estado_cotizacion,
      extraCents,
      extraState: quotation.estado_recotizacion,
    };
  }

  if (estimate) {
    const minimumCents = toCents(estimate.monto_minimo);
    const maximumCents = toCents(estimate.monto_maximo);

    if (maximumCents < minimumCents) {
      throw new Error("Rango de estimación inválido.");
    }

    return {
      source: "estimate",
      minimumCents,
      maximumCents,
      quotationState: null,
      extraCents: null,
      extraState: null,
    };
  }

  return {
    source: "none",
    minimumCents: null,
    maximumCents: null,
    quotationState: null,
    extraCents: null,
    extraState: null,
  };
}

export function getFolioPaymentSummary(
  repairs: EmployeeFolioRepair[],
  payments: FolioPaymentRow[],
): FolioPaymentSummary {
  const summary: FolioPaymentSummary = {
    minimumCents: 0,
    maximumCents: 0,
    advanceCents: 0,
    settlementCents: 0,
    paidCents: 0,
    missingPrices: 0,
    hasEstimates: false,
    pendingExtras: 0,
  };

  for (const repair of repairs) {
    if (
      isRejectedRepair(repair.state) ||
      repair.price.quotationState === "rechazada"
    ) {
      continue;
    }

    const price = repair.price;

    if (price.minimumCents === null || price.maximumCents === null) {
      summary.missingPrices++;
      continue;
    }

    summary.minimumCents += price.minimumCents;
    summary.maximumCents += price.maximumCents;

    if (price.source === "estimate") {
      summary.hasEstimates = true;
    }

    if (price.extraState === "pendiente") {
      summary.pendingExtras++;
    }
  }

  for (const payment of payments) {
    const amount = toCents(payment.monto);

    if (payment.tipo_pago === "anticipo") {
      summary.advanceCents += amount;
    } else {
      summary.settlementCents += amount;
    }
  }

  summary.paidCents = summary.advanceCents + summary.settlementCents;

  return summary;
}

export type FolioBalance =
  | {
      kind: "pending";
    }
  | {
      kind: "debt" | "credit";
      minimumCents: number;
      maximumCents: number;
    }
  | {
      kind: "mixed";
      maximumCreditCents: number;
      maximumDebtCents: number;
    };

export function getFolioBalance(payment: FolioPaymentSummary): FolioBalance {
  if (payment.missingPrices > 0) {
    return { kind: "pending" };
  }

  const minimum = payment.minimumCents - payment.paidCents;
  const maximum = payment.maximumCents - payment.paidCents;

  if (minimum >= 0) {
    return {
      kind: "debt",
      minimumCents: minimum,
      maximumCents: maximum,
    };
  }

  if (maximum <= 0) {
    return {
      kind: "credit",
      minimumCents: -maximum,
      maximumCents: -minimum,
    };
  }

  return {
    kind: "mixed",
    maximumCreditCents: -minimum,
    maximumDebtCents: maximum,
  };
}
