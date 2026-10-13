import "server-only";

import { getEmployeeSessionBranch } from "@/features/employee/auth/queries/get-employee-session-branch";
import type { EmployeeFolioSecurity } from "@/features/employee/repairs/lib/folio-security";
import { createAdminClient } from "@/lib/supabase/admin";

export type FolioSecurityDatabaseRow = {
  pin_dispositivo_cifrado: string | null;
  contrasena_dispositivo_cifrada: string | null;
  patron_desbloqueo_cifrado: string | null;
  usa_biometria: boolean;
  notas_acceso_cifradas: string | null;

  google_correo_cifrado: string | null;
  google_contrasena_cifrada: string | null;
  google_telefono_cifrado: string | null;

  apple_id_cifrado: string | null;
  apple_contrasena_cifrada: string | null;
  apple_telefono_cifrado: string | null;

  creado_en: string;
};

type SecurityDatabaseRow = {
  id: string;
  security: FolioSecurityDatabaseRow | null;
};

type SecurityReadFailure =
  | {
      status: "not_found";
    }
  | {
      status: "error";
      message: string;
    };

export type EmployeeFolioSecurityResult =
  | {
      status: "success";
      data: EmployeeFolioSecurity;
    }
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

// Uso interno del servidor: autoriza el folio antes de leer su registro.
export async function readEmployeeFolioSecurity(folioId: unknown): Promise<
  | {
      status: "success";
      data: FolioSecurityDatabaseRow | null;
    }
  | SecurityReadFailure
  | null
> {
  try {
    const branch = await getEmployeeSessionBranch();

    if (!branch) {
      return null;
    }

    if (
      typeof folioId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        folioId,
      )
    ) {
      return {
        status: "not_found",
      };
    }

    const supabase = createAdminClient();

    const { data: row, error } = await supabase
      .from("folios")
      .select(selection)
      .eq("id", folioId)
      .eq("sucursal_id", branch.id)
      .abortSignal(AbortSignal.timeout(12_000))
      .maybeSingle()
      .overrideTypes<SecurityDatabaseRow, { merge: false }>();

    if (error) {
      console.error("Error al consultar seguridad del folio:", error.code);

      return {
        status: "error",
        message:
          "No fue posible consultar la seguridad del equipo. Inténtalo nuevamente.",
      };
    }

    if (!row) {
      return {
        status: "not_found",
      };
    }

    return {
      status: "success",
      data: row.security,
    };
  } catch {
    console.error("Error interno al consultar seguridad del folio.");

    return {
      status: "error",
      message:
        "No fue posible consultar la seguridad del equipo. Inténtalo nuevamente.",
    };
  }
}

export async function getEmployeeFolioSecurity(
  folioId: string,
): Promise<EmployeeFolioSecurityResult | null> {
  const result = await readEmployeeFolioSecurity(folioId);

  if (!result || result.status !== "success") {
    return result;
  }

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
