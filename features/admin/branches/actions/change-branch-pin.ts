"use server";

import { revalidatePath } from "next/cache";

import { hashAccessCode, isValidAccessCode } from "@/lib/security/access-code";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type ChangeBranchPinState = {
  status: "idle" | "error" | "success";
  message: string | null;
  fieldErrors: {
    newPin?: string;
    confirmPin?: string;
  };
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function changeBranchPin(
  previousState: ChangeBranchPinState,
  formData: FormData,
): Promise<ChangeBranchPinState> {
  void previousState;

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
      fieldErrors: {},
    };
  }

  const branchId = String(formData.get("branchId") ?? "").trim();
  const newPin = String(formData.get("newPin") ?? "").trim();
  const confirmPin = String(formData.get("confirmPin") ?? "").trim();

  const fieldErrors: ChangeBranchPinState["fieldErrors"] = {};

  if (!uuidPattern.test(branchId)) {
    return {
      status: "error",
      message: "La sucursal indicada no es válida.",
      fieldErrors: {},
    };
  }

  if (!isValidAccessCode(newPin)) {
    fieldErrors.newPin = "El PIN debe contener exactamente 4 dígitos.";
  }

  if (!isValidAccessCode(confirmPin)) {
    fieldErrors.confirmPin = "Confirma el PIN utilizando los 4 dígitos.";
  } else if (newPin !== confirmPin) {
    fieldErrors.confirmPin = "Los PIN ingresados no coinciden.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      status: "error",
      message: "Revisa la información ingresada.",
      fieldErrors,
    };
  }

  try {
    const pinHash = hashAccessCode(newPin, "branch");
    const adminClient = createAdminClient();

    const { data: updatedBranch, error } = await adminClient
      .from("sucursales")
      .update({
        pin_hash: pinHash,
      })
      .eq("id", branchId)
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("Error al cambiar el PIN de la sucursal:", error);

      return {
        status: "error",
        message:
          "Ocurrió un problema al actualizar el PIN. Inténtalo nuevamente.",
        fieldErrors: {},
      };
    }

    if (!updatedBranch) {
      return {
        status: "error",
        message: "No se encontró la sucursal.",
        fieldErrors: {},
      };
    }

    revalidatePath("/admin/sucursales");
    revalidatePath(`/admin/sucursales/${branchId}`);

    return {
      status: "success",
      message: "PIN actualizado correctamente.",
      fieldErrors: {},
    };
  } catch (error) {
    console.error("Error interno al cambiar el PIN:", error);

    return {
      status: "error",
      message:
        "Ocurrió un problema al actualizar el PIN. Inténtalo nuevamente.",
      fieldErrors: {},
    };
  }
}
