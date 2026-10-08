"use client";

import {
  Cloud,
  Eye,
  EyeOff,
  Fingerprint,
  Grid3X3,
  KeyRound,
  LockKeyhole,
  LockOpen,
  Mail,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";

import {
  PatternLockInput,
  type PatternNode,
} from "@/features/employee/reception/components/pattern-lock-input";

export type DeviceLockType = "none" | "pin" | "password" | "pattern";

export type SecurityInformation = {
  lockType: DeviceLockType;
  unlockPin: string;
  unlockPassword: string;
  unlockPattern: PatternNode[];
  biometricsEnabled: boolean;
  notes: string;
  googleCredentialsEnabled: boolean;
  googleEmail: string;
  googlePassword: string;
  appleCredentialsEnabled: boolean;
  appleEmail: string;
  applePassword: string;
};

type SecurityInformationStepProps = {
  value: SecurityInformation;
  onChange: (value: SecurityInformation) => void;
};

const lockOptions: Array<{
  id: DeviceLockType;
  label: string;
  description: string;
  icon: LucideIcon;
}> = [
  {
    id: "none",
    label: "Sin bloqueo",
    description: "El equipo no tiene código de acceso.",
    icon: LockOpen,
  },
  {
    id: "pin",
    label: "PIN",
    description: "Código numérico de desbloqueo.",
    icon: KeyRound,
  },
  {
    id: "password",
    label: "Contraseña",
    description: "Contraseña alfanumérica.",
    icon: LockKeyhole,
  },
  {
    id: "pattern",
    label: "Patrón",
    description: "Patrón de desbloqueo 3×3.",
    icon: Grid3X3,
  },
];

export function SecurityInformationStep({
  value,
  onChange,
}: SecurityInformationStepProps) {
  const [showUnlockPassword, setShowUnlockPassword] = useState(false);

  function updateField<Field extends keyof SecurityInformation>(
    field: Field,
    nextValue: SecurityInformation[Field],
  ) {
    onChange({
      ...value,
      [field]: nextValue,
    });
  }

  function selectLockType(lockType: DeviceLockType) {
    if (lockType === value.lockType) {
      return;
    }

    onChange({
      ...value,
      lockType,
      unlockPin: "",
      unlockPassword: "",
      unlockPattern: [],
    });

    setShowUnlockPassword(false);
  }

  function toggleGoogleCredentials(enabled: boolean) {
    onChange({
      ...value,
      googleCredentialsEnabled: enabled,
      googleEmail: enabled ? value.googleEmail : "",
      googlePassword: enabled ? value.googlePassword : "",
    });
  }

  function toggleAppleCredentials(enabled: boolean) {
    onChange({
      ...value,
      appleCredentialsEnabled: enabled,
      appleEmail: enabled ? value.appleEmail : "",
      applePassword: enabled ? value.applePassword : "",
    });
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <header className="flex items-start gap-3">
          <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600">
            <ShieldCheck
              aria-hidden="true"
              className="size-6"
              strokeWidth={1.8}
            />
          </div>

          <div>
            <h2 className="text-xl font-semibold text-slate-950">
              Seguridad del equipo
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Registra el método necesario para que el taller pueda revisar y
              probar el equipo.
            </p>
          </div>
        </header>

        <fieldset className="mt-7">
          <legend className="text-sm font-semibold text-slate-700">
            Método de desbloqueo
            <span className="ml-1 text-red-500">*</span>
          </legend>

          <div className="mt-3 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {lockOptions.map((option) => {
              const Icon = option.icon;
              const isSelected = value.lockType === option.id;

              return (
                <label
                  key={option.id}
                  className={`cursor-pointer rounded-xl border-2 p-4 transition ${
                    isSelected
                      ? "border-blue-600 bg-blue-50"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="lockType"
                    value={option.id}
                    checked={isSelected}
                    onChange={() => selectLockType(option.id)}
                    className="sr-only"
                  />

                  <Icon
                    aria-hidden="true"
                    className={`size-6 ${
                      isSelected ? "text-blue-600" : "text-slate-500"
                    }`}
                    strokeWidth={1.8}
                  />

                  <span
                    className={`mt-3 block text-sm font-semibold ${
                      isSelected ? "text-blue-700" : "text-slate-800"
                    }`}
                  >
                    {option.label}
                  </span>

                  <span className="mt-1 block text-xs leading-5 text-slate-500">
                    {option.description}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {value.lockType !== "none" && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
            {value.lockType === "pin" && (
              <SecretField
                label="PIN del equipo"
                name="unlockPin"
                value={value.unlockPin}
                visible={showUnlockPassword}
                placeholder="Ingresa el PIN"
                inputMode="numeric"
                maxLength={12}
                onToggleVisibility={() =>
                  setShowUnlockPassword((current) => !current)
                }
                onChange={(nextValue) =>
                  updateField(
                    "unlockPin",
                    nextValue.replace(/\D/g, "").slice(0, 12),
                  )
                }
              />
            )}

            {value.lockType === "password" && (
              <SecretField
                label="Contraseña del equipo"
                name="unlockPassword"
                value={value.unlockPassword}
                visible={showUnlockPassword}
                placeholder="Ingresa la contraseña"
                maxLength={150}
                onToggleVisibility={() =>
                  setShowUnlockPassword((current) => !current)
                }
                onChange={(nextValue) =>
                  updateField("unlockPassword", nextValue)
                }
              />
            )}

            {value.lockType === "pattern" && (
              <div>
                <p className="text-sm font-semibold text-slate-700">
                  Dibuja el patrón de desbloqueo
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  Mantén presionado y une los puntos en el mismo orden que en el
                  equipo.
                </p>

                <div className="mt-5">
                  <PatternLockInput
                    value={value.unlockPattern}
                    onChange={(nextPattern) =>
                      updateField("unlockPattern", nextPattern)
                    }
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {value.lockType === "none" && (
          <p className="mt-6 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600">
            Se registrará que el equipo fue recibido sin método de bloqueo.
          </p>
        )}

        <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4">
          <input
            type="checkbox"
            checked={value.biometricsEnabled}
            onChange={(event) =>
              updateField("biometricsEnabled", event.target.checked)
            }
            className="mt-1 size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-200"
          />

          <Fingerprint
            aria-hidden="true"
            className="size-5 shrink-0 text-slate-500"
            strokeWidth={1.8}
          />

          <span>
            <span className="block text-sm font-semibold text-slate-800">
              Tiene biometría configurada
            </span>

            <span className="mt-1 block text-xs leading-5 text-slate-500">
              El cliente indicó que utiliza huella digital o reconocimiento
              facial.
            </span>
          </span>
        </label>

        <label className="mt-6 block">
          <span className="text-sm font-semibold text-slate-700">
            Notas de seguridad
          </span>

          <textarea
            value={value.notes}
            onChange={(event) => updateField("notes", event.target.value)}
            rows={3}
            maxLength={1_000}
            placeholder="Agrega instrucciones o aclaraciones relacionadas con el acceso al equipo."
            className="mt-2 w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100"
          />

          <span className="mt-1 block text-right text-xs text-slate-400">
            {value.notes.length}/1000
          </span>
        </label>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <header>
          <h2 className="text-lg font-semibold text-slate-950">
            Cuentas vinculadas
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Captura estas credenciales únicamente cuando sean necesarias para
            realizar la reparación.
          </p>
        </header>

        <div className="mt-6 grid gap-5 xl:grid-cols-2">
          <AccountCredentialsCard
            icon={Mail}
            title="Cuenta de Google"
            description="Correo y contraseña de la cuenta de Google."
            enabled={value.googleCredentialsEnabled}
            email={value.googleEmail}
            password={value.googlePassword}
            emailName="googleEmail"
            passwordName="googlePassword"
            onToggle={toggleGoogleCredentials}
            onEmailChange={(nextValue) => updateField("googleEmail", nextValue)}
            onPasswordChange={(nextValue) =>
              updateField("googlePassword", nextValue)
            }
          />

          <AccountCredentialsCard
            icon={Cloud}
            title="Cuenta de Apple"
            description="Apple ID y contraseña de la cuenta."
            enabled={value.appleCredentialsEnabled}
            email={value.appleEmail}
            password={value.applePassword}
            emailName="appleEmail"
            passwordName="applePassword"
            onToggle={toggleAppleCredentials}
            onEmailChange={(nextValue) => updateField("appleEmail", nextValue)}
            onPasswordChange={(nextValue) =>
              updateField("applePassword", nextValue)
            }
          />
        </div>

        <div className="mt-6 flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4">
          <ShieldCheck
            aria-hidden="true"
            className="mt-0.5 size-5 shrink-0 text-blue-600"
            strokeWidth={1.8}
          />

          <p className="text-sm leading-6 text-blue-700">
            Al confirmar la recepción, los datos sensibles se enviarán al
            servidor para almacenarse cifrados. No se guardarán en el navegador.
          </p>
        </div>
      </section>
    </div>
  );
}

type SecretFieldProps = {
  label: string;
  name: string;
  value: string;
  visible: boolean;
  placeholder: string;
  inputMode?: "text" | "numeric";
  maxLength: number;
  onToggleVisibility: () => void;
  onChange: (value: string) => void;
};

function SecretField({
  label,
  name,
  value,
  visible,
  placeholder,
  inputMode = "text",
  maxLength,
  onToggleVisibility,
  onChange,
}: SecretFieldProps) {
  return (
    <label className="block">
      <span className="text-sm font-semibold text-slate-700">
        {label}
        <span className="ml-1 text-red-500">*</span>
      </span>

      <div className="relative mt-2">
        <input
          type={visible ? "text" : "password"}
          name={name}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required
          inputMode={inputMode}
          maxLength={maxLength}
          autoComplete="off"
          placeholder={placeholder}
          className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 pr-11 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100"
        />

        <button
          type="button"
          onClick={onToggleVisibility}
          aria-label={visible ? "Ocultar valor" : "Mostrar valor"}
          className="absolute right-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          {visible ? (
            <EyeOff aria-hidden="true" className="size-4" />
          ) : (
            <Eye aria-hidden="true" className="size-4" />
          )}
        </button>
      </div>
    </label>
  );
}

type AccountCredentialsCardProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  enabled: boolean;
  email: string;
  password: string;
  emailName: string;
  passwordName: string;
  onToggle: (enabled: boolean) => void;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
};

function AccountCredentialsCard({
  icon: Icon,
  title,
  description,
  enabled,
  email,
  password,
  emailName,
  passwordName,
  onToggle,
  onEmailChange,
  onPasswordChange,
}: AccountCredentialsCardProps) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div
      className={`rounded-xl border p-5 transition ${
        enabled
          ? "border-blue-300 bg-blue-50/40"
          : "border-slate-200 bg-slate-50"
      }`}
    >
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => {
            onToggle(event.target.checked);

            if (!event.target.checked) {
              setShowPassword(false);
            }
          }}
          className="mt-1 size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-200"
        />

        <Icon
          aria-hidden="true"
          className="size-5 shrink-0 text-slate-500"
          strokeWidth={1.8}
        />

        <span>
          <span className="block text-sm font-semibold text-slate-800">
            {title}
          </span>

          <span className="mt-1 block text-xs leading-5 text-slate-500">
            {description}
          </span>
        </span>
      </label>

      {enabled && (
        <div className="mt-5 space-y-4">
          <label className="block">
            <span className="text-sm font-semibold text-slate-700">
              Correo electrónico
              <span className="ml-1 text-red-500">*</span>
            </span>

            <input
              type="email"
              name={emailName}
              value={email}
              onChange={(event) => onEmailChange(event.target.value)}
              required
              maxLength={254}
              autoComplete="off"
              placeholder="correo@ejemplo.com"
              className="mt-2 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100"
            />
          </label>

          <SecretField
            label="Contraseña"
            name={passwordName}
            value={password}
            visible={showPassword}
            placeholder="Ingresa la contraseña"
            maxLength={200}
            onToggleVisibility={() => setShowPassword((current) => !current)}
            onChange={onPasswordChange}
          />
        </div>
      )}
    </div>
  );
}
