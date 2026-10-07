"use server";

import { revalidatePath } from "next/cache";

import { hashAccessCode, isValidAccessCode } from "@/lib/security/access-code";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type CreateBranchState = {
  status: "idle" | "error" | "success";
  message: string | null;
  fieldErrors: {
    name?: string;
    address?: string;
    pin?: string;
  };
};

export async function createBranch(
  previousState: CreateBranchState,
  formData: FormData,
): Promise<CreateBranchState> {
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

  const name = String(formData.get("name") ?? "")
    .trim()
    .replace(/\s+/g, " ");

  const address = String(formData.get("address") ?? "")
    .trim()
    .replace(/\s+/g, " ");

  const pin = String(formData.get("pin") ?? "").trim();

  const fieldErrors: CreateBranchState["fieldErrors"] = {};

  if (!name) {
    fieldErrors.name = "Ingresa el nombre de la sucursal.";
  }

  if (!address) {
    fieldErrors.address = "Ingresa la dirección de la sucursal.";
  }

  if (!isValidAccessCode(pin)) {
    fieldErrors.pin = "El PIN debe contener exactamente 4 dígitos.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      status: "error",
      message: "Revisa la información ingresada.",
      fieldErrors,
    };
  }

  try {
    const pinHash = hashAccessCode(pin, "branch");
    const adminClient = createAdminClient();

    const { error } = await adminClient.from("sucursales").insert({
      nombre: name,
      direccion: address,
      pin_hash: pinHash,
      activo: true,
    });

    if (error?.code === "23505") {
      if (error.message.includes("uq_sucursales_nombre")) {
        return {
          status: "error",
          message: "No fue posible crear la sucursal.",
          fieldErrors: {
            name: "Ya existe una sucursal con este nombre.",
          },
        };
      }
    }

    if (error) {
      console.error("Error al crear sucursal:", error);

      return {
        status: "error",
        message:
          "Ocurrió un problema al crear la sucursal. Inténtalo nuevamente.",
        fieldErrors: {},
      };
    }

    revalidatePath("/admin/sucursales");

    return {
      status: "success",
      message: "Sucursal creada correctamente.",
      fieldErrors: {},
    };
  } catch (error) {
    console.error("Error interno al crear sucursal:", error);

    return {
      status: "error",
      message:
        "Ocurrió un problema al crear la sucursal. Inténtalo nuevamente.",
      fieldErrors: {},
    };
  }
}
