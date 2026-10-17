import "server-only";

import { isAdminEquipmentId } from "@/features/admin/equipment/lib/equipment-list";
import { createClient } from "@/lib/supabase/server";

export async function getAdminEquipmentSession() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims || claims.app_metadata?.role !== "admin" || claims.aal !== "aal2" || !isAdminEquipmentId(claims.sub)) return null;
  return { supabase, adminId: claims.sub };
}
