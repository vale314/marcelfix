import type { Metadata } from "next";

import { CustomerDeliveryRepairPage } from "@/features/employee/deliveries/components/customer-delivery-pages";

export const metadata: Metadata = { title: "Detalle de reparación" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ folioId: string; repairId: string }> }) {
  const { folioId, repairId } = await params;
  return <CustomerDeliveryRepairPage folioId={folioId} repairId={repairId} section="delivery" />;
}
