// Evita publicar el sitio compartido con otra base o sin configuración pública.
// La validación nunca imprime las variables ni solicita claves de servidor.
const { SITE_ID, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY } =
  process.env;

if (!NEXT_PUBLIC_SUPABASE_URL?.trim() || !NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim()) {
  throw new Error("Falta la configuración pública de Supabase para compilar.");
}
if (
  SITE_ID === "423512bb-7001-456e-8799-b91751bd76af" &&
  NEXT_PUBLIC_SUPABASE_URL.trim().replace(/\/+$/, "") !==
    "https://ybygjfzwfihcfrepuwzs.supabase.co"
) {
  throw new Error("La URL de Supabase no corresponde a la base compartida de MarcelFix.");
}
