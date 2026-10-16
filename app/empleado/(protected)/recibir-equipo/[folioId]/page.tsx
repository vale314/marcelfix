import type { Metadata } from "next";

import { CustomerDeliveryDetailPage } from "@/features/employee/deliveries/components/customer-delivery-pages";

export const metadata: Metadata = { title: "Recibir equipo del taller" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ folioId: string }> }) {
  const { folioId } = await params;
  return <CustomerDeliveryDetailPage folioId={folioId} section="receipt" />;
}
