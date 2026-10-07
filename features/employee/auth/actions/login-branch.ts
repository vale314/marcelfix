"use server";

import { redirect } from "next/navigation";

import { createBranchSession } from "@/lib/auth/branch-session";
import {
  isValidAccessCode,
  verifyAccessCode,
} from "@/lib/security/access-code";
import { createAdminClient } from "@/lib/supabase/admin";

export type BranchLoginState = {
  status: "idle" | "error";
  message: string | null;
  fieldErrors: {
    branchId?: string;
    accessCode?: string;
  };
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function delayInvalidAttempt() {
  await new Promise((resolve) => {
    setTimeout(resolve, 750);
  });
}

export async function loginBranch(
  previousState: BranchLoginState,
  formData: FormData,
): Promise<BranchLoginState> {
  void previousState;

  const branchId = String(formData.get("branchId") ?? "").trim();

  const accessCode = String(formData.get("accessCode") ?? "").trim();

  const fieldErrors: BranchLoginState["fieldErrors"] = {};

  if (!uuidPattern.test(branchId)) {
    fieldErrors.branchId = "Selecciona una sucursal.";
  }

  if (!isValidAccessCode(accessCode)) {
    fieldErrors.accessCode = "Ingresa un código de acceso de 4 dígitos.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      status: "error",
      message: "Revisa la información ingresada.",
      fieldErrors,
    };
  }

  try {
    const supabase = createAdminClient();

    const { data: branch, error } = await supabase
      .from("sucursales")
      .select("id, pin_hash")
      .eq("id", branchId)
      .eq("activo", true)
      .maybeSingle();

    if (error) {
      console.error("Error al validar el acceso a la sucursal:", error);

      return {
        status: "error",
        message: "No fue posible iniciar sesión. Inténtalo nuevamente.",
        fieldErrors: {},
      };
    }

    if (!branch || !verifyAccessCode(accessCode, branch.pin_hash, "branch")) {
      await delayInvalidAttempt();

      return {
        status: "error",
        message: "La sucursal o el código de acceso no son correctos.",
        fieldErrors: {},
      };
    }

    await createBranchSession(branch.id);
  } catch (error) {
    console.error("Error interno al iniciar sesión en la sucursal:", error);

    return {
      status: "error",
      message: "No fue posible iniciar sesión. Inténtalo nuevamente.",
      fieldErrors: {},
    };
  }

  redirect("/empleado");
}
