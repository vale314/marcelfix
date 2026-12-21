import "server-only";

import { createHash } from "node:crypto";
import type { LiveQuotationRequestPayload } from "@/features/quotations/lib/live-quotation-protocol";
import {
  isAiQuotationReference,
  type AiQuotationItem,
  type AiQuotationReference,
} from "@/features/quotations/lib/reception-quotation";
import { AiQuotationError, getAiQuotationConfig } from "@/features/quotations/server/ai-quotation-config";
import {
  aiQuotationResearchInstructions,
  aiQuotationStructureInstructions,
  getAiQuotationInput,
  getAiQuotationSchema,
} from "@/features/quotations/server/ai-quotation-prompt";

type Config = ReturnType<typeof getAiQuotationConfig>;
type Source = AiQuotationReference & { id: string };
type RecordValue = Record<string, unknown>;

const endpoint = "https://api.openai.com/v1/responses";
const timeoutMilliseconds = 120_000;
const maximumResponseBytes = 2_000_000;
const cacheDuration = 10 * 60 * 1_000;
const maximumCacheEntries = 32;
const estimates = new Map<string, { pending: boolean; expiresAt: number; promise: Promise<AiQuotationItem[]> }>();

function record(value: unknown): value is RecordValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new AiQuotationError("AI_INVALID_RESPONSE", "La AI no devolvió una estimación completa y verificable. Inténtalo nuevamente o solicita la cotización al técnico.");
}

async function createResponse(body: RecordValue, config: Config, signal: AbortSignal): Promise<RecordValue> {
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: config.model, store: false, reasoning: { effort: "low" }, ...body }),
      cache: "no-store",
      signal,
    });
  } catch {
    throw new AiQuotationError(signal.aborted ? "AI_TIMEOUT" : "AI_CONNECTION_ERROR",
      signal.aborted ? "La búsqueda de precios tardó demasiado. Puedes reintentar o solicitar la cotización al técnico."
        : "No fue posible conectar con la AI. Inténtalo nuevamente o solicita la cotización al técnico.");
  }

  if (!response.ok) {
    // Solo se conserva el código técnico; el mensaje puede reflejar datos privados.
    const diagnostic: { status: number; providerCode?: string } = { status: response.status };
    try {
      const body: unknown = await response.json();
      if (record(body) && record(body.error) && typeof body.error.code === "string" && /^[a-z_]{1,64}$/.test(body.error.code)) {
        diagnostic.providerCode = body.error.code;
      }
    } catch { /* Un error sin JSON conserva únicamente el estado HTTP. */ }
    if (response.status === 429) {
      throw new AiQuotationError("AI_RATE_OR_QUOTA_LIMIT", "La cotización con AI alcanzó su límite de uso. Puedes reintentar más tarde o solicitarla al técnico.", diagnostic);
    }
    const code = response.status === 401 || response.status === 403 ? "AI_API_ACCESS"
      : response.status === 400 || response.status === 404 ? "AI_MODEL_OR_REQUEST" : "AI_PROVIDER_UNAVAILABLE";
    throw new AiQuotationError(code, "La cotización con AI no está disponible en este momento. Puedes volver a solicitarla al técnico.", diagnostic);
  }

  if (Number(response.headers.get("content-length")) > maximumResponseBytes) {
    await response.body?.cancel();
    invalidResponse();
  }

  let parsed: unknown;
  try {
    const text = await response.text();
    if (Buffer.byteLength(text, "utf8") > maximumResponseBytes) invalidResponse();
    parsed = JSON.parse(text);
  } catch (error) {
    if (error instanceof AiQuotationError) throw error;
    if (signal.aborted) throw new AiQuotationError("AI_TIMEOUT", "La búsqueda de precios tardó demasiado. Inténtalo nuevamente o solicita la cotización al técnico.");
    invalidResponse();
  }
  if (!record(parsed) || parsed.status !== "completed" || parsed.error != null ||
    parsed.incomplete_details != null || !Array.isArray(parsed.output) || parsed.output.length > 200) invalidResponse();
  return parsed;
}

function outputText(response: RecordValue) {
  const text: string[] = [];
  for (const output of response.output as unknown[]) {
    if (!record(output) || output.type !== "message") continue;
    if (output.role !== "assistant" || output.status !== "completed" || !Array.isArray(output.content)) invalidResponse();
    for (const part of output.content) {
      if (!record(part)) invalidResponse();
      if (part.type === "refusal") {
        throw new AiQuotationError("AI_REFUSAL", "No fue posible estimar esta solicitud con AI. Solicita la cotización al técnico.");
      }
      if (part.type === "output_text" && typeof part.text === "string") text.push(part.text);
    }
  }
  const result = text.join("\n").trim();
  if (!result || result.length > 150_000) invalidResponse();
  return result;
}

function getSources(response: RecordValue): Source[] {
  const references = new Map<string, AiQuotationReference>();
  let searched = false;
  function add(value: unknown) {
    if (!record(value) || typeof value.url !== "string" || references.size >= 160) return;
    try {
      const url = new URL(value.url);
      url.hash = "";
      for (const key of [...url.searchParams.keys()]) {
        if (/^(?:utm_|gclid$|fbclid$)/i.test(key)) url.searchParams.delete(key);
      }
      const title = typeof value.title === "string" && value.title.trim()
        ? value.title.replace(/[\r\n\t]/g, " ").trim().slice(0, 120) : url.hostname;
      const reference = { title, url: url.href };
      if (isAiQuotationReference(reference)) references.set(reference.url, reference);
    } catch { /* Una fuente inválida nunca se incorpora a la cotización. */ }
  }
  for (const output of response.output as unknown[]) {
    if (!record(output)) continue;
    if (output.type === "web_search_call" && output.status === "completed" && record(output.action)) {
      if (output.action.type === "search") searched = true;
      if (Array.isArray(output.action.sources)) output.action.sources.forEach(add);
    }
    if (output.type === "message" && Array.isArray(output.content)) {
      for (const part of output.content) {
        if (record(part) && Array.isArray(part.annotations)) {
          for (const annotation of part.annotations) {
            if (record(annotation) && annotation.type === "url_citation") add(annotation);
          }
        }
      }
    }
  }
  if (!searched || references.size === 0) {
    throw new AiQuotationError("AI_NO_WEB_EVIDENCE", "No se encontraron referencias web suficientes para estimar las reparaciones. Solicita la cotización al técnico.");
  }
  return [...references.values()].map((reference, index) => ({ id: `S${index + 1}`, ...reference }));
}

function amountInCents(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value > 9_999_999_999.99) return null;
  const cents = Math.round(value * 100);
  return Math.abs(value * 100 - cents) < 0.000001 ? cents : null;
}

function parseEstimate(text: string, request: LiveQuotationRequestPayload, sources: Source[], postalCode: string): AiQuotationItem[] {
  let value: unknown;
  try { value = JSON.parse(text); } catch { invalidResponse(); }
  if (!record(value) || value.currency !== "MXN" || value.workshopPostalCode !== postalCode ||
    !Array.isArray(value.items) || value.items.length !== request.repairs.length) invalidResponse();

  const items = new Map<string, AiQuotationItem>();
  const insufficient: string[] = [];
  const seen = new Set<string>();
  for (const item of value.items) {
    if (!record(item) || typeof item.repairTypeId !== "string" || seen.has(item.repairTypeId) ||
      !request.repairs.some(repair => repair.repairTypeId === item.repairTypeId) ||
      !["alta", "media", "baja"].includes(String(item.confidence)) ||
      typeof item.reason !== "string" || item.reason.trim().length === 0 || item.reason.length > 2_000 ||
      !Array.isArray(item.sourceIds) || item.sourceIds.length > 3 ||
      new Set(item.sourceIds).size !== item.sourceIds.length ||
      !item.sourceIds.every(id => typeof id === "string" && sources.some(source => source.id === id))) invalidResponse();
    seen.add(item.repairTypeId);
    if (item.status === "insufficient_information") {
      if (item.minimumAmount !== null || item.maximumAmount !== null) invalidResponse();
      insufficient.push(item.repairTypeId);
      continue;
    }
    const minimum = amountInCents(item.minimumAmount);
    const maximum = amountInCents(item.maximumAmount);
    if (item.status !== "estimated" || minimum === null || maximum === null || maximum < minimum || item.sourceIds.length === 0) invalidResponse();
    const references = item.sourceIds.map(id => {
      const source = sources.find(source => source.id === id)!;
      return { title: source.title, url: source.url };
    });
    const domains = new Set(references.map(reference => new URL(reference.url).hostname.replace(/^www\./, "")));
    const confidence = domains.size < 2 ? "baja" : item.confidence as AiQuotationItem["confidence"];
    items.set(item.repairTypeId, { repairTypeId: item.repairTypeId, minimumAmount: minimum / 100, maximumAmount: maximum / 100, confidence, references });
  }
  if (insufficient.length) {
    const names = request.repairs.filter(repair => insufficient.includes(repair.repairTypeId)).map(repair => repair.repairTypeName);
    throw new AiQuotationError("AI_INSUFFICIENT_INFORMATION", `No hay información suficiente para estimar: ${names.slice(0, 3).join(", ")}${names.length > 3 ? " y otras reparaciones" : ""}. Solicita la cotización completa al técnico.`);
  }
  return request.repairs.map(repair => items.get(repair.repairTypeId) ?? invalidResponse());
}

async function researchEstimate(request: LiveQuotationRequestPayload, config: Config): Promise<AiQuotationItem[]> {
  const signal = AbortSignal.timeout(timeoutMilliseconds);
  const input = getAiQuotationInput(request, config.postalCode);
  const research = await createResponse({
    instructions: aiQuotationResearchInstructions,
    input: JSON.stringify(input),
    tools: [{ type: "web_search", external_web_access: true, user_location: { type: "approximate", country: "MX", timezone: "America/Mexico_City" } }],
    tool_choice: "required",
    max_tool_calls: Math.min(24, Math.max(4, request.repairs.length * 2 + 2)),
    include: ["web_search_call.action.sources"],
    max_output_tokens: Math.min(24_000, Math.max(6_000, request.repairs.length * 500)),
  }, config, signal);
  const report = outputText(research);
  const sources = getSources(research);
  const structured = await createResponse({
    instructions: aiQuotationStructureInstructions,
    input: JSON.stringify({ request: input, report, sources }),
    text: { format: { type: "json_schema", name: "marcelfix_reception_estimate", strict: true,
      schema: getAiQuotationSchema(request.repairs.map(repair => repair.repairTypeId), sources.map(source => source.id), config.postalCode) } },
    max_output_tokens: Math.min(18_000, Math.max(4_000, request.repairs.length * 350)),
  }, config, signal);
  return parseEstimate(outputText(structured), request, sources, config.postalCode);
}

export async function getAiReceptionEstimate(request: LiveQuotationRequestPayload, requestTokenDigest: string) {
  const config = getAiQuotationConfig();
  const key = createHash("sha256").update(JSON.stringify({ requestTokenDigest, model: config.model, postalCode: config.postalCode })).digest("hex");
  const cached = estimates.get(key);
  if (cached && (cached.pending || cached.expiresAt > Date.now())) return cached.promise;
  for (const [id, value] of estimates) {
    if (!value.pending && value.expiresAt <= Date.now()) estimates.delete(id);
  }
  if (estimates.size >= maximumCacheEntries) {
    const completed = [...estimates].find(([, value]) => !value.pending);
    if (completed) estimates.delete(completed[0]);
    else throw new AiQuotationError("AI_BUSY", "Hay varias cotizaciones con AI en proceso. Inténtalo en unos momentos.");
  }
  const promise = researchEstimate(request, config).then(items => {
    const entry = estimates.get(key);
    if (entry?.promise === promise) entry.pending = false;
    return items;
  }, error => {
    if (estimates.get(key)?.promise === promise) estimates.delete(key);
    throw error;
  });
  estimates.set(key, { pending: true, expiresAt: Date.now() + cacheDuration, promise });
  return promise;
}
