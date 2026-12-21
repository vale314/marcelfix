"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useMemo, useState } from "react";

import {
  AdvancePaymentStep,
  type AdvancePaymentInformation,
} from "@/features/employee/reception/components/advance-payment-step";
import {
  CustomerInformationStep,
  type CustomerInformation,
} from "@/features/employee/reception/components/customer-information-step";
import {
  EquipmentInformationStep,
  type EquipmentInformation,
} from "@/features/employee/reception/components/equipment-information-step";
import {
  PhysicalConditionStep,
  type PhysicalConditionInformation,
} from "@/features/employee/reception/components/physical-condition-step";
import {
  QuotationStep,
  type QuotationRequestRepair,
} from "@/features/employee/reception/components/quotation-step";
import {
  ReceptionProgress,
  type ReceptionStepId,
} from "@/features/employee/reception/components/reception-progress";
import {
  ReceptionSuccess,
  type CreatedReceptionResult,
} from "@/features/employee/reception/components/reception-success";
import { ReceptionSummaryStep } from "@/features/employee/reception/components/reception-summary-step";
import {
  RepairInformationStep,
  type ReceptionRepairDraft,
} from "@/features/employee/reception/components/repair-information-step";
import {
  SecurityInformationStep,
  type SecurityInformation,
} from "@/features/employee/reception/components/security-information-step";
import { useEquipmentCatalog } from "@/features/employee/reception/hooks/use-equipment-catalog";
import { useLiveQuotation } from "@/features/employee/reception/hooks/use-live-quotation";
import { isCatalogId } from "@/features/equipment-catalog/lib/equipment-catalog";
import { getQuotationRange, getSelectedQuotation } from "@/features/quotations/lib/reception-quotation";

import type { RepairCategoryOption } from "@/features/employee/reception/queries/get-repair-catalog";

export type CreateReceptionActionResult =
  | {
      status: "success";
      result: CreatedReceptionResult;
    }
  | {
      status: "error";
      message: string;
    };

type NewReceptionFormProps = {
  branchName: string;
  catalog: RepairCategoryOption[];
  createReception: (formData: FormData) => Promise<CreateReceptionActionResult>;
};

const stepOrder: ReceptionStepId[] = [
  "equipment",
  "repairs",
  "quotation",
  "customer",
  "physicalCondition",
  "security",
  "advancePayment",
  "summary",
];

function createInitialEquipment(): EquipmentInformation {
  return {
    catalogBrandId: "",
    catalogModelId: "",
    brand: "",
    model: "",
    modelNumber: "",
    capacity: "",
    color: "",
    imei: "",
    serialNumber: "",
    generalDescription: "",
  };
}

function createInitialPhysicalCondition(): PhysicalConditionInformation {
  return {
    hasVisibleDamage: null,
    description: "",
    photos: [],
  };
}

function createInitialSecurity(): SecurityInformation {
  return {
    lockType: "none",
    unlockPin: "",
    unlockPassword: "",
    unlockPattern: [],
    biometricsEnabled: false,
    notes: "",
    googleCredentialsEnabled: false,
    googleEmail: "",
    googlePassword: "",
    appleCredentialsEnabled: false,
    appleEmail: "",
    applePassword: "",
  };
}

function createInitialAdvancePayment(): AdvancePaymentInformation {
  return {
    enabled: false,
    amount: "",
    method: null,
  };
}

export function NewReceptionForm({
  branchName,
  catalog,
  createReception,
}: NewReceptionFormProps) {
  const [currentStep, setCurrentStep] = useState<ReceptionStepId>("equipment");

  const [equipment, setEquipment] = useState<EquipmentInformation>(
    createInitialEquipment,
  );

  const [brandQuery, setBrandQuery] = useState("");
  const [modelQuery, setModelQuery] = useState("");

  const [repairs, setRepairs] = useState<ReceptionRepairDraft[]>([]);
  const [repairSelection, setRepairSelection] = useState<{
    quotationToken: string;
    repairTypeIds: string[];
  } | null>(null);
  const [isConfirmingQuotation, setIsConfirmingQuotation] = useState(false);

  const [customer, setCustomer] = useState<CustomerInformation>({
    fullName: "",
    phone: "",
  });

  const [physicalCondition, setPhysicalCondition] =
    useState<PhysicalConditionInformation>(createInitialPhysicalCondition);

  const [security, setSecurity] = useState<SecurityInformation>(
    createInitialSecurity,
  );

  const [advancePayment, setAdvancePayment] =
    useState<AdvancePaymentInformation>(createInitialAdvancePayment);

  const [employeeNip, setEmployeeNip] = useState("");
  const [stepError, setStepError] = useState<string | null>(null);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [createdReception, setCreatedReception] =
    useState<CreatedReceptionResult | null>(null);

  const deviceCatalog = useEquipmentCatalog({
    brandId: equipment.catalogBrandId,
    brandQuery,
    modelQuery,
    enabled:
      currentStep === "equipment" &&
      createdReception === null,
  });

  const liveQuotation = useLiveQuotation();

  const repairTypeInformation = useMemo(
    () =>
      new Map(
        catalog.flatMap((category) =>
          category.repairTypes.map((repairType) => [
            repairType.id,
            {
              categoryName: category.name,
              repairTypeName: repairType.name,
            },
          ]),
        ),
      ),
    [catalog],
  );

  const quotationRepairs = useMemo<QuotationRequestRepair[]>(
    () =>
      repairs.flatMap((repair) => {
        const information = repairTypeInformation.get(repair.repairTypeId);

        if (!information) {
          return [];
        }

        return [
          {
            repairTypeId: repair.repairTypeId,
            categoryName: information.categoryName,
            repairTypeName: information.repairTypeName,
            problemDescription: repair.problemDescription,
          },
        ];
      }),
    [repairTypeInformation, repairs],
  );

  const quotation = liveQuotation.quotation;
  const selectedRepairTypeIds = quotation
    ? repairSelection?.quotationToken === quotation.verificationToken
      ? repairSelection.repairTypeIds
      : quotation.items.map((item) => item.repairTypeId)
    : [];
  const selectedIds = new Set(selectedRepairTypeIds);
  const selectedRepairs = quotationRepairs.filter((repair) =>
    selectedIds.has(repair.repairTypeId),
  );
  const selectedQuotation = quotation
    ? getSelectedQuotation(quotation, selectedRepairTypeIds)
    : null;
  const quotationRange = selectedQuotation ? getQuotationRange(selectedQuotation) : { minimumAmount: 0, maximumAmount: 0 };
  const quotationTotal = quotationRange.maximumAmount;

  function scrollToTop() {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  function changeStep(step: ReceptionStepId) {
    setStepError(null);
    setSubmissionError(null);
    setCurrentStep(step);
    scrollToTop();
  }

  function validateEquipment() {
    if (!isCatalogId(equipment.catalogBrandId) || !equipment.brand.trim()) {
      return "Selecciona la marca del equipo de las sugerencias.";
    }

    if (!isCatalogId(equipment.catalogModelId) || !equipment.model.trim()) {
      return "Selecciona el modelo del catálogo o agrégalo para continuar.";
    }

    return null;
  }

  function validateRepairs() {
    if (!equipment.generalDescription.trim()) {
      return "Describe brevemente el problema general del equipo.";
    }

    if (repairs.length === 0) {
      return "Selecciona al menos una reparación.";
    }

    if (repairs.some((repair) => !repair.problemDescription.trim())) {
      return "Describe el problema de cada reparación seleccionada.";
    }

    if (quotationRepairs.length !== repairs.length) {
      return "Una de las reparaciones seleccionadas ya no está disponible.";
    }

    return null;
  }

  function validateCustomer() {
    if (!customer.fullName.trim()) {
      return "Ingresa el nombre completo del cliente.";
    }

    const normalizedPhone = customer.phone.replace(/\D/g, "");

    if (normalizedPhone.length !== 10) {
      return "El teléfono del cliente debe contener 10 dígitos.";
    }

    return null;
  }

  function validatePhysicalCondition() {
    if (physicalCondition.hasVisibleDamage === null) {
      return "Indica si el equipo presenta daños visibles.";
    }

    if (
      physicalCondition.hasVisibleDamage &&
      !physicalCondition.description.trim()
    ) {
      return "Describe los daños visibles del equipo.";
    }

    if (physicalCondition.photos.length > 4) {
      return "Solo puedes agregar hasta 4 fotografías.";
    }

    return null;
  }

  function validateSecurity() {
    if (security.lockType === "pin" && !/^\d{4,12}$/.test(security.unlockPin)) {
      return "Ingresa un PIN de desbloqueo válido.";
    }

    if (security.lockType === "password" && !security.unlockPassword.trim()) {
      return "Ingresa la contraseña de desbloqueo.";
    }

    if (security.lockType === "pattern" && security.unlockPattern.length < 4) {
      return "El patrón debe contener al menos 4 puntos.";
    }

    if (
      security.googleCredentialsEnabled &&
      (!security.googleEmail.trim() || !security.googlePassword.trim())
    ) {
      return "Completa el correo y la contraseña de Google.";
    }

    if (
      security.appleCredentialsEnabled &&
      (!security.appleEmail.trim() || !security.applePassword.trim())
    ) {
      return "Completa el correo y la contraseña de Apple.";
    }

    return null;
  }

  function validateAdvancePayment() {
    if (!advancePayment.enabled) {
      return "Registra el anticipo obligatorio para continuar.";
    }

    const amount = Number(advancePayment.amount);
    const minimumAdvance = Math.ceil(Math.round(quotationTotal * 100) / 2) / 100;

    if (!Number.isFinite(amount) || amount <= 0) {
      return "Ingresa un monto de anticipo válido.";
    }

    if (amount < minimumAdvance) {
      return "El anticipo debe ser al menos del 50% de la cotización.";
    }

    if (amount > quotationTotal) {
      return "El anticipo no puede superar el total de la cotización.";
    }

    if (!advancePayment.method) {
      return "Selecciona el método de pago del anticipo.";
    }

    return null;
  }

  function getStepValidationError(step: ReceptionStepId) {
    switch (step) {
      case "equipment":
        return validateEquipment();

      case "repairs":
        return validateRepairs();

      case "customer":
        return validateCustomer();

      case "physicalCondition":
        return validatePhysicalCondition();

      case "security":
        return validateSecurity();

      case "advancePayment":
        return validateAdvancePayment();

      default:
        return null;
    }
  }

  function handleContinue() {
    const validationError = getStepValidationError(currentStep);

    if (validationError) {
      setStepError(validationError);
      return;
    }

    const currentStepIndex = stepOrder.indexOf(currentStep);
    const nextStep = stepOrder[currentStepIndex + 1];

    if (nextStep) {
      changeStep(nextStep);
    }
  }

  async function handlePrevious() {
    if (isSubmitting || isConfirmingQuotation) {
      return;
    }

    if (currentStep === "customer") {
      await liveQuotation.resetQuotation();
      changeStep("repairs");
      return;
    }

    const currentStepIndex = stepOrder.indexOf(currentStep);
    const previousStep = stepOrder[currentStepIndex - 1];

    if (previousStep) {
      changeStep(previousStep);
    }
  }

  async function handleSendQuotation() {
    const equipmentError = validateEquipment();

    if (equipmentError) {
      setStepError(equipmentError);
      return;
    }

    const repairsError = validateRepairs();

    if (repairsError) {
      setStepError(repairsError);
      return;
    }

    setStepError(null);
    setRepairSelection(null);
    setAdvancePayment(createInitialAdvancePayment());

    await liveQuotation.sendRequest({
      equipment,
      repairs: quotationRepairs,
    });
  }

  function handleRepairSelectionChange(repairTypeId: string, selected: boolean) {
    if (
      !quotation ||
      isConfirmingQuotation ||
      isSubmitting ||
      !quotation.items.some((item) => item.repairTypeId === repairTypeId)
    ) {
      return;
    }

    setRepairSelection((current) => {
      const ids = new Set(
        current?.quotationToken === quotation.verificationToken
          ? current.repairTypeIds
          : quotation.items.map((item) => item.repairTypeId),
      );

      if (selected) ids.add(repairTypeId);
      else ids.delete(repairTypeId);

      return {
        quotationToken: quotation.verificationToken,
        repairTypeIds: quotation.items
          .filter((item) => ids.has(item.repairTypeId))
          .map((item) => item.repairTypeId),
      };
    });
    setAdvancePayment(createInitialAdvancePayment());
    setStepError(null);
    setSubmissionError(null);
  }

  async function handleAcceptQuotation() {
    if (isConfirmingQuotation || isSubmitting) {
      return;
    }

    if (!selectedQuotation || selectedQuotation.items.length === 0) {
      setStepError("Selecciona al menos una reparación para continuar.");
      return;
    }

    setIsConfirmingQuotation(true);

    try {
      const accepted = await liveQuotation.acceptQuotation();
      if (accepted) changeStep("customer");
    } finally {
      setIsConfirmingQuotation(false);
    }
  }

  function clearReceptionValues() {
    setEquipment(createInitialEquipment());
    setBrandQuery("");
    setModelQuery("");
    setRepairs([]);
    setRepairSelection(null);
    setCustomer({
      fullName: "",
      phone: "",
    });
    setPhysicalCondition(createInitialPhysicalCondition());
    setSecurity(createInitialSecurity());
    setAdvancePayment(createInitialAdvancePayment());
    setEmployeeNip("");
    setStepError(null);
    setSubmissionError(null);
  }

  async function handleRejectQuotation() {
    if (isConfirmingQuotation || isSubmitting) {
      return;
    }

    setIsConfirmingQuotation(true);

    try {
      const rejected = await liveQuotation.rejectQuotation();
      if (rejected) {
        clearReceptionValues();
        changeStep("equipment");
      }
    } finally {
      setIsConfirmingQuotation(false);
    }
  }

  async function handleEditStep(step: ReceptionStepId) {
    if (isSubmitting || isConfirmingQuotation) {
      return;
    }

    if (step === "equipment" || step === "repairs" || step === "quotation") {
      await liveQuotation.resetQuotation();
    }

    changeStep(step);
  }

  async function handleSubmit() {
    if (
      !liveQuotation.quotation ||
      !liveQuotation.requestToken ||
      !liveQuotation.responseToken ||
      !selectedQuotation ||
      selectedQuotation.items.length === 0
    ) {
      setSubmissionError(
        "La cotización ya no es válida. Solicita una nueva cotización.",
      );
      return;
    }

    if (!/^\d{4}$/.test(employeeNip)) {
      setSubmissionError(
        "El NIP del empleado debe contener exactamente 4 dígitos.",
      );
      return;
    }

    const validations = [
      validateEquipment(),
      validateRepairs(),
      validateCustomer(),
      validatePhysicalCondition(),
      validateSecurity(),
      validateAdvancePayment(),
    ];

    const validationError = validations.find(Boolean);

    if (validationError) {
      setSubmissionError(validationError);
      return;
    }

    setIsSubmitting(true);
    setSubmissionError(null);

    try {
      const formData = new FormData();

      formData.set("equipment", JSON.stringify(equipment));
      formData.set("repairs", JSON.stringify(
        repairs.filter((repair) => selectedIds.has(repair.repairTypeId)),
      ));
      formData.set("selectedRepairTypeIds", JSON.stringify(selectedRepairTypeIds));

      formData.set(
        "customer",
        JSON.stringify({
          ...customer,
          phone: customer.phone.replace(/\D/g, ""),
        }),
      );

      formData.set(
        "physicalCondition",
        JSON.stringify({
          hasVisibleDamage: physicalCondition.hasVisibleDamage,
          description: physicalCondition.description,
        }),
      );

      formData.set("security", JSON.stringify(security));
      formData.set("advancePayment", JSON.stringify(advancePayment));
      formData.set("requestToken", liveQuotation.requestToken);
      formData.set("responseToken", liveQuotation.responseToken);
      formData.set("employeeNip", employeeNip);

      physicalCondition.photos.forEach((photo) => {
        formData.append("photos", photo);
      });

      const result = await createReception(formData);

      if (result.status !== "success") {
        setSubmissionError(result.message);
        return;
      }

      setCreatedReception(result.result);
      scrollToTop();
    } catch {
      setSubmissionError(
        "No fue posible registrar la recepción. Inténtalo nuevamente.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleStartNewReception() {
    await liveQuotation.resetQuotation();

    clearReceptionValues();
    setCreatedReception(null);
    setCurrentStep("equipment");
    scrollToTop();
  }

  if (createdReception) {
    return (
      <ReceptionSuccess
        branchName={branchName}
        result={createdReception}
        quotation={selectedQuotation ?? undefined}
        advanceAmount={Number(advancePayment.amount || 0)}
        onStartNewReception={() => {
          void handleStartNewReception();
        }}
      />
    );
  }

  const showStandardNavigation =
    currentStep !== "quotation" && currentStep !== "summary";

  const showQuotationBackButton =
    currentStep === "quotation" &&
    (liveQuotation.status === "ready" || liveQuotation.status === "error");

  const showPreviousButton =
    currentStep !== "equipment" && currentStep !== "customer";

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">
          Nueva recepción
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          Registra el equipo y solicita su cotización al taller.
        </p>
      </header>

      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white px-5 py-5 shadow-sm">
        <div className="min-w-[760px]">
          <ReceptionProgress currentStep={currentStep} />
        </div>
      </section>

      {stepError && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          {stepError}
        </p>
      )}

      {currentStep === "equipment" && (
        <EquipmentInformationStep
          value={equipment}
          deviceCatalog={deviceCatalog}
          brandQuery={brandQuery}
          modelQuery={modelQuery}
          onBrandQueryChange={(query) => {
            setBrandQuery(query);
            setStepError(null);
          }}
          onModelQueryChange={(query) => {
            setModelQuery(query);
            setStepError(null);
          }}
          onChange={(value) => {
            setEquipment(value);
            setStepError(null);
          }}
        />
      )}

      {currentStep === "repairs" && (
        <RepairInformationStep
          catalog={catalog}
          generalDescription={equipment.generalDescription}
          value={repairs}
          onGeneralDescriptionChange={(generalDescription) => {
            setEquipment((currentEquipment) => ({
              ...currentEquipment,
              generalDescription,
            }));

            setStepError(null);
          }}
          onChange={(value) => {
            setRepairs(value);
            setStepError(null);
          }}
        />
      )}

      {currentStep === "quotation" && (
        <QuotationStep
          equipment={equipment}
          repairs={quotationRepairs}
          status={liveQuotation.status}
          quotation={liveQuotation.quotation}
          selectedRepairTypeIds={selectedRepairTypeIds}
          onRepairSelectionChange={handleRepairSelectionChange}
          isConfirming={isConfirmingQuotation}
          errorMessage={liveQuotation.errorMessage}
          requestExpiresAt={liveQuotation.request?.expiresAt ?? null}
          hasExpired={liveQuotation.hasExpired}
          isQuotingWithAi={liveQuotation.isQuotingWithAi}
          onQuoteWithAi={() => { void liveQuotation.quoteWithAi(); }}
          onSend={() => {
            void handleSendQuotation();
          }}
          onCancelRequest={() => {
            void liveQuotation.cancelRequest();
          }}
          onRetry={() => {
            void liveQuotation.retry();
          }}
          onAccept={() => {
            void handleAcceptQuotation();
          }}
          onReject={() => {
            void handleRejectQuotation();
          }}
        />
      )}

      {currentStep === "customer" && (
        <CustomerInformationStep
          value={customer}
          onChange={(value) => {
            setCustomer(value);
            setStepError(null);
          }}
        />
      )}

      {currentStep === "physicalCondition" && (
        <PhysicalConditionStep
          value={physicalCondition}
          onChange={(value) => {
            setPhysicalCondition(value);
            setStepError(null);
          }}
        />
      )}

      {currentStep === "security" && (
        <SecurityInformationStep
          value={security}
          onChange={(value) => {
            setSecurity(value);
            setStepError(null);
          }}
        />
      )}

      {currentStep === "advancePayment" && (
        <AdvancePaymentStep
          quotationTotal={quotationTotal}
          estimatedRange={liveQuotation.quotation?.source === "ai" ? quotationRange : undefined}
          value={advancePayment}
          onChange={(value) => {
            setAdvancePayment(value);
            setStepError(null);
          }}
        />
      )}

      {currentStep === "summary" && selectedQuotation && (
        <ReceptionSummaryStep
          branchName={branchName}
          equipment={equipment}
          repairs={selectedRepairs}
          quotation={selectedQuotation}
          customer={customer}
          physicalCondition={physicalCondition}
          security={security}
          advancePayment={advancePayment}
          employeeNip={employeeNip}
          isSubmitting={isSubmitting}
          submissionError={submissionError}
          onEmployeeNipChange={(nip) => {
            setEmployeeNip(nip);
            setSubmissionError(null);
          }}
          onEditStep={(step) => {
            void handleEditStep(step);
          }}
          onSubmit={() => {
            void handleSubmit();
          }}
        />
      )}

      {showStandardNavigation && (
        <footer className="flex items-center justify-between border-t border-slate-200 pt-5">
          <div>
            {showPreviousButton && (
              <button
                type="button"
                onClick={() => {
                  void handlePrevious();
                }}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
              >
                <ArrowLeft aria-hidden="true" className="size-4" />
                Anterior
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleContinue}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-5 text-sm font-semibold text-white! shadow-sm transition hover:opacity-90"
          >
            Continuar
            <ArrowRight aria-hidden="true" className="size-4" />
          </button>
        </footer>
      )}

      {showQuotationBackButton && (
        <footer className="border-t border-slate-200 pt-5">
          <button
            type="button"
            onClick={() => {
              void handlePrevious();
            }}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            Volver a reparaciones
          </button>
        </footer>
      )}
    </div>
  );
}
