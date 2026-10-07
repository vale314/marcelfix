"use server";

import {
  recoverAccessCode,
  type AccessCodeScope,
} from "@/lib/security/access-code";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type RevealAccessCodeResult =
  | {
      status: "success";
      code: string;
    }
  | {
      status: "error";
      message: string;
    };

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const validScopes = new Set<AccessCodeScope>([
  "branch",
  "employee",
  "technician",
]);

export async function revealAccessCode(
  scope: AccessCodeScope,
  entityId: string,
): Promise<RevealAccessCodeResult> {
  const sessionClient = await createClient();

  const { data: claimsData, error: claimsError } =
    await sessionClient.auth.getClaims();

  const claims = claimsData?.claims;

  if (
    claimsError ||
    !claims ||
    claims.app_metadata?.role !== "admin" ||
    claims.aal !== "aal2"
  ) {
    return {
      status: "error",
      message:
        "Tu sesión administrativa no es válida. Vuelve a iniciar sesión.",
    };
  }

  if (!validScopes.has(scope) || !uuidPattern.test(entityId)) {
    return {
      status: "error",
      message: "El registro indicado no es válido.",
    };
  }

  try {
    const adminClient = createAdminClient();
    let storedHash: string | null = null;

    if (scope === "branch") {
      const { data, error } = await adminClient
        .from("sucursales")
        .select("pin_hash")
        .eq("id", entityId)
        .maybeSingle();

      if (error) {
        throw error;
      }

      if (!data) {
        return {
          status: "error",
          message: "No se encontró la sucursal.",
        };
      }

      storedHash = data.pin_hash;
    }

    if (scope === "employee") {
      const { data, error } = await adminClient
        .from("empleados")
        .select("nip_hash")
        .eq("id", entityId)
        .maybeSingle();

      if (error) {
        throw error;
      }

      if (!data) {
        return {
          status: "error",
          message: "No se encontró el empleado.",
        };
      }

      storedHash = data.nip_hash;
    }

    if (scope === "technician") {
      const { data, error } = await adminClient
        .from("tecnicos")
        .select("nip_hash")
        .eq("id", entityId)
        .maybeSingle();

      if (error) {
        throw error;
      }

      if (!data) {
        return {
          status: "error",
          message: "No se encontró el técnico.",
        };
      }

      storedHash = data.nip_hash;
    }

    if (!storedHash) {
      return {
        status: "error",
        message: "El código de acceso no está disponible.",
      };
    }

    const code = recoverAccessCode(storedHash, scope);

    if (!code) {
      return {
        status: "error",
        message: "No fue posible recuperar el código de acceso.",
      };
    }

    return {
      status: "success",
      code,
    };
  } catch (error) {
    console.error("Error al revelar código de acceso:", {
      scope,
      entityId,
      error,
    });

    return {
      status: "error",
      message: "No fue posible revelar el código. Inténtalo nuevamente.",
    };
  }
}
