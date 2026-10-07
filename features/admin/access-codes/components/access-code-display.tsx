"use client";

import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";

import { revealAccessCode } from "@/features/admin/access-codes/actions/reveal-access-code";

type AccessCodeScope = "branch" | "employee" | "technician";

type AccessCodeDisplayProps = {
  scope: AccessCodeScope;
  entityId: string;
};

const AUTO_HIDE_DELAY = 15_000;

export function AccessCodeDisplay({ scope, entityId }: AccessCodeDisplayProps) {
  const [code, setCode] = useState<string | null>(null);
  const [isRevealed, setIsRevealed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isRevealed) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setIsRevealed(false);
      setCode(null);
    }, AUTO_HIDE_DELAY);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [isRevealed]);

  function hideCode() {
    setIsRevealed(false);
    setCode(null);
    setError(null);
  }

  async function handleToggle() {
    if (isRevealed) {
      hideCode();
      return;
    }

    if (isLoading) {
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await revealAccessCode(scope, entityId);

      if (result.status === "error") {
        setError(result.message);
        return;
      }

      setCode(result.code);
      setIsRevealed(true);
    } catch {
      setError("No fue posible revelar el código. Inténtalo nuevamente.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div>
      <div className="flex items-center gap-2">
        <p
          aria-live="polite"
          className="min-w-[4.5rem] font-mono text-sm font-semibold tracking-[0.3em] text-slate-950"
        >
          {isRevealed && code ? code : "••••"}
        </p>

        <button
          type="button"
          onClick={() => void handleToggle()}
          disabled={isLoading}
          aria-label={
            isRevealed ? "Ocultar código de acceso" : "Mostrar código de acceso"
          }
          title={isRevealed ? "Ocultar código" : "Mostrar código"}
          className="grid size-8 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : isRevealed ? (
            <EyeOff aria-hidden="true" className="size-4" strokeWidth={1.8} />
          ) : (
            <Eye aria-hidden="true" className="size-4" strokeWidth={1.8} />
          )}
        </button>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-1 max-w-xs text-xs font-medium text-red-600"
        >
          {error}
        </p>
      )}
    </div>
  );
}
