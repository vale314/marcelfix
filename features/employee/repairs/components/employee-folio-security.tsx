"use client";

import {
  Eye,
  EyeOff,
  Info,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  UserRound,
} from "lucide-react";
import { useId, useState, type ReactNode } from "react";

import { revealFolioSecurityField } from "@/features/employee/repairs/actions/reveal-folio-security-field";

import type {
  EmployeeFolioSecurity,
  FolioSecurityField,
  FolioSecurityValue,
} from "@/features/employee/repairs/lib/folio-security";

type EmployeeFolioSecurityProps = {
  folioId: string;
  data: EmployeeFolioSecurity;
};

const dateFormatter = new Intl.DateTimeFormat("es-MX", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Mexico_City",
});

function SecurityCard({
  title,
  icon,
  children,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <header className="flex items-center gap-3 border-b border-slate-200 pb-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-primary">
          {icon}
        </span>

        <h3 className="text-base font-semibold text-slate-950">{title}</h3>
      </header>

      <div className="mt-5 space-y-5">{children}</div>
    </section>
  );
}

function UnlockPatternView({ nodes }: { nodes: number[] }) {
  const points = nodes
    .map((node) => {
      const index = node - 1;

      return `${40 + (index % 3) * 80},${40 + Math.floor(index / 3) * 80}`;
    })
    .join(" ");

  return (
    <div className="max-w-60">
      <svg
        viewBox="0 0 240 240"
        role="img"
        aria-label={`Patrón de desbloqueo. Nodos en orden: ${nodes.join(", ")}`}
        className="w-full rounded-lg bg-slate-50"
      >
        <polyline
          points={points}
          fill="none"
          stroke="#2563eb"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {Array.from({ length: 9 }, (_, index) => {
          const order = nodes.indexOf(index + 1);
          const selected = order >= 0;

          const x = 40 + (index % 3) * 80;
          const y = 40 + Math.floor(index / 3) * 80;

          return (
            <g key={index}>
              {selected && (
                <circle cx={x} cy={y} r="19" fill="#dbeafe" stroke="#93c5fd" />
              )}

              <circle
                cx={x}
                cy={y}
                r="11"
                fill={selected ? "#2563eb" : "#cbd5e1"}
              />

              {selected && (
                <text
                  x={x}
                  y={y}
                  dy="0.35em"
                  textAnchor="middle"
                  fill="white"
                  fontSize="12"
                  fontWeight="600"
                >
                  {order + 1}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <p className="mt-2 text-xs leading-5 text-slate-500">
        Los números indican el orden del recorrido.
      </p>
    </div>
  );
}

function SensitiveField({
  folioId,
  field,
  label,
  provided,
}: {
  folioId: string;
  field: FolioSecurityField;
  label: string;
  provided: boolean;
}) {
  const valueId = useId();

  const [value, setValue] = useState<FolioSecurityValue | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggleVisibility() {
    if (pending) {
      return;
    }

    if (value) {
      setValue(null);
      setError(null);
      return;
    }

    setPending(true);
    setError(null);

    try {
      const result = await revealFolioSecurityField(folioId, field);

      if (result.status === "error") {
        setError(result.message);
      } else if (!result.data) {
        setError("Este dato no está registrado. Actualiza la página.");
      } else {
        setValue(result.data);
      }
    } catch {
      setError("No fue posible mostrar este dato. Inténtalo nuevamente.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <div className="flex min-h-8 items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-700">{label}</p>

        {provided && (
          <button
            type="button"
            onClick={() => void toggleVisibility()}
            disabled={pending}
            aria-controls={valueId}
            aria-expanded={value !== null}
            aria-label={`${
              value ? "Ocultar" : "Mostrar"
            } ${label.toLowerCase()}`}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-primary hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-wait disabled:opacity-60"
          >
            {pending ? (
              <LoaderCircle
                aria-hidden="true"
                className="size-4 animate-spin"
              />
            ) : value ? (
              <EyeOff aria-hidden="true" className="size-4" />
            ) : (
              <Eye aria-hidden="true" className="size-4" />
            )}

            {pending ? "Consultando" : value ? "Ocultar" : "Mostrar"}
          </button>
        )}
      </div>

      <div
        id={valueId}
        className="mt-1 min-h-11 rounded-lg border border-slate-200 bg-slate-50 px-3 py-3"
      >
        {!provided ? (
          <p className="text-sm text-slate-400">No proporcionado</p>
        ) : value?.kind === "pattern" ? (
          <UnlockPatternView nodes={value.nodes} />
        ) : (
          <p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-900">
            {value?.kind === "text" ? value.value : "••••••••"}
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-2 text-xs leading-5 text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export function EmployeeFolioSecurityView({
  folioId,
  data,
}: EmployeeFolioSecurityProps) {
  const fields = data.availableFields;

  const lockMethods = [
    fields.devicePin ? "PIN" : null,
    fields.devicePassword ? "Contraseña" : null,
    fields.unlockPattern ? "Patrón" : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const recordedDate = data.recordedAt ? new Date(data.recordedAt) : null;

  function renderField(field: FolioSecurityField, label: string) {
    return (
      <SensitiveField
        key={field}
        folioId={folioId}
        field={field}
        label={label}
        provided={fields[field]}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-950">Seguridad</h2>

        <p className="mt-1 text-sm text-slate-500">
          Accesos proporcionados por el cliente durante la recepción.
        </p>
      </div>

      <p className="flex items-start gap-2 rounded-lg bg-blue-50 px-4 py-3 text-sm leading-6 text-blue-700">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        Usa Mostrar para consultar cada acceso registrado. Esta información
        corresponde a la recepción del equipo.
      </p>

      {!data.registered ? (
        <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
          Este folio no tiene información de seguridad registrada.
        </p>
      ) : (
        <>
          <SecurityCard
            title="Acceso del dispositivo"
            icon={<KeyRound aria-hidden="true" className="size-5" />}
          >
            <p className="text-sm text-slate-500">
              Tipo de bloqueo registrado:{" "}
              <span className="font-medium text-slate-900">
                {lockMethods || "Sin bloqueo registrado"}
              </span>
            </p>

            <div className="grid gap-5 md:grid-cols-3">
              {renderField("devicePin", "PIN del dispositivo")}

              {renderField("devicePassword", "Contraseña del dispositivo")}

              <div>
                <p className="flex min-h-8 items-center text-sm font-medium text-slate-700">
                  Biometría registrada
                </p>

                <p className="mt-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-sm leading-6 text-slate-900">
                  {data.usesBiometrics === null
                    ? "No registrada"
                    : data.usesBiometrics
                      ? "Sí"
                      : "No"}
                </p>
              </div>
            </div>

            <div className="max-w-sm">
              {renderField("unlockPattern", "Patrón de desbloqueo")}
            </div>

            {renderField("accessNotes", "Notas de acceso")}
          </SecurityCard>

          <div className="grid gap-5 lg:grid-cols-2">
            <SecurityCard
              title="Cuenta Google"
              icon={<UserRound aria-hidden="true" className="size-5" />}
            >
              {renderField("googleEmail", "Correo / usuario")}
              {renderField("googlePhone", "Celular asociado")}
              {renderField("googlePassword", "Contraseña")}
            </SecurityCard>

            <SecurityCard
              title="Cuenta Apple"
              icon={<UserRound aria-hidden="true" className="size-5" />}
            >
              {renderField("appleId", "Apple ID / usuario")}
              {renderField("applePhone", "Celular asociado")}
              {renderField("applePassword", "Contraseña")}
            </SecurityCard>
          </div>

          <p className="flex items-start gap-2 text-xs leading-5 text-slate-500">
            <LockKeyhole
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0"
            />

            <span>
              Registro original de recepción · Solo lectura.
              {recordedDate && !Number.isNaN(recordedDate.getTime()) && (
                <>
                  {" "}
                  Registrado el{" "}
                  <time dateTime={data.recordedAt ?? undefined}>
                    {dateFormatter.format(recordedDate)}
                  </time>
                  .
                </>
              )}
            </span>
          </p>
        </>
      )}
    </div>
  );
}
