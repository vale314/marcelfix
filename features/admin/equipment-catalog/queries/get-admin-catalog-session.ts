import "server-only";

import { isCatalogId } from "@/features/equipment-catalog/lib/equipment-catalog";
import { createClient } from "@/lib/supabase/server";

export async function getAdminCatalogSession() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims || claims.app_metadata?.role !== "admin" ||
    claims.aal !== "aal2" || !isCatalogId(claims.sub)) return null;
  return { supabase, adminId: claims.sub };
}
