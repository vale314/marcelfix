"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import {
  loginWorkshop,
  type WorkshopLoginState,
} from "@/features/technician/auth/actions/login-workshop";

const initialState: WorkshopLoginState = {
  error: null,
};

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="flex h-11 w-full items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? "Validando..." : "Entrar al taller"}
    </button>
  );
}

export function WorkshopLoginForm() {
  const [state, formAction] = useActionState(loginWorkshop, initialState);

  return (
    <form action={formAction} className="space-y-5">
      <div className="space-y-2">
        <label
          htmlFor="workshop-password"
          className="block text-sm font-medium text-slate-700"
        >
          Contraseña del taller
        </label>

        <input
          id="workshop-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          placeholder="Ingresa la contraseña del taller"
          aria-invalid={Boolean(state.error)}
          aria-describedby={state.error ? "workshop-login-error" : undefined}
          className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
      </div>

      {state.error && (
        <p
          id="workshop-login-error"
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {state.error}
        </p>
      )}

      <SubmitButton />
    </form>
  );
}
