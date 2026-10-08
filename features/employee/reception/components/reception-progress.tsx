import { Check } from "lucide-react";

export const receptionSteps = [
  {
    id: "equipment",
    label: "Equipo",
  },
  {
    id: "repairs",
    label: "Reparaciones",
  },
  {
    id: "quotation",
    label: "Cotización",
  },
  {
    id: "customer",
    label: "Cliente",
  },
  {
    id: "physicalCondition",
    label: "Estado y fotos",
  },
  {
    id: "security",
    label: "Seguridad",
  },
  {
    id: "advancePayment",
    label: "Anticipo",
  },
  {
    id: "summary",
    label: "Resumen",
  },
] as const;

export type ReceptionStepId = (typeof receptionSteps)[number]["id"];

type ReceptionProgressProps = {
  currentStep: ReceptionStepId;
};

export function ReceptionProgress({ currentStep }: ReceptionProgressProps) {
  const currentStepIndex = receptionSteps.findIndex(
    (step) => step.id === currentStep,
  );

  return (
    <nav aria-label="Progreso de la nueva recepción">
      <ol className="grid grid-cols-8">
        {receptionSteps.map((step, index) => {
          const isCompleted = index < currentStepIndex;
          const isCurrent = step.id === currentStep;

          return (
            <li
              key={step.id}
              aria-current={isCurrent ? "step" : undefined}
              className="relative flex min-w-0 flex-col items-center"
            >
              {index < receptionSteps.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`absolute left-1/2 top-4 h-0.5 w-full ${
                    index < currentStepIndex ? "bg-blue-600" : "bg-slate-200"
                  }`}
                />
              )}

              <span
                className={`relative z-10 grid size-8 place-items-center rounded-full border-2 text-xs font-bold transition ${
                  isCompleted
                    ? "border-blue-600 bg-blue-600 text-white"
                    : isCurrent
                      ? "border-blue-600 bg-white text-blue-600 ring-4 ring-blue-50"
                      : "border-slate-300 bg-white text-slate-400"
                }`}
              >
                {isCompleted ? (
                  <Check
                    aria-hidden="true"
                    className="size-4"
                    strokeWidth={3}
                  />
                ) : (
                  index + 1
                )}
              </span>

              <span
                className={`mt-3 px-2 text-center text-xs font-semibold ${
                  isCurrent
                    ? "text-blue-700"
                    : isCompleted
                      ? "text-slate-700"
                      : "text-slate-400"
                }`}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
