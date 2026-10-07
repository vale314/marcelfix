"use client";

import {
  ArrowRight,
  ChevronDown,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Store,
} from "lucide-react";
import { useActionState, useState } from "react";

import {
  loginBranch,
  type BranchLoginState,
} from "@/features/employee/auth/actions/login-branch";
import type { EmployeeLoginBranch } from "@/features/employee/auth/queries/get-active-branches";

type BranchLoginFormProps = {
  branches: EmployeeLoginBranch[];
};

const initialBranchLoginState: BranchLoginState = {
  status: "idle",
  message: null,
  fieldErrors: {},
};

export function BranchLoginForm({ branches }: BranchLoginFormProps) {
  const [showAccessCode, setShowAccessCode] = useState(false);

  const [state, formAction, isPending] = useActionState(
    loginBranch,
    initialBranchLoginState,
  );

  const hasBranches = branches.length > 0;

  return (
    <form action={formAction} className="space-y-5">
      <div className="space-y-2">
        <label
          htmlFor="branchId"
          className="text-sm font-semibold text-slate-700"
        >
          Sucursal
        </label>

        <div className="relative">
          <Store
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
            strokeWidth={1.8}
          />

          <select
            id="branchId"
            name="branchId"
            defaultValue=""
            disabled={isPending || !hasBranches}
            required
            aria-invalid={Boolean(state.fieldErrors.branchId)}
            aria-describedby={
              state.fieldErrors.branchId ? "branch-error" : undefined
            }
            className={`h-11 w-full appearance-none rounded-lg border bg-white pl-10 pr-10 text-sm text-slate-700 outline-none transition focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-100 ${
              state.fieldErrors.branchId
                ? "border-red-400 focus:border-red-500 focus:ring-red-100"
                : "border-slate-300 focus:border-[var(--primary)] focus:ring-blue-100"
            }`}
          >
            <option value="" disabled>
              Selecciona una sucursal
            </option>

            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </select>

          <ChevronDown
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
            strokeWidth={1.8}
          />
        </div>

        {state.fieldErrors.branchId && (
          <p id="branch-error" className="text-sm font-medium text-red-600">
            {state.fieldErrors.branchId}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <label
          htmlFor="accessCode"
          className="text-sm font-semibold text-slate-700"
        >
          Código de acceso
        </label>

        <div className="relative">
          <LockKeyhole
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
            strokeWidth={1.8}
          />

          <input
            id="accessCode"
            name="accessCode"
            type={showAccessCode ? "text" : "password"}
            inputMode="numeric"
            pattern="[0-9]{4}"
            maxLength={4}
            autoComplete="current-password"
            placeholder="••••"
            disabled={isPending || !hasBranches}
            required
            aria-invalid={Boolean(state.fieldErrors.accessCode)}
            aria-describedby={
              state.fieldErrors.accessCode ? "access-code-error" : undefined
            }
            onInput={(event) => {
              event.currentTarget.value = event.currentTarget.value
                .replace(/\D/g, "")
                .slice(0, 4);
            }}
            className={`h-11 w-full rounded-lg border bg-white pl-10 pr-11 font-mono text-sm tracking-[0.3em] text-slate-950 outline-none transition placeholder:tracking-[0.3em] placeholder:text-slate-400 focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-100 ${
              state.fieldErrors.accessCode
                ? "border-red-400 focus:border-red-500 focus:ring-red-100"
                : "border-slate-300 focus:border-[var(--primary)] focus:ring-blue-100"
            }`}
          />

          <button
            type="button"
            onClick={() => setShowAccessCode((current) => !current)}
            disabled={isPending || !hasBranches}
            aria-label={
              showAccessCode
                ? "Ocultar código de acceso"
                : "Mostrar código de acceso"
            }
            className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {showAccessCode ? (
              <EyeOff aria-hidden="true" className="size-4" strokeWidth={1.8} />
            ) : (
              <Eye aria-hidden="true" className="size-4" strokeWidth={1.8} />
            )}
          </button>
        </div>

        {state.fieldErrors.accessCode && (
          <p
            id="access-code-error"
            className="text-sm font-medium text-red-600"
          >
            {state.fieldErrors.accessCode}
          </p>
        )}
      </div>

      {!hasBranches && (
        <p
          role="alert"
          className="rounded-lg bg-amber-50 px-3 py-2 text-sm font-medium text-amber-700"
        >
          No hay sucursales activas disponibles.
        </p>
      )}

      {state.status === "error" && state.message && (
        <p
          role="alert"
          aria-live="polite"
          className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
        >
          {state.message}
        </p>
      )}

      <button
        type="submit"
        disabled={isPending || !hasBranches}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-4 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? (
          <>
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            Verificando...
          </>
        ) : (
          <>
            Entrar a la sucursal
            <ArrowRight
              aria-hidden="true"
              className="size-4"
              strokeWidth={1.8}
            />
          </>
        )}
      </button>
    </form>
  );
}
