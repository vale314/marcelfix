import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

type AdminProtectedLayoutProps = {
  children: ReactNode;
};

export default async function AdminProtectedLayout({
  children,
}: AdminProtectedLayoutProps) {
  const supabase = await createClient();

  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (error || !claims || claims.app_metadata?.role !== "admin") {
    redirect("/admin/login");
  }

  if (claims.aal !== "aal2") {
    redirect("/admin/mfa");
  }

  return children;
}
