import "server-only";

import { createClient } from "@/lib/supabase/server";

export type WorkshopSession = {
  authUserId: string;
};

export async function getWorkshopSession(): Promise<WorkshopSession | null> {
  const supabase = await createClient();

  const { data, error } = await supabase.auth.getClaims();

  const claims = data?.claims;

  if (
    error ||
    !claims ||
    claims.app_metadata?.role !== "taller" ||
    typeof claims.sub !== "string" ||
    claims.sub.length === 0
  ) {
    return null;
  }

  return {
    authUserId: claims.sub,
  };
}
