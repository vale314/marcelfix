"use server";

import type { WorkshopIncomingLookupResult } from "@/features/technician/receiving/lib/workshop-receiving";
import { getWorkshopIncomingEquipmentByFolio } from "@/features/technician/receiving/queries/get-workshop-incoming-equipment";

export async function lookupWorkshopIncomingEquipment(
  folio: string,
): Promise<WorkshopIncomingLookupResult> {
  return getWorkshopIncomingEquipmentByFolio(folio);
}
