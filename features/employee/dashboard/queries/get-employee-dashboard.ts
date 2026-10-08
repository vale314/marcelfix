import {
  getEmployeeAuditModule,
  type EmployeeAuditModule,
} from "@/features/admin/employees/lib/employee-audit-catalog";
import { createAdminClient } from "@/lib/supabase/admin";

export type EmployeeDashboardAttentionStatus =
  | "en_sucursal"
  | "esperando_cliente"
  | "listo_para_entregar";

export type EmployeeDashboardAttentionItem = {
  id: string;
  folio: string;
  customerName: string;
  device: string;
  status: EmployeeDashboardAttentionStatus;
  updatedAt: string;
};

export type EmployeeDashboardActivityItem = {
  id: string;
  action: string;
  module: EmployeeAuditModule | null;
  folio: string;
  detail: string;
  createdAt: string;
};

export type EmployeeDashboardData = {
  metrics: {
    receivedFromWorkshopToday: number;
    receivedFromWorkshopDifference: number;
    inRepair: number;
    waitingForCustomer: number;
    readyForDelivery: number;
  };
  attention: EmployeeDashboardAttentionItem[];
  recentActivity: EmployeeDashboardActivityItem[];
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const mexicoCityTimeZone = "America/Mexico_City";

const attentionStatuses: EmployeeDashboardAttentionStatus[] = [
  "en_sucursal",
  "esperando_cliente",
  "listo_para_entregar",
];

function getMexicoCityDateParts(date: Date) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: mexicoCityTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const parts = formatter.formatToParts(date);

  const year = Number(parts.find((part) => part.type === "year")?.value);

  const month = Number(parts.find((part) => part.type === "month")?.value);

  const day = Number(parts.find((part) => part.type === "day")?.value);

  return {
    year,
    month,
    day,
  };
}

function getMexicoCityDayBoundaries() {
  const { year, month, day } = getMexicoCityDateParts(new Date());

  // Ciudad de México utiliza UTC-6.
  const todayStart = new Date(Date.UTC(year, month - 1, day, 6, 0, 0, 0));

  const tomorrowStart = new Date(todayStart);
  tomorrowStart.setUTCDate(tomorrowStart.getUTCDate() + 1);

  const yesterdayStart = new Date(todayStart);
  yesterdayStart.setUTCDate(yesterdayStart.getUTCDate() - 1);

  return {
    yesterdayStart: yesterdayStart.toISOString(),
    todayStart: todayStart.toISOString(),
    tomorrowStart: tomorrowStart.toISOString(),
  };
}

function isAttentionStatus(
  status: string,
): status is EmployeeDashboardAttentionStatus {
  return attentionStatuses.includes(status as EmployeeDashboardAttentionStatus);
}

function formatDevice(brand: string | null, model: string | null) {
  const device = [brand, model]
    .map((value) => value?.trim())
    .filter((value): value is string => Boolean(value))
    .join(" ");

  return device || "Equipo sin especificar";
}

function createEmptyDashboard(): EmployeeDashboardData {
  return {
    metrics: {
      receivedFromWorkshopToday: 0,
      receivedFromWorkshopDifference: 0,
      inRepair: 0,
      waitingForCustomer: 0,
      readyForDelivery: 0,
    },
    attention: [],
    recentActivity: [],
  };
}

export async function getEmployeeDashboard(
  branchId: string,
): Promise<EmployeeDashboardData> {
  if (!uuidPattern.test(branchId)) {
    return createEmptyDashboard();
  }

  const supabase = createAdminClient();

  const { yesterdayStart, todayStart, tomorrowStart } =
    getMexicoCityDayBoundaries();

  const [
    receivedTodayResult,
    receivedYesterdayResult,
    inRepairResult,
    waitingForCustomerResult,
    readyForDeliveryResult,
    attentionResult,
    recentActivityResult,
  ] = await Promise.all([
    supabase
      .from("traslados")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("sucursal_id", branchId)
      .eq("direccion", "taller_a_sucursal")
      .gte("recibido_en", todayStart)
      .lt("recibido_en", tomorrowStart),

    supabase
      .from("traslados")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("sucursal_id", branchId)
      .eq("direccion", "taller_a_sucursal")
      .gte("recibido_en", yesterdayStart)
      .lt("recibido_en", todayStart),

    supabase
      .from("folios")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("sucursal_id", branchId)
      .eq("estado_global", "en_reparacion"),

    supabase
      .from("folios")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("sucursal_id", branchId)
      .eq("estado_global", "esperando_cliente"),

    supabase
      .from("folios")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("sucursal_id", branchId)
      .eq("estado_global", "listo_para_entregar"),

    supabase
      .from("folios")
      .select(
        `
          id,
          folio,
          cliente_nombre,
          marca,
          modelo,
          estado_global,
          actualizado_en
        `,
      )
      .eq("sucursal_id", branchId)
      .in("estado_global", attentionStatuses)
      .order("actualizado_en", {
        ascending: false,
      })
      .limit(5),

    supabase
      .from("auditorias_empleados")
      .select(
        `
          id,
          accion,
          folio_id,
          detalle,
          creado_en
        `,
      )
      .eq("sucursal_id", branchId)
      .order("creado_en", {
        ascending: false,
      })
      .order("id", {
        ascending: false,
      })
      .limit(4),
  ]);

  if (receivedTodayResult.error) {
    throw new Error(
      `No fue posible consultar los equipos recibidos hoy: ${receivedTodayResult.error.message}`,
    );
  }

  if (receivedYesterdayResult.error) {
    throw new Error(
      `No fue posible consultar los equipos recibidos ayer: ${receivedYesterdayResult.error.message}`,
    );
  }

  if (inRepairResult.error) {
    throw new Error(
      `No fue posible consultar los equipos en reparación: ${inRepairResult.error.message}`,
    );
  }

  if (waitingForCustomerResult.error) {
    throw new Error(
      `No fue posible consultar los equipos pendientes de autorización: ${waitingForCustomerResult.error.message}`,
    );
  }

  if (readyForDeliveryResult.error) {
    throw new Error(
      `No fue posible consultar los equipos listos para entregar: ${readyForDeliveryResult.error.message}`,
    );
  }

  if (attentionResult.error) {
    throw new Error(
      `No fue posible consultar los equipos que requieren atención: ${attentionResult.error.message}`,
    );
  }

  if (recentActivityResult.error) {
    throw new Error(
      `No fue posible consultar la actividad reciente: ${recentActivityResult.error.message}`,
    );
  }

  const attentionRows = attentionResult.data ?? [];

  const attention = attentionRows.reduce<EmployeeDashboardAttentionItem[]>(
    (items, folio) => {
      if (!isAttentionStatus(folio.estado_global)) {
        return items;
      }

      items.push({
        id: folio.id,
        folio: folio.folio,
        customerName: folio.cliente_nombre,
        device: formatDevice(folio.marca, folio.modelo),
        status: folio.estado_global,
        updatedAt: folio.actualizado_en,
      });

      return items;
    },
    [],
  );

  const auditRows = recentActivityResult.data ?? [];

  const auditFolioIds = [...new Set(auditRows.map((audit) => audit.folio_id))];

  const folioById = new Map<string, string>();

  if (auditFolioIds.length > 0) {
    const { data: folios, error: foliosError } = await supabase
      .from("folios")
      .select("id, folio")
      .in("id", auditFolioIds);

    if (foliosError) {
      throw new Error(
        `No fue posible consultar los folios de la actividad reciente: ${foliosError.message}`,
      );
    }

    (folios ?? []).forEach((folio) => {
      folioById.set(folio.id, folio.folio);
    });
  }

  const recentActivity = auditRows.map(
    (audit): EmployeeDashboardActivityItem => ({
      id: audit.id,
      action: audit.accion,
      module: getEmployeeAuditModule(audit.accion),
      folio: folioById.get(audit.folio_id) ?? "—",
      detail: audit.detalle,
      createdAt: audit.creado_en,
    }),
  );

  const receivedFromWorkshopToday = receivedTodayResult.count ?? 0;

  const receivedFromWorkshopYesterday = receivedYesterdayResult.count ?? 0;

  return {
    metrics: {
      receivedFromWorkshopToday,
      receivedFromWorkshopDifference:
        receivedFromWorkshopToday - receivedFromWorkshopYesterday,
      inRepair: inRepairResult.count ?? 0,
      waitingForCustomer: waitingForCustomerResult.count ?? 0,
      readyForDelivery: readyForDeliveryResult.count ?? 0,
    },
    attention,
    recentActivity,
  };
}
