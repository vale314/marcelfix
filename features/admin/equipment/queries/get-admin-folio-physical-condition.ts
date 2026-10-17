import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

import { getAdminEquipmentSession } from "@/features/admin/equipment/queries/get-admin-equipment-session";
import type { EmployeeFolioPhysicalCondition } from "@/features/employee/repairs/lib/folio-physical-condition";


type PhysicalConditionDatabaseRow = {
  id: string;
  sucursal_id: string;

  inspection: {
    danos_seleccionados: string[];
    observaciones: string | null;
    creado_en: string;
  } | null;

  photos: Array<{
    id: string;
    reparacion_id: string | null;
    ruta_storage: string;
    orden: number;
  }>;
};

export type AdminFolioPhysicalConditionResult =
  | {
      status: "success";
      data: EmployeeFolioPhysicalCondition;
    }
  | {
      status: "not_found";
    }
  | {
      status: "error";
      message: string;
    };

const photographsBucket = "fotografias";
const photoUrlLifetimeSeconds = 60 * 60;

const selection = `
  id, sucursal_id,
  inspection:estados_fisicos_recepcion!fk_estados_fisicos_recepcion_folio (
    danos_seleccionados, observaciones, creado_en
  ),
  photos:fotografias!fk_fotografias_folio (
    id, reparacion_id, ruta_storage, orden
  )
`;

function isReceptionPhotoPath(path: string, branchId: string, folioId: string) {
  const segments = path.split("/");

  return (
    segments.length === 4 &&
    segments[0] === "recepciones" &&
    segments[1] === branchId &&
    segments[2] === folioId &&
    /^[0-9a-f-]{36}\.(jpg|png|webp)$/i.test(segments[3])
  );
}

export async function getAdminFolioPhysicalCondition(
  folioId: string,
): Promise<AdminFolioPhysicalConditionResult | null> {
  try {
    const session = await getAdminEquipmentSession();

    if (!session) {
      return null;
    }

    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        folioId,
      )
    ) {
      return {
        status: "not_found",
      };
    }

    const supabase = session.supabase;

    const { data: row, error } = await supabase
      .from("folios")
      .select(selection)
      .eq("id", folioId)
      .abortSignal(AbortSignal.timeout(12_000))
      .maybeSingle()
      .overrideTypes<PhysicalConditionDatabaseRow, { merge: false }>();

    if (error) {
      console.error("Error al consultar el estado físico:", error.code);

      return {
        status: "error",
        message:
          "No fue posible consultar el estado físico. Inténtalo nuevamente.",
      };
    }

    if (!row) {
      return {
        status: "not_found",
      };
    }

    const photographs = [...(row.photos ?? [])]
      .filter(
        (photo) =>
          photo.reparacion_id === null && photo.orden >= 1 && photo.orden <= 4,
      )
      .sort((first, second) => first.orden - second.orden)
      .slice(0, 4);

    const paths = photographs
      .filter((photo) =>
        isReceptionPhotoPath(photo.ruta_storage, row.sucursal_id, row.id),
      )
      .map((photo) => photo.ruta_storage);

    const allowedPaths = new Set(paths);
    const photoUrls = new Map<string, string>();

    if (paths.length > 0) {
      try {
        const { data: signedPhotos, error: photoError } = await createAdminClient().storage
          .from(photographsBucket)
          .createSignedUrls(paths, photoUrlLifetimeSeconds);

        if (photoError) {
          console.error("No fue posible generar los enlaces de recepción.");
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
        console.error("No fue posible generar los enlaces de recepción.");
      }
    }

    const photos = photographs.map((photo) => ({
      id: photo.id,
      order: photo.orden,
      url: photoUrls.get(photo.ruta_storage) ?? null,
    }));

    return {
      status: "success",
      data: {
        inspection: row.inspection
          ? {
              damages: [...row.inspection.danos_seleccionados],
              observations: row.inspection.observaciones,
              recordedAt: row.inspection.creado_en,
            }
          : null,

        photos,

        photosWarning: photos.some((photo) => photo.url === null)
          ? "No fue posible cargar todas las fotografías. Actualiza la página para intentarlo nuevamente."
          : null,
      },
    };
  } catch {
    console.error("Error interno al consultar el estado físico.");

    return {
      status: "error",
      message:
        "No fue posible consultar el estado físico. Inténtalo nuevamente.",
    };
  }
}
