import {
  getFolioBalance,
  type EmployeeFolioRepair,
  type FolioPaymentSummary,
} from "@/features/employee/repairs/lib/folio-summary";

export type FolioQuotationMode = "technician" | "ai" | "incomplete";

export type FolioFinancialPresentation = {
  mode: FolioQuotationMode;
  totalLabel: string;
  totalValue: string;
  balanceLabel: string;
  balanceValue: string;
};

const moneyFormatter = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});

export function folioMoney(cents: number) {
  return moneyFormatter.format(cents / 100);
}

export function folioMoneyRange(
  minimum: number | null,
  maximum: number | null,
) {
  if (minimum === null || maximum === null) {
    return "Sin cotización";
  }

  return minimum === maximum
    ? folioMoney(minimum)
    : `${folioMoney(minimum)} – ${folioMoney(maximum)}`;
}

export function getFolioQuotationMode(
  repairs: ReadonlyArray<EmployeeFolioRepair>,
): FolioQuotationMode {
  if (
    repairs.length === 0 ||
    repairs.some(
      ({ price }) => price.minimumCents === null || price.maximumCents === null,
    )
  ) {
    return "incomplete";
  }

  if (repairs.every(({ price }) => price.source === "quotation")) {
    return "technician";
  }

  if (repairs.every(({ price }) => price.source === "estimate")) {
    return "ai";
  }

  return "incomplete";
}

export function getFolioFinancialPresentation(
  repairs: ReadonlyArray<EmployeeFolioRepair>,
  payment: FolioPaymentSummary,
): FolioFinancialPresentation {
  const mode = getFolioQuotationMode(repairs);

  if (mode === "incomplete" || payment.missingPrices > 0) {
    return {
      mode: "incomplete",
      totalLabel: "Precio total por confirmar",
      totalValue: "Por confirmar",
      balanceLabel: "Saldo pendiente",
      balanceValue: "Por confirmar",
    };
  }

  const balance = getFolioBalance(payment);
  const totalLabel = mode === "ai" ? "Precio total estimado" : "Precio total";

  const totalValue = folioMoneyRange(
    payment.minimumCents,
    payment.maximumCents,
  );

  if (balance.kind === "pending") {
    return {
      mode,
      totalLabel,
      totalValue,
      balanceLabel: "Saldo pendiente",
      balanceValue: "Por confirmar",
    };
  }

  if (balance.kind === "mixed") {
    return {
      mode,
      totalLabel,
      totalValue,
      balanceLabel: "Saldo por confirmar",
      balanceValue:
        `Hasta ${folioMoney(balance.maximumDebtCents)} pendiente o ` +
        `${folioMoney(balance.maximumCreditCents)} a favor`,
    };
  }

  const qualifier = payment.hasEstimates ? " aprox." : "";

  return {
    mode,
    totalLabel,
    totalValue,
    balanceLabel:
      (balance.kind === "credit" ? "Saldo a favor" : "Saldo pendiente") +
      qualifier,
    balanceValue: folioMoneyRange(balance.minimumCents, balance.maximumCents),
  };
}
