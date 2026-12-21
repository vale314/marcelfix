import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { revealAdminFolioSecurityField } from "@/features/admin/equipment/actions/reveal-admin-folio-security-field";
import { EmployeeFolioSummaryView } from "@/features/employee/repairs/components/employee-folio-summary";
import { getAdminFolioPhysicalCondition } from "@/features/admin/equipment/queries/get-admin-folio-physical-condition";
import { getAdminFolioSecurity } from "@/features/admin/equipment/queries/get-admin-folio-security";
import { getAdminFolioSummary } from "@/features/admin/equipment/queries/get-admin-folio-summary";
import { getAdminFolioTicket } from "@/features/printing/actions/get-folio-ticket";

export const metadata: Metadata = {
  title: "Detalle del equipo",
};

type AdminFolioPageProps = {
  params: Promise<{ folioId: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
};

function FolioLoadError({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <main className="px-4 py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-7xl space-y-4">
        <h1 className="text-2xl font-bold text-slate-950">{title}</h1>

        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
        >
          {message}
        </p>

        <Link
          href="/admin/equipos"
          className="inline-flex text-sm font-semibold text-primary hover:underline"
        >
          Volver a equipos
        </Link>
      </div>
    </main>
  );
}

export default async function AdminFolioPage({
  params,
  searchParams,
}: AdminFolioPageProps) {
  const { folioId } = await params;
  const filters = await searchParams;

  const requestedTab = Array.isArray(filters.tab)
    ? filters.tab[0]
    : filters.tab;

  const activeTab =
    requestedTab === "equipo" ||
    requestedTab === "cotizacion" ||
    requestedTab === "estado-fisico" ||
    requestedTab === "seguridad"
      ? requestedTab
      : "resumen";

  const titles = {
    resumen: "Resumen del equipo",
    equipo: "Equipo",
    cotizacion: "Cotización del equipo",
    "estado-fisico": "Estado físico del equipo",
    seguridad: "Seguridad del equipo",
  };

  const [result, physicalResult, securityResult] = await Promise.all([
    getAdminFolioSummary(folioId, activeTab === "equipo"),

    activeTab === "estado-fisico"
      ? getAdminFolioPhysicalCondition(folioId)
      : Promise.resolve(undefined),

    activeTab === "seguridad"
      ? getAdminFolioSecurity(folioId)
      : Promise.resolve(undefined),
  ]);

  if (!result || physicalResult === null || securityResult === null) {
    redirect("/admin/login");
  }

  if (
    result.status === "not_found" ||
    physicalResult?.status === "not_found" ||
    securityResult?.status === "not_found"
  ) {
    notFound();
  }

  if (result.status === "error") {
    return (
      <FolioLoadError title={titles[activeTab]} message={result.message} />
    );
  }

  if (physicalResult?.status === "error") {
    return (
      <FolioLoadError
        title={titles[activeTab]}
        message={physicalResult.message}
      />
    );
  }

  if (securityResult?.status === "error") {
    return (
      <FolioLoadError
        title={titles[activeTab]}
        message={securityResult.message}
      />
    );
  }

  return (
    <main className="px-4 py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-7xl">
        <EmployeeFolioSummaryView
          data={result.data}
          activeTab={activeTab}
          navigation={{ listHref: "/admin/equipos", listLabel: "Volver a equipos", folioHref: `/admin/equipos/${result.data.id}` }}
          revealSecurityFieldAction={revealAdminFolioSecurityField}
          loadTicketAction={getAdminFolioTicket}
          physicalCondition={
            physicalResult?.status === "success" ? physicalResult.data : null
          }
          security={
            securityResult?.status === "success" ? securityResult.data : null
          }
        />
      </div>
    </main>
  );
}
