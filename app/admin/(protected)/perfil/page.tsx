import { AdminProfileContent } from "@/features/admin/profile/components/admin-profile-content";
import { getAdminProfile } from "@/features/admin/profile/queries/get-admin-profile";

export default async function AdminProfilePage() {
  const profile = await getAdminProfile();

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-50 px-6 py-8 xl:px-8">
      <div className="mx-auto max-w-[1200px] space-y-6">
        <header>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">
            Mi perfil
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Administra la seguridad y el acceso de tu cuenta administrativa.
          </p>
        </header>

        <AdminProfileContent profile={profile} />
      </div>
    </main>
  );
}
