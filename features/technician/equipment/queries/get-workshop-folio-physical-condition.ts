import "server-only";

import type { EmployeeFolioPhysicalCondition } from "@/features/employee/repairs/lib/folio-physical-condition";
import { getWorkshopSession } from "@/features/technician/auth/queries/get-workshop-session";
import { isWorkshopFolioId, workshopFolioQuery, workshopUpcomingFolioQuery } from "@/features/technician/equipment/lib/workshop-folio-access";
import { createAdminClient } from "@/lib/supabase/admin";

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

export type WorkshopFolioPhysicalConditionResult =
  | { status: "success"; data: EmployeeFolioPhysicalCondition }
  | { status: "not_found" }
  | { status: "error"; message: string };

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
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i.test(segments[3])
  );
}

function failure(): WorkshopFolioPhysicalConditionResult {
  return {
    status: "error",
    message: "No fue posible consultar el estado físico del equipo. Inténtalo nuevamente.",
  };
}

export async function getWorkshopFolioPhysicalCondition(
  folioId: string,
  context: "workshop" | "upcoming" = "workshop",
): Promise<WorkshopFolioPhysicalConditionResult | null> {
  try {
    if (!(await getWorkshopSession())) return null;
    if (!isWorkshopFolioId(folioId) || (context !== "workshop" && context !== "upcoming")) return { status: "not_found" };
    folioId = folioId.toLowerCase();
    const supabase = createAdminClient();
    const query = context === "upcoming"
      ? workshopUpcomingFolioQuery(supabase, folioId, selection)
      : workshopFolioQuery(supabase, folioId, selection);
    const { data: row, error } = await query
      .abortSignal(AbortSignal.timeout(12_000))
      .maybeSingle()
      .overrideTypes<PhysicalConditionDatabaseRow | null, { merge: false }>();

    if (error) return failure();
    if (!row) return { status: "not_found" };

    const photographs = [...(row.photos ?? [])]
      .filter((photo) => photo.reparacion_id === null && Number.isInteger(photo.orden) && photo.orden >= 1 && photo.orden <= 4)
      .sort((first, second) => first.orden - second.orden)
      .slice(0, 4);
    const paths = [...new Set(photographs
      .filter((photo) => isReceptionPhotoPath(photo.ruta_storage, row.sucursal_id, row.id))
      .map((photo) => photo.ruta_storage))];
    const allowedPaths = new Set(paths);
    const photoUrls = new Map<string, string>();

    if (paths.length > 0) {
      try {
        const { data: signedPhotos, error: photoError } = await supabase.storage
          .from("fotografias")
          .createSignedUrls(paths, 60 * 60);
        if (!photoError) {
          for (const photo of signedPhotos ?? []) {
            if (!photo.error && typeof photo.path === "string" && allowedPaths.has(photo.path) && photo.signedUrl) {
              photoUrls.set(photo.path, photo.signedUrl);
            }
          }
        }
      } catch {
        // La inspección sigue disponible aunque fallen sus fotografías.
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
    return failure();
  }
}
