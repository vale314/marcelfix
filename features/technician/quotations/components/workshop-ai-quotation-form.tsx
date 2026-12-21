"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { quoteAiReception } from "@/features/technician/quotations/actions/quote-ai-reception";
import {
  WorkshopQuotationEditor,
  type QuotationEditorInput,
  type QuotationEditorResponse,
} from "@/features/technician/quotations/components/workshop-quotation-editor";
import type { PendingAiQuotation } from "@/features/technician/quotations/lib/pending-ai-quotations";

export function WorkshopAiQuotationForm({ request }: { request: PendingAiQuotation }) {
  return <WorkshopAiQuotationFormContent key={`${request.folioId}:${request.revision}`} request={request} />;
}

function WorkshopAiQuotationFormContent({ request }: { request: PendingAiQuotation }) {
  const router = useRouter();
  const [status, setStatus] = useState<"ready" | "sending" | "sent" | "error">("ready");
  const [response, setResponse] = useState<QuotationEditorResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [pendingConfirmation, setPendingConfirmation] = useState(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const pendingInput = useRef<QuotationEditorInput | null>(null);

  async function sendResponse(input: QuotationEditorInput) {
    if (status === "sending" || status === "sent") return false;
    const submitted = pendingInput.current ?? input;
    setStatus("sending");
    setErrorMessage(null);
    try {
      const result = await quoteAiReception({
        folioId: request.folioId,
        revision: request.revision,
        technicianNip: submitted.technicianNip,
        items: submitted.items.map(item => ({
          repairId: request.repairs.find(repair => repair.repairTypeId === item.repairTypeId)?.repairId ?? "",
          partsAmount: item.partsAmount,
          laborAmount: item.laborAmount,
        })),
      });
      if (result.status !== "success") {
        if (result.code === "uncertain") {
          pendingInput.current = submitted;
          setPendingConfirmation(true);
        }
        setNeedsRefresh(result.code === "stale" || result.code === "unavailable");
        setStatus("error");
        setErrorMessage(result.message);
        return false;
      }
      const authorized = result.data.repairs.filter(repair => repair.withinRange).length;
      const waiting = result.data.repairs.length - authorized;
      setSuccessMessage(`${authorized} ${authorized === 1 ? "reparación autorizada" : "reparaciones autorizadas"}. ${waiting} ${waiting === 1 ? "reparación esperando respuesta del cliente" : "reparaciones esperando respuesta del cliente"}.${result.refreshRequired ? " Actualiza las vistas para consultar el estado guardado." : ""}`);
      setResponse({ technicianName: result.data.technicianName, items: submitted.items });
      pendingInput.current = null;
      setPendingConfirmation(false);
      setStatus("sent");
      return true;
    } catch {
      pendingInput.current = submitted;
      setPendingConfirmation(true);
      setStatus("error");
      setErrorMessage("No fue posible confirmar el resultado. Reintenta con los mismos importes y NIP para recuperar la cotización guardada.");
      return false;
    }
  }

  return (
    <WorkshopQuotationEditor
      request={{
        requestId: request.folioId,
        branchName: request.branchName,
        createdAt: request.createdAt,
        equipment: request.equipment,
        repairs: request.repairs.map((repair) => ({
          ...repair,
          estimate: {
            subfolio: repair.subfolio,
          },
        })),
      }}
      reference={request.folio}
      status={status}
      response={response}
      errorMessage={errorMessage}
      pendingConfirmation={pendingConfirmation}
      onRefresh={needsRefresh ? () => router.refresh() : undefined}
      successMessage={successMessage}
      sendResponse={sendResponse}
    />
  );
}
