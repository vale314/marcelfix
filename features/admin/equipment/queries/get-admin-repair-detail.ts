import { loadSales } from "@/features/quotations/server/commercial-prices";
import "server-only";
import { describe, type Params } from "@/features/admin/ganancias/model";

import { createAdminClient } from "@/lib/supabase/admin";
import { getEquipmentName } from "@/features/admin/equipment/lib/equipment-list";

import { getAdminEquipmentSession } from "@/features/admin/equipment/queries/get-admin-equipment-session";
import { getFolioQuotationMode } from "@/features/employee/repairs/lib/folio-quotation-presentation";
import {
  getCommercialRepairPrice,
  type EmployeeFolioRepair,
  type FolioEstimateRow,
  type FolioQuotationRow,
  type RepairState,
} from "@/features/employee/repairs/lib/folio-summary";
import type {
  EmployeeRepairDetail,
  RepairDetailExtraQuotation,
} from "@/features/employee/repairs/lib/repair-detail";


type QuotationDatabaseRow = FolioQuotationRow & {
  monto_refacciones_adicionales: number | null;
  monto_honorarios_adicionales: number | null;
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
  sucursal_id: string;
  branch: { nombre: string } | null;
  id: string;
  folio: string;
  cliente_nombre: string;
  cliente_telefono: string;
  marca: string;
  modelo: string;
  color: string | null;
  imei: string | null;
  repairs: RepairDatabaseRow[];
};

export type AdminRepairDetailResult =
  | { status: "success"; data: EmployeeRepairDetail }
  | { status: "not_found" }
  | { status: "error"; message: string };

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const photoUrlLifetimeSeconds = 60 * 60;

const selection = `
  id, sucursal_id, branch:sucursales!fk_folios_sucursal(nombre), folio, cliente_nombre, cliente_telefono, marca, modelo, color, imei,
  repairs:reparaciones!fk_reparaciones_folio (
    id, folio_id, subfolio, origen, descripcion_problema, diagnostico,
    estado, creado_en, actualizado_en,
    repairType:tipos_reparacion!fk_reparaciones_tipo (
      nombre,
      category:categorias_reparacion!fk_tipos_reparacion_categoria (nombre)
    ),
    quotation:cotizaciones!fk_cotizaciones_reparacion (
      id, monto_refacciones, monto_honorarios, estado_cotizacion,
      creado_en, respondido_en,
      monto_refacciones_adicionales, monto_honorarios_adicionales, monto_recotizacion, motivo_recotizacion, estado_recotizacion,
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

export async function getAdminRepairDetail(
  folioId: string,
  repairId: string,
): Promise<AdminRepairDetailResult | null> {
  try {
    const session = await getAdminEquipmentSession();

    if (!session) {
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

    const supabase = session.supabase;

    const { data: folio, error } = await supabase
      .from("folios")
      .select(selection)
      .eq("id", folioId)
      .abortSignal(AbortSignal.timeout(12_000))
      .maybeSingle()
      .overrideTypes<FolioDatabaseRow, { merge: false }>();

    if (error) {
      console.error("Error al consultar el detalle de reparación:", error.code);

      return {
        status: "error",
        message:
          "No fue posible consultar la reparación. Inténtalo nuevamente.",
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

    const { data: condition, error: conditionError } = await supabase.rpc(
      "detalle_ganancia_v1",
      { p_reparacion: selectedRepair.id },
    );
    if (conditionError) throw conditionError;
    const frozen = condition as
      | (Params & {
          alcance_aplicado: string;
          congelado_en: string;
          version_calculo: number;
        })
      | null;
    const policy = frozen
      ? [
          frozen.alcance_aplicado === "subcategoria"
            ? "subcategoría"
            : frozen.alcance_aplicado,
          describe(frozen),
          "V" + frozen.version_calculo,
          new Date(frozen.congelado_en).toLocaleDateString("es-MX", {
            timeZone: "America/Mexico_City",
          }),
        ].join(" · ")
      : "Anterior al motor de ganancias";
    const quotationData = quotation
      ? {
          id: quotation.id,
          priceCents: toCents(sale!.inicial),
          internal: {
            policy,
            partsCents: toCents(quotation.monto_refacciones),
            laborCents: toCents(quotation.monto_honorarios),
            extraCents: toCents(quotation.monto_recotizacion ?? 0),
            extraPartsCents:
              quotation.monto_refacciones_adicionales == null
                ? null
                : toCents(quotation.monto_refacciones_adicionales),
            extraLaborCents:
              quotation.monto_honorarios_adicionales == null
                ? null
                : toCents(quotation.monto_honorarios_adicionales),
          },
          state: quotation.estado_cotizacion,
          quotedBy: quotation.quotedBy?.nombre_completo ?? null,
          quotedAt: quotation.creado_en,
          respondedAt: quotation.respondido_en,
          extra: mapExtraQuotation(quotation, sale!.adicional),
        }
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

    const paths = [...new Set(photographs.filter(photo =>
      ["jpg", "png", "webp"].some(extension => photo.ruta_storage === `reparaciones/${folio.sucursal_id}/${folio.id}/${selectedRepair.id}/${photo.id}.${extension}`)
    ).map(photo => photo.ruta_storage))];
    const allowedPaths = new Set(paths);
    const photoUrls = new Map<string, string>();

    if (paths.length > 0) {
      try {
        const { data: signedPhotos, error: photoError } = await createAdminClient().storage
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

    const equipmentName = getEquipmentName(folio.marca, folio.modelo);

    return {
      status: "success",
      data: {
        folioId: folio.id,
        folio: folio.folio,
        branchName: folio.branch?.nombre ?? "Sucursal no disponible",
        customerName: folio.cliente_nombre,
        customerPhone: folio.cliente_telefono,
        equipmentName,
        color: folio.color,
        imeiLastFour: folio.imei?.trim().slice(-4) || null,
        quotationMode: getFolioQuotationMode(repairs),
        repair: {
          id: selectedRepair.id,
          subfolio: selectedRepair.subfolio,
          categoryName:
            selectedRepair.repairType?.category?.nombre ?? "Sin categoría",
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
