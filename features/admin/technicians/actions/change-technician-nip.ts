"use server";

import { revalidatePath } from "next/cache";

import { hashAccessCode, isValidAccessCode } from "@/lib/security/access-code";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type ChangeTechnicianNipState = {
  status: "idle" | "error" | "success";
  message: string | null;
  fieldErrors: {
    newNip?: string;
    confirmNip?: string;
  };
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function changeTechnicianNip(
  previousState: ChangeTechnicianNipState,
  formData: FormData,
): Promise<ChangeTechnicianNipState> {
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

  const technicianId = String(formData.get("technicianId") ?? "").trim();
  const newNip = String(formData.get("newNip") ?? "").trim();
  const confirmNip = String(formData.get("confirmNip") ?? "").trim();

  const fieldErrors: ChangeTechnicianNipState["fieldErrors"] = {};

  if (!uuidPattern.test(technicianId)) {
    return {
      status: "error",
      message: "El técnico indicado no es válido.",
      fieldErrors: {},
    };
  }

  if (!isValidAccessCode(newNip)) {
    fieldErrors.newNip = "El NIP debe contener exactamente 4 dígitos.";
  }

  if (!isValidAccessCode(confirmNip)) {
    fieldErrors.confirmNip = "Confirma el NIP utilizando los 4 dígitos.";
  } else if (newNip !== confirmNip) {
    fieldErrors.confirmNip = "Los NIP ingresados no coinciden.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      status: "error",
      message: "Revisa la información ingresada.",
      fieldErrors,
    };
  }

  try {
    const nipHash = hashAccessCode(newNip, "technician");
    const adminClient = createAdminClient();

    const { data: updatedTechnician, error } = await adminClient
      .from("tecnicos")
      .update({
        nip_hash: nipHash,
      })
      .eq("id", technicianId)
      .select("id")
      .maybeSingle();

    if (error?.code === "23505") {
      return {
        status: "error",
        message: "No fue posible actualizar el NIP.",
        fieldErrors: {
          newNip: "Este NIP ya está siendo utilizado por otro técnico.",
        },
      };
    }

    if (error) {
      console.error("Error al cambiar el NIP del técnico:", error);

      return {
        status: "error",
        message:
          "Ocurrió un problema al actualizar el NIP. Inténtalo nuevamente.",
        fieldErrors: {},
      };
    }

    if (!updatedTechnician) {
      return {
        status: "error",
        message: "No se encontró el técnico.",
        fieldErrors: {},
      };
    }

    revalidatePath("/admin/tecnicos");
    revalidatePath(`/admin/tecnicos/${technicianId}`);

    return {
      status: "success",
      message: "NIP actualizado correctamente.",
      fieldErrors: {},
    };
  } catch (error) {
    console.error("Error interno al cambiar el NIP:", error);

    return {
      status: "error",
      message:
        "Ocurrió un problema al actualizar el NIP. Inténtalo nuevamente.",
      fieldErrors: {},
    };
  }
}
