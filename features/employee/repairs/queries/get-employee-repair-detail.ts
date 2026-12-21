import { loadSales } from "@/features/quotations/server/commercial-prices";
import "server-only";
import { encryptSensitiveValue } from "@/lib/security/sensitive-data";

import { getEmployeeSessionBranch } from "@/features/employee/auth/queries/get-employee-session-branch";
import { getFolioQuotationMode } from "@/features/employee/repairs/lib/folio-quotation-presentation";
import {
  getCommercialRepairPrice,
  type EmployeeFolioRepair,
  type FolioPaymentRow,
  isRejectedRepair,
  getFolioPaymentSummary,
  type FolioEstimateRow,
  type FolioQuotationRow,
  type RepairState,
} from "@/features/employee/repairs/lib/folio-summary";
import type {
  EmployeeRepairDetail,
  RepairDetailExtraQuotation,
} from "@/features/employee/repairs/lib/repair-detail";
import { createAdminClient } from "@/lib/supabase/admin";

type QuotationDatabaseRow = Pick<
  FolioQuotationRow,
  "estado_cotizacion" | "estado_recotizacion"
> & {
  id: string;
  creado_en: string;
  respondido_en: string | null;
  motivo_recotizacion: string | null;
  recotizado_en: string | null;
  recotizacion_respondida_en: string | null;
  quotedBy: { nombre_completo: string } | null;
  extraQuotedBy: { nombre_completo: string } | null;
};

type RepairDatabaseRow = {
  id: string;
  folio_id: string;
  subfolio: string;
  origen: "recepcion" | "tecnico";
  descripcion_problema: string;
  diagnostico: string | null;
  estado: RepairState;
  creado_en: string;
  actualizado_en: string;
  repairType: {
    nombre: string;
    category: { nombre: string } | null;
  } | null;
  quotation: QuotationDatabaseRow | null;
  estimate:
    | (FolioEstimateRow & {
        nivel_confianza: string;
        creado_en: string;
      })
    | null;
  photos: Array<{
    id: string;
    folio_id: string | null;
    reparacion_id: string | null;
    ruta_storage: string;
    orden: number;
  }>;
};

type FolioDatabaseRow = {
  id: string;
  folio: string;
  cliente_nombre: string;
  cliente_telefono: string;
  marca: string;
  modelo: string;
  color: string | null;
  imei: string | null;
  payments: FolioPaymentRow[];
  repairs: RepairDatabaseRow[];
};

export type EmployeeRepairDetailResult =
  | { status: "success"; data: EmployeeRepairDetail }
  | { status: "not_found" }
  | { status: "error"; message: string };

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const photoUrlLifetimeSeconds = 60 * 60;

const selection = `
  id, folio, cliente_nombre, cliente_telefono, marca, modelo, color, imei,
  payments:pagos!fk_pagos_folio (tipo_pago, monto),
  repairs:reparaciones!fk_reparaciones_folio (
    id, folio_id, subfolio, origen, descripcion_problema, diagnostico,
    estado, creado_en, actualizado_en,
    repairType:tipos_reparacion!fk_reparaciones_tipo (
      nombre,
      category:categorias_reparacion!fk_tipos_reparacion_categoria (nombre)
    ),
    quotation:cotizaciones!fk_cotizaciones_reparacion (
      id, estado_cotizacion,
      creado_en, respondido_en,
      motivo_recotizacion, estado_recotizacion,
      recotizado_en, recotizacion_respondida_en,
      quotedBy:tecnicos!fk_cotizaciones_tecnico (nombre_completo),
      extraQuotedBy:tecnicos!fk_cotizaciones_tecnico_recotizacion (
        nombre_completo
      )
    ),
    estimate:estimaciones_ia!fk_estimaciones_ia_reparacion (
      monto_minimo, monto_maximo, nivel_confianza, creado_en
    ),
    photos:fotografias!fk_fotografias_reparacion (
      id, folio_id, reparacion_id, ruta_storage, orden
    )
  )
`;

function toCents(value: number | string) {
  const amount = Number(value);
  const cents = Math.round(amount * 100);

  if (
    (typeof value === "string" && value.trim() === "") ||
    !Number.isFinite(amount) ||
    amount < 0 ||
    !Number.isSafeInteger(cents)
  ) {
    throw new Error("Importe inválido en el detalle de reparación.");
  }

  return cents;
}

function mapExtraQuotation(
  quotation: QuotationDatabaseRow,
  additional: number | null,
): RepairDetailExtraQuotation | null {
  if (additional === null) {
    return null;
  }

  if (
    quotation.motivo_recotizacion === null ||
    quotation.estado_recotizacion === null ||
    quotation.recotizado_en === null
  ) {
    throw new Error("La recotización está incompleta.");
  }

  return {
    amountCents: toCents(additional),
    reason: quotation.motivo_recotizacion,
    state: quotation.estado_recotizacion,
    quotedBy: quotation.extraQuotedBy?.nombre_completo ?? null,
    quotedAt: quotation.recotizado_en,
    respondedAt: quotation.recotizacion_respondida_en,
  };
}

export async function getEmployeeRepairDetail(
  folioId: string,
  repairId: string,
): Promise<EmployeeRepairDetailResult | null> {
  try {
    const branch = await getEmployeeSessionBranch();

    if (!branch) {
      return null;
    }

    if (
      typeof folioId !== "string" ||
      typeof repairId !== "string" ||
      !uuidPattern.test(folioId) ||
      !uuidPattern.test(repairId)
    ) {
      return { status: "not_found" };
    }

    const supabase = createAdminClient();

    const { data: folio, error } = await supabase
      .from("folios")
      .select(selection)
      .eq("id", folioId)
      .eq("sucursal_id", branch.id)
      .abortSignal(AbortSignal.timeout(12_000))
      .maybeSingle()
      .overrideTypes<FolioDatabaseRow, { merge: false }>();

    if (error) {
      console.error("Error al consultar el detalle de reparación:", error.code);

      return {
        status: "error",
        message: "No fue posible consultar la reparación. Inténtalo nuevamente.",
      };
    }

    if (!folio) {
      return { status: "not_found" };
    }

    const repairRows = (folio.repairs ?? []).filter(
      (repair) => repair.folio_id === folio.id,
    );

    const sales = await loadSales(repairRows.map((item) => item.id));
    const selectedRepair = repairRows.find((repair) => repair.id === repairId);

    if (!selectedRepair) {
      return { status: "not_found" };
    }

    const repairs: EmployeeFolioRepair[] = repairRows.map((repair) => ({
      id: repair.id,
      subfolio: repair.subfolio,
      categoryName: repair.repairType?.category?.nombre ?? "Sin categoría",
      repairTypeName: repair.repairType?.nombre ?? "Reparación",
      problemDescription: repair.descripcion_problema,
      state: repair.estado,
      updatedAt: repair.actualizado_en,
      price: getCommercialRepairPrice(
        repair.quotation,
        repair.estimate,
        sales.get(repair.id),
      ),
    }));

    const quotation = selectedRepair.quotation;
    const estimate = selectedRepair.estimate;
    const sale = sales.get(selectedRepair.id);
    const price = getCommercialRepairPrice(quotation, estimate, sale);

    const quotationData = quotation
      ? {
          id: quotation.id,
          priceCents: toCents(sale!.inicial),
          state: quotation.estado_cotizacion,
          quotedBy: quotation.quotedBy?.nombre_completo ?? null,
          quotedAt: quotation.creado_en,
          respondedAt: quotation.respondido_en,
          extra: mapExtraQuotation(quotation, sale!.adicional),
        }
      : null;

    // La sucursal confirma la misma versión que vio. Solo se incluyen valores de venta.
    const pending = selectedRepair.estado === "esperando_cliente" && quotationData;
    const revisionToken = pending
      ? encryptSensitiveValue(
          JSON.stringify({
            purpose: "repair-decision-v1",
            branch: branch.id,
            folioId,
            repairId,
            quotationId: pending.id,
            priceCents: pending.priceCents,
            quotedAt: pending.quotedAt,
            extraCents: pending.extra?.amountCents ?? null,
            extraReason: pending.extra?.reason ?? null,
            extraQuotedAt: pending.extra?.quotedAt ?? null,
          }),
        )
      : null;
    const others = repairs.filter((r) => r.id !== repairId && !isRejectedRepair(r.state));
    const otherPricesKnown = others.every(
      (r) =>
        r.price.quotationState === "autorizada" &&
        r.price.extraState !== "pendiente" &&
        r.price.extraState !== "rechazada" &&
        r.price.maximumCents !== null,
    );
    const otherTotals = getFolioPaymentSummary(others, folio.payments ?? []);
    const balanceIfAcceptedCents =
      pending && otherPricesKnown
        ? pending.priceCents +
          (pending.extra?.amountCents ?? 0) +
          otherTotals.maximumCents -
          otherTotals.paidCents
        : null;

    const estimateData = estimate
      ? {
          minimumCents: toCents(estimate.monto_minimo),
          maximumCents: toCents(estimate.monto_maximo),
          confidence: estimate.nivel_confianza,
          createdAt: estimate.creado_en,
        }
      : null;

    const photographs = [...(selectedRepair.photos ?? [])]
      .filter(
        (photo) =>
          photo.folio_id === null &&
          photo.reparacion_id === selectedRepair.id &&
          photo.orden >= 1 &&
          photo.orden <= 4,
      )
      .sort((first, second) => first.orden - second.orden)
      .slice(0, 4);

    const paths = [...new Set(photographs.map((photo) => photo.ruta_storage))];
    const allowedPaths = new Set(paths);
    const photoUrls = new Map<string, string>();

    if (paths.length > 0) {
      try {
        const { data: signedPhotos, error: photoError } = await supabase.storage
          .from("fotografias")
          .createSignedUrls(paths, photoUrlLifetimeSeconds);

        if (photoError) {
          console.error("No fue posible generar los enlaces de la reparación.");
        } else {
          for (const photo of signedPhotos ?? []) {
            if (
              !photo.error &&
              typeof photo.path === "string" &&
              allowedPaths.has(photo.path) &&
              photo.signedUrl
            ) {
              photoUrls.set(photo.path, photo.signedUrl);
            }
          }
        }
      } catch {
        console.error("No fue posible generar los enlaces de la reparación.");
      }
    }

    const photos = photographs.map((photo) => ({
      id: photo.id,
      order: photo.orden,
      url: photoUrls.get(photo.ruta_storage) ?? null,
    }));

    const equipmentName = folio.modelo
      .toLowerCase()
      .startsWith(`${folio.marca.toLowerCase()} `)
      ? folio.modelo
      : `${folio.marca} ${folio.modelo}`;

    return {
      status: "success",
      data: {
        revisionToken,
        balanceIfAcceptedCents,
        folioId: folio.id,
        folio: folio.folio,
        branchName: branch.name,
        customerName: folio.cliente_nombre,
        customerPhone: folio.cliente_telefono,
        equipmentName,
        color: folio.color,
        imeiLastFour: folio.imei?.trim().slice(-4) || null,
        quotationMode: getFolioQuotationMode(repairs),
        repair: {
          id: selectedRepair.id,
          subfolio: selectedRepair.subfolio,
          categoryName: selectedRepair.repairType?.category?.nombre ?? "Sin categoría",
          repairTypeName: selectedRepair.repairType?.nombre ?? "Reparación",
          problemDescription: selectedRepair.descripcion_problema,
          state: selectedRepair.estado,
          updatedAt: selectedRepair.actualizado_en,
          price,
          origin: selectedRepair.origen,
          diagnosis: selectedRepair.diagnostico,
          createdAt: selectedRepair.creado_en,
        },
        quotation: quotationData,
        estimate: estimateData,
        photos,
        photosWarning: photos.some((photo) => photo.url === null)
          ? "No fue posible cargar todas las fotografías. Actualiza la página para intentarlo nuevamente."
          : null,
      },
    };
  } catch {
    console.error("Error interno al consultar el detalle de reparación.");

    return {
      status: "error",
      message: "No fue posible consultar la reparación. Inténtalo nuevamente.",
    };
  }
}
