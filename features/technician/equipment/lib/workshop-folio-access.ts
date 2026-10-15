import "server-only";

import type { createAdminClient } from "@/lib/supabase/admin";

export function isWorkshopFolioId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

// Misma presencia física que el resumen: llegó al taller y aún no salió.
// Cada consulta comprueba también la sesión antes de crear el cliente privado.
export function workshopFolioQuery(
  supabase: ReturnType<typeof createAdminClient>,
  folioId: string,
  selection: string,
) {
  return supabase
    .from("folios")
    .select(`
      ${selection},
      workshopEntry:traslados!fk_traslados_folio_sucursal (),
      workshopDeparture:traslados!fk_traslados_folio_sucursal ()
    `)
    .eq("id", folioId)
    .is("entregado_en", null)
    .eq("workshopEntry.direccion", "sucursal_a_taller")
    .not("workshopEntry.recibido_en", "is", null)
    .not("workshopEntry", "is", null)
    .eq("workshopDeparture.direccion", "taller_a_sucursal")
    .is("workshopDeparture", null);
}

// Próximos consulta solo el viaje hacia el taller que aún no ha sido recibido.
// No amplía el acceso a Seguridad ni a las operaciones de equipos recibidos.
export function workshopUpcomingFolioQuery(
  supabase: ReturnType<typeof createAdminClient>,
  folioId: string,
  selection: string,
) {
  return supabase
    .from("folios")
    .select(`
      ${selection},
      upcomingEntry:traslados!fk_traslados_folio_sucursal (id, enviado_en),
      upcomingDeparture:traslados!fk_traslados_folio_sucursal ()
    `)
    .eq("id", folioId)
    .eq("estado_global", "en_transito")
    .is("entregado_en", null)
    .eq("upcomingEntry.direccion", "sucursal_a_taller")
    .is("upcomingEntry.recibido_en", null)
    .not("upcomingEntry", "is", null)
    .eq("upcomingDeparture.direccion", "taller_a_sucursal")
    .is("upcomingDeparture", null);
}
