"use server";

import { redirect } from "next/navigation";

import { deleteBranchSession } from "@/lib/auth/branch-session";

export async function employeeLogout() {
  await deleteBranchSession();

  redirect("/empleado/login");
}
