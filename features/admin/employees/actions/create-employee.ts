"use server";

import { revalidatePath } from "next/cache";

import { hashAccessCode, isValidAccessCode } from "@/lib/security/access-code";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type CreateEmployeeState = {
  status: "idle" | "error" | "success";
  message: string | null;
  fieldErrors: {
    name?: string;
    nip?: string;
  };
};

export async function createEmployee(
  previousState: CreateEmployeeState,
  formData: FormData,
): Promise<CreateEmployeeState> {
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

  const nip = String(formData.get("nip") ?? "").trim();

  const fieldErrors: CreateEmployeeState["fieldErrors"] = {};

  if (!name) {
    fieldErrors.name = "Ingresa el nombre completo del empleado.";
  }

  if (!isValidAccessCode(nip)) {
    fieldErrors.nip = "El NIP debe contener exactamente 4 dígitos.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      status: "error",
      message: "Revisa la información ingresada.",
      fieldErrors,
    };
  }

  try {
    const nipHash = hashAccessCode(nip, "employee");
    const adminClient = createAdminClient();

    const { error } = await adminClient.from("empleados").insert({
      nombre_completo: name,
      nip_hash: nipHash,
      activo: true,
    });

    if (error?.code === "23505") {
      return {
        status: "error",
        message: "No fue posible crear el empleado.",
        fieldErrors: {
          nip: "Este NIP ya está siendo utilizado por otro empleado.",
        },
      };
    }

    if (error) {
      console.error("Error al crear empleado:", error);

      return {
        status: "error",
        message:
          "Ocurrió un problema al crear el empleado. Inténtalo nuevamente.",
        fieldErrors: {},
      };
    }

    revalidatePath("/admin/empleados");

    return {
      status: "success",
      message: "Empleado creado correctamente.",
      fieldErrors: {},
    };
  } catch (error) {
    console.error("Error interno al crear empleado:", error);

    return {
      status: "error",
      message:
        "Ocurrió un problema al crear el empleado. Inténtalo nuevamente.",
      fieldErrors: {},
    };
  }
}
