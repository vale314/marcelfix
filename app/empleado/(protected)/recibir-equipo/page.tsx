import type { Metadata } from "next";

import { CustomerDeliveryListPage } from "@/features/employee/deliveries/components/customer-delivery-pages";

export const metadata: Metadata = { title: "Recibir equipo" };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ q?: string | string[]; sort?: string | string[]; page?: string | string[] }> };
export default async function Page({ searchParams }: Props) {
  const params = await searchParams;
  return <CustomerDeliveryListPage section="receipt" input={{ search: params.q, sort: params.sort, page: params.page }} />;
}
