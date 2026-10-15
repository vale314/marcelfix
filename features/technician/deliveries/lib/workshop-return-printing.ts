"use client";

import {
  openTransferManifestDocumentPdf,
  type TransferManifestDocument,
} from "@/features/employee/transfers/lib/transfer-printing";
import {
  groupWorkshopReturnItems,
  type ConfirmedWorkshopReturn,
} from "@/features/technician/deliveries/lib/workshop-deliveries";

export function getWorkshopReturnManifest(confirmation: ConfirmedWorkshopReturn, branchId: string): TransferManifestDocument {
  const group = groupWorkshopReturnItems(confirmation.items).find((item) => item.branchId === branchId);
  if (!group) throw new Error("La sucursal no pertenece a este envío.");
  return {
    title: "Manifiesto de envío a sucursal",
    originName: confirmation.origin,
    destinationName: group.branchName,
    responsibleName: confirmation.technicianName,
    sentAt: confirmation.sentAt,
    items: group.items,
  };
}

export async function openWorkshopReturnManifestPdf(confirmation: ConfirmedWorkshopReturn, branchId: string): Promise<void> {
  return openTransferManifestDocumentPdf(getWorkshopReturnManifest(confirmation, branchId));
}
