"use server";

import {
  isFolioSecurityField,
  parseFolioUnlockPattern,
  type FolioSecurityField,
  type RevealFolioSecurityResult,
} from "@/features/employee/repairs/lib/folio-security";

import {
  readAdminFolioSecurity,
  type FolioSecurityDatabaseRow,
} from "@/features/admin/equipment/queries/get-admin-folio-security";

import { decryptSensitiveValue } from "@/lib/security/sensitive-data";

const columns = {
  devicePin: "pin_dispositivo_cifrado",
  devicePassword: "contrasena_dispositivo_cifrada",
  unlockPattern: "patron_desbloqueo_cifrado",
  accessNotes: "notas_acceso_cifradas",

  googleEmail: "google_correo_cifrado",
  googlePhone: "google_telefono_cifrado",
  googlePassword: "google_contrasena_cifrada",

  appleId: "apple_id_cifrado",
  applePhone: "apple_telefono_cifrado",
  applePassword: "apple_contrasena_cifrada",
} as const satisfies Record<FolioSecurityField, keyof FolioSecurityDatabaseRow>;

export async function revealAdminFolioSecurityField(
  folioId: string,
  field: FolioSecurityField,
): Promise<RevealFolioSecurityResult> {
  if (!isFolioSecurityField(field)) {
    return {
      status: "error",
      message: "El dato solicitado no es válido.",
    };
  }

  try {
    const result = await readAdminFolioSecurity(folioId);

    if (!result) {
      return {
        status: "error",
        message:
          "Tu sesión administrativa no es válida. Inicia sesión y completa la verificación.",
      };
    }

    if (result.status === "not_found") {
      return {
        status: "error",
        message: "No fue posible acceder a la seguridad de este equipo.",
      };
    }

    if (result.status === "error") {
      return result;
    }

    const encryptedValue = result.data?.[columns[field]] ?? null;
    const value = decryptSensitiveValue(encryptedValue);

    if (value === null) {
      return {
        status: "success",
        data: null,
      };
    }

    if (field === "unlockPattern") {
      const nodes = parseFolioUnlockPattern(value);

      if (!nodes) {
        return {
          status: "error",
          message:
            "No fue posible leer el patrón registrado. Contacta al administrador.",
        };
      }

      return {
        status: "success",
        data: {
          kind: "pattern",
          nodes,
        },
      };
    }

    return {
      status: "success",
      data: {
        kind: "text",
        value,
      },
    };
  } catch {
    console.error("No fue posible revelar un dato de seguridad del folio.");

    return {
      status: "error",
      message: "No fue posible mostrar este dato. Inténtalo nuevamente.",
    };
  }
}
