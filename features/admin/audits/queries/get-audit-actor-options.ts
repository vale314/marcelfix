import { createClient } from "@/lib/supabase/server";

export type AuditActorOption = {
  id: string;
  name: string;
  isActive: boolean;
};

export type AuditActorOptions = {
  employees: AuditActorOption[];
  technicians: AuditActorOption[];
};

export async function getAuditActorOptions(): Promise<AuditActorOptions> {
  const supabase = await createClient();

  const [employeesResult, techniciansResult] = await Promise.all([
    supabase
      .from("empleados")
      .select("id, nombre_completo, activo")
      .order("nombre_completo", { ascending: true }),
    supabase
      .from("tecnicos")
      .select("id, nombre_completo, activo")
      .order("nombre_completo", { ascending: true }),
  ]);

  if (employeesResult.error) {
    throw new Error(
      `No fue posible consultar los empleados: ${employeesResult.error.message}`,
    );
  }

  if (techniciansResult.error) {
    throw new Error(
      `No fue posible consultar los técnicos: ${techniciansResult.error.message}`,
    );
  }

  return {
    employees: employeesResult.data.map((employee) => ({
      id: employee.id,
      name: employee.nombre_completo,
      isActive: employee.activo,
    })),
    technicians: techniciansResult.data.map((technician) => ({
      id: technician.id,
      name: technician.nombre_completo,
      isActive: technician.activo,
    })),
  };
}
