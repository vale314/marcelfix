import Link from "next/link";

import type { ResolvedAuditsFilters } from "@/features/admin/audits/lib/resolve-audits-filters";

type AuditsTabsProps = {
  filters: ResolvedAuditsFilters;
};

const tabs = [
  {
    value: "empleados",
    label: "Empleados",
  },
  {
    value: "tecnicos",
    label: "Técnicos",
  },
] as const;

export function AuditsTabs({ filters }: AuditsTabsProps) {
  function getTabHref(tab: ResolvedAuditsFilters["tab"]) {
    const params = new URLSearchParams();

    if (tab === "tecnicos") {
      params.set("tipo", "tecnicos");
    }

    if (filters.search) {
      params.set("buscar", filters.search);
    }

    const query = params.toString();

    return query ? `/admin/auditorias?${query}` : "/admin/auditorias";
  }

  return (
    <nav
      aria-label="Tipos de auditoría"
      className="flex border-b border-slate-200"
    >
      {tabs.map((tab) => {
        const isActive = filters.tab === tab.value;

        return (
          <Link
            key={tab.value}
            href={getTabHref(tab.value)}
            aria-current={isActive ? "page" : undefined}
            className={`border-b-2 px-1 pb-3 pt-1 text-sm font-semibold transition ${
              isActive
                ? "border-[var(--primary)] text-[var(--primary)]"
                : "border-transparent text-slate-600 hover:text-slate-950"
            } ${tab.value === "tecnicos" ? "ml-7" : ""}`}
          >
            {tab.label}
          </Link>
        );
      })}
      <Link
        href="/admin/auditorias?tipo=ganancias"
        className="ml-7 border-b-2 border-transparent px-1 pb-3 pt-1 text-sm font-semibold text-slate-600 hover:text-slate-950"
      >
        Ganancias
      </Link>
    </nav>
  );
}
