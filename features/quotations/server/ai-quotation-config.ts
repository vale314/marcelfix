import "server-only";

export class AiQuotationError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly diagnostic?: { status: number; providerCode?: string },
  ) {
    super(message);
    this.name = "AiQuotationError";
  }
}

export function getAiQuotationConfig() {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey || /[\r\n]/.test(apiKey)) {
    throw new AiQuotationError("AI_NOT_CONFIGURED", "La cotización con AI aún no está habilitada. Puedes volver a solicitarla al técnico.");
  }

  const model = process.env.OPENAI_QUOTATION_MODEL?.trim() || "gpt-6-luna";
  const postalCode = process.env.AI_WORKSHOP_POSTAL_CODE?.trim() || "49000";
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{1,99}$/.test(model) || !/^\d{5}$/.test(postalCode)) {
    throw new AiQuotationError("AI_INVALID_CONFIGURATION", "La cotización con AI no está disponible en este momento. Solicítala al técnico.");
  }

  return { apiKey, model, postalCode };
}
