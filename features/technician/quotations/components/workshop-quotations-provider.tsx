"use client";

import { createContext, useContext, type ReactNode } from "react";

import {
  useWorkshopQuotationRequests,
  type UseWorkshopQuotationRequestsResult,
} from "@/features/technician/quotations/hooks/use-workshop-quotation-requests";

const WorkshopQuotationsContext =
  createContext<UseWorkshopQuotationRequestsResult | null>(null);

type WorkshopQuotationsProviderProps = {
  children: ReactNode;
};

export function WorkshopQuotationsProvider({
  children,
}: WorkshopQuotationsProviderProps) {
  const quotations = useWorkshopQuotationRequests();

  return (
    <WorkshopQuotationsContext.Provider value={quotations}>
      {children}
    </WorkshopQuotationsContext.Provider>
  );
}

export function useWorkshopQuotations(): UseWorkshopQuotationRequestsResult {
  const context = useContext(WorkshopQuotationsContext);

  if (!context) {
    throw new Error(
      "useWorkshopQuotations debe utilizarse dentro de WorkshopQuotationsProvider.",
    );
  }

  return context;
}
