"use client";

import { WorkshopQuotationEditor } from "@/features/technician/quotations/components/workshop-quotation-editor";
import type { WorkshopQuotationRequest } from "@/features/technician/quotations/hooks/use-workshop-quotation-requests";
import { useWorkshopQuotationResponse } from "@/features/technician/quotations/hooks/use-workshop-quotation-response";

type Props = { quotationRequest: WorkshopQuotationRequest };

export function WorkshopQuotationForm(props: Props) {
  return <WorkshopLiveQuotationForm key={props.quotationRequest.request.requestId} {...props} />;
}

function WorkshopLiveQuotationForm({ quotationRequest }: Props) {
  const controller = useWorkshopQuotationResponse(quotationRequest.requestToken);
  return <WorkshopQuotationEditor request={quotationRequest.request} {...controller} />;
}
