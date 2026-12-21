"use server";

import { getEmployeeSessionBranch } from "@/features/employee/auth/queries/get-employee-session-branch";
import type { CommercialItem } from "@/features/quotations/lib/reception-quotation";
import {
  getLiveQuotationTokenDigest,
  verifyLiveQuotationRequestToken,
  verifyLiveQuotationResponseToken,
} from "@/lib/security/live-quotation-token";
import { createAdminClient } from "@/lib/supabase/admin";

export type VerifiedLiveQuotationResponse = {
  source: "technician";
  requestId: string;
  technicianId: string;
  technicianName: string;
  quotedAt: string;
  items: CommercialItem[];
  verificationToken: string;
};

export type VerifyLiveQuotationResponseResult =
  | {
      status: "success";
      quotation: VerifiedLiveQuotationResponse;
    }
  | {
      status: "error";
      message: string;
    };

type VerifyLiveQuotationResponseInput = {
  requestToken: string;
  responseToken: string;
};

export async function verifyLiveQuotationResponse(
  input: VerifyLiveQuotationResponseInput,
): Promise<VerifyLiveQuotationResponseResult> {
  if (
    !input ||
    typeof input.requestToken !== "string" ||
    typeof input.responseToken !== "string"
  ) {
    return {
      status: "error",
      message: "La respuesta recibida no es válida.",
    };
  }

  try {
    const branch = await getEmployeeSessionBranch();

    if (!branch) {
      return {
        status: "error",
        message:
          "La sesión de la sucursal ya no es válida. Vuelve a iniciar sesión.",
      };
    }

    const request = verifyLiveQuotationRequestToken(input.requestToken);

    if (!request || request.branchId !== branch.id) {
      return {
        status: "error",
        message: "La solicitud de cotización ya no es válida o expiró.",
      };
    }

    const response = verifyLiveQuotationResponseToken(input.responseToken);

    if (!response) {
      return {
        status: "error",
        message: "La respuesta del técnico no es válida o expiró.",
      };
    }

    if (
      response.requestId !== request.requestId ||
      response.branchId !== request.branchId ||
      response.requestTokenDigest !==
        getLiveQuotationTokenDigest(input.requestToken)
    ) {
      return {
        status: "error",
        message: "La respuesta recibida no corresponde con esta solicitud.",
      };
    }

    const requestedRepairTypeIds = new Set(
      request.repairs.map((repair) => repair.repairTypeId),
    );

    const quotedRepairTypeIds = new Set(
      response.items.map((item) => item.repairTypeId),
    );

    if (
      requestedRepairTypeIds.size !== quotedRepairTypeIds.size ||
      [...requestedRepairTypeIds].some(
        (repairTypeId) => !quotedRepairTypeIds.has(repairTypeId),
      )
    ) {
      return {
        status: "error",
        message:
          "El técnico no cotizó exactamente todas las reparaciones solicitadas.",
      };
    }

    const supabase = createAdminClient();

    const { data: technician, error: technicianError } = await supabase
      .from("tecnicos")
      .select("id, nombre_completo, activo")
      .eq("id", response.technicianId)
      .eq("activo", true)
      .maybeSingle();

    if (technicianError) {
      console.error("Error al validar técnico de cotización:", technicianError);

      return {
        status: "error",
        message: "No fue posible validar al técnico que realizó la cotización.",
      };
    }

    if (!technician) {
      return {
        status: "error",
        message: "El técnico que realizó la cotización ya no está disponible.",
      };
    }

    return {
      status: "success",
      quotation: {
        source: "technician" as const,
        requestId: response.requestId,
        technicianId: technician.id,
        technicianName: technician.nombre_completo,
        quotedAt: response.quotedAt,
        items: response.items.map(({ repairTypeId }) => ({
          repairTypeId,
          price: response.prices[repairTypeId].price!,
        })),
        verificationToken: input.responseToken,
      },
    };
  } catch (error) {
    console.error("Error al verificar respuesta de cotización:", error);

    return {
      status: "error",
      message: "No fue posible verificar la cotización recibida.",
    };
  }
}
