import "server-only";

import type { EmployeeFolioSecurity } from "@/features/employee/repairs/lib/folio-security";
import type { FolioSecurityDatabaseRow } from "@/features/employee/repairs/queries/get-employee-folio-security";
import { getWorkshopSession } from "@/features/technician/auth/queries/get-workshop-session";
import { isWorkshopFolioId, workshopFolioQuery } from "@/features/technician/equipment/lib/workshop-folio-access";
import { createAdminClient } from "@/lib/supabase/admin";

type SecurityDatabaseRow = {
  id: string;
  security: FolioSecurityDatabaseRow | null;
};

type SecurityReadFailure =
  | { status: "not_found" }
  | { status: "error"; message: string };

export type WorkshopFolioSecurityResult =
  | { status: "success"; data: EmployeeFolioSecurity }
  | SecurityReadFailure;

const selection = `
  id,
  security:seguridad_folios!fk_seguridad_folios_folio (
    pin_dispositivo_cifrado, contrasena_dispositivo_cifrada,
    patron_desbloqueo_cifrado, usa_biometria, notas_acceso_cifradas,
    google_correo_cifrado, google_contrasena_cifrada,
    google_telefono_cifrado, apple_id_cifrado,
    apple_contrasena_cifrada, apple_telefono_cifrado, creado_en
  )
`;

function failure(): SecurityReadFailure {
  return {
    status: "error",
    message: "No fue posible consultar la seguridad del equipo. Inténtalo nuevamente.",
  };
}

// Solo para el servidor: el registro cifrado nunca se envía como props a la vista.
export async function readWorkshopFolioSecurity(
  folioId: unknown,
): Promise<{ status: "success"; data: FolioSecurityDatabaseRow | null } | SecurityReadFailure | null> {
  try {
    if (!(await getWorkshopSession())) return null;
    if (!isWorkshopFolioId(folioId)) return { status: "not_found" };
    const { data: row, error } = await workshopFolioQuery(createAdminClient(), folioId, selection)
      .abortSignal(AbortSignal.timeout(12_000))
      .maybeSingle()
      .overrideTypes<SecurityDatabaseRow | null, { merge: false }>();

    if (error) return failure();
    if (!row) return { status: "not_found" };
    return { status: "success", data: row.security };
  } catch {
    return failure();
  }
}

export async function getWorkshopFolioSecurity(
  folioId: string,
): Promise<WorkshopFolioSecurityResult | null> {
  const result = await readWorkshopFolioSecurity(folioId);
  if (!result || result.status !== "success") return result;
  const security = result.data;
  return {
    status: "success",
    data: {
      registered: security !== null,
      usesBiometrics: security?.usa_biometria ?? null,
      recordedAt: security?.creado_en ?? null,
      availableFields: {
        devicePin: Boolean(security?.pin_dispositivo_cifrado),
        devicePassword: Boolean(security?.contrasena_dispositivo_cifrada),
        unlockPattern: Boolean(security?.patron_desbloqueo_cifrado),
        accessNotes: Boolean(security?.notas_acceso_cifradas),
        googleEmail: Boolean(security?.google_correo_cifrado),
        googlePhone: Boolean(security?.google_telefono_cifrado),
        googlePassword: Boolean(security?.google_contrasena_cifrada),
        appleId: Boolean(security?.apple_id_cifrado),
        applePhone: Boolean(security?.apple_telefono_cifrado),
        applePassword: Boolean(security?.apple_contrasena_cifrada),
      },
    },
  };
}
