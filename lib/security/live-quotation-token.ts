import {
  hasFrozenPrices,
  type FrozenPrices,
} from "@/features/quotations/server/commercial-prices";
import "server-only";

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
} from "node:crypto";

import {
  LIVE_QUOTATION_PROTOCOL_VERSION,
  type LiveQuotationClosurePayload,
  type LiveQuotationEquipment,
  type LiveQuotationRepair,
  type LiveQuotationRequestPayload,
  type LiveQuotationResponseItem,
  type LiveQuotationResponsePayload,
} from "@/features/quotations/lib/live-quotation-protocol";

import { isAiQuotationReference, type AiQuotationItem } from "@/features/quotations/lib/reception-quotation";

type LiveQuotationTokenKind = "request" | "response" | "closure" | "ai-reception";

const tokenVersion = "q1";
const initializationVectorLength = 12;
const authenticationTagLength = 16;
const maximumTokenLength = 200_000;

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const digestPattern = /^[a-f0-9]{64}$/i;
const base64UrlPattern = /^[A-Za-z0-9_-]+$/;

function getTokenSecret() {
  const secret = process.env.MARCELFIX_ACCESS_CODE_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      "MARCELFIX_ACCESS_CODE_SECRET no está configurado correctamente.",
    );
  }

  return secret;
}

function getEncryptionKey() {
  return createHmac("sha256", getTokenSecret())
    .update("marcelfix:live-quotation:encryption-key:v1")
    .digest();
}

function getAssociatedData(kind: LiveQuotationTokenKind) {
  return Buffer.from(
    `marcelfix:live-quotation:${kind}:v${LIVE_QUOTATION_PROTOCOL_VERSION}`,
    "utf8",
  );
}

function createEncryptedToken<T>(kind: LiveQuotationTokenKind, payload: T) {
  const initializationVector = randomBytes(initializationVectorLength);

  const cipher = createCipheriv(
    "aes-256-gcm",
    getEncryptionKey(),
    initializationVector,
  );

  cipher.setAAD(getAssociatedData(kind));

  const encryptedPayload = Buffer.concat([
    cipher.update(JSON.stringify(payload), "utf8"),
    cipher.final(),
  ]);

  const authenticationTag = cipher.getAuthTag();

  return [
    tokenVersion,
    initializationVector.toString("base64url"),
    encryptedPayload.toString("base64url"),
    authenticationTag.toString("base64url"),
  ].join(".");
}

function verifyEncryptedToken<T>(
  token: string,
  kind: LiveQuotationTokenKind,
  validator: (value: unknown) => value is T,
): T | null {
  if (!token || token.length > maximumTokenLength) {
    return null;
  }

  const [
    providedVersion,
    encodedInitializationVector,
    encodedPayload,
    encodedAuthenticationTag,
    ...extraParts
  ] = token.split(".");

  if (
    providedVersion !== tokenVersion ||
    !encodedInitializationVector ||
    !encodedPayload ||
    !encodedAuthenticationTag ||
    extraParts.length > 0 ||
    !base64UrlPattern.test(encodedInitializationVector) ||
    !base64UrlPattern.test(encodedPayload) ||
    !base64UrlPattern.test(encodedAuthenticationTag)
  ) {
    return null;
  }

  try {
    const initializationVector = Buffer.from(
      encodedInitializationVector,
      "base64url",
    );

    const encryptedPayload = Buffer.from(encodedPayload, "base64url");

    const authenticationTag = Buffer.from(
      encodedAuthenticationTag,
      "base64url",
    );

    if (
      initializationVector.length !== initializationVectorLength ||
      authenticationTag.length !== authenticationTagLength ||
      encryptedPayload.length === 0
    ) {
      return null;
    }

    const decipher = createDecipheriv(
      "aes-256-gcm",
      getEncryptionKey(),
      initializationVector,
    );

    decipher.setAAD(getAssociatedData(kind));
    decipher.setAuthTag(authenticationTag);

    const decryptedPayload = Buffer.concat([
      decipher.update(encryptedPayload),
      decipher.final(),
    ]);

    const parsedPayload: unknown = JSON.parse(
      decryptedPayload.toString("utf8"),
    );

    return validator(parsedPayload) ? parsedPayload : null;
  } catch {
    return null;
  }
}

export function createLiveQuotationRequestToken(
  payload: LiveQuotationRequestPayload,
) {
  if (!isLiveQuotationRequestPayload(payload)) {
    throw new Error(
      "La solicitud de cotización no contiene información válida.",
    );
  }

  return createEncryptedToken("request", payload);
}

export function verifyLiveQuotationRequestToken(token: string) {
  return verifyEncryptedToken(token, "request", isLiveQuotationRequestPayload);
}

type PricedResponse = LiveQuotationResponsePayload & { prices: FrozenPrices };
export function createLiveQuotationResponseToken(payload: PricedResponse) {
  if (!isLiveQuotationResponsePayload(payload)) {
    throw new Error("La respuesta de cotización no contiene información válida.");
  }

  return createEncryptedToken("response", payload);
}

export function verifyLiveQuotationResponseToken(token: string) {
  return verifyEncryptedToken(
    token,
    "response",
    isLiveQuotationResponsePayload,
  );
}

export function createLiveQuotationClosureToken(
  payload: LiveQuotationClosurePayload,
) {
  if (!isLiveQuotationClosurePayload(payload)) {
    throw new Error("El cierre de cotización no contiene información válida.");
  }

  return createEncryptedToken("closure", payload);
}

export function verifyLiveQuotationClosureToken(token: string) {
  return verifyEncryptedToken(token, "closure", isLiveQuotationClosurePayload);
}

export function getLiveQuotationTokenDigest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

// El plazo para completar la recepción es independiente de la espera en vivo.
// Se cuenta desde la solicitud original: repetir una validación no lo renueva.
const receptionDuration = 2 * 60 * 60 * 1_000;

export function verifyReceptionRequestToken(token: string) {
  const request = verifyEncryptedToken(token, "request", (value): value is LiveQuotationRequestPayload =>
    isLiveQuotationRequestPayload(value, 0));
  if (!request) return null;
  const createdAt = Date.parse(request.createdAt);
  if (createdAt > Date.now() || request.expiresAt <= createdAt ||
    createdAt + receptionDuration <= Date.now()) return null;
  return request;
}

export function verifyReceptionTechnicalQuotation(requestToken: string, responseToken: string) {
  const request = verifyReceptionRequestToken(requestToken);
  const response = verifyEncryptedToken(
    responseToken,
    "response",
    (value): value is PricedResponse => isLiveQuotationResponsePayload(value, 0),
  );
  if (!request || !response || response.requestId !== request.requestId ||
    response.branchId !== request.branchId ||
    response.requestTokenDigest !== getLiveQuotationTokenDigest(requestToken) ||
    response.expiresAt !== request.expiresAt ||
    Date.parse(response.quotedAt) < Date.parse(request.createdAt) ||
    Date.parse(response.quotedAt) >= request.expiresAt ||
    Date.parse(response.quotedAt) > Date.now() ||
    response.items.length !== request.repairs.length ||
    !request.repairs.every(repair => response.items.some(item => item.repairTypeId === repair.repairTypeId))) return null;
  return { request, response };
}

type AiReceptionPayload = {
  version: 1;
  requestId: string;
  branchId: string;
  requestTokenDigest: string;
  quotedAt: string;
  expiresAt: number;
  prices: FrozenPrices;
  items: AiQuotationItem[];
};

function isAiReceptionPayload(value: unknown): value is AiReceptionPayload {
  if (
    !isRecord(value) ||
    value.version !== 1 ||
    !isUuid(value.requestId) ||
    !isUuid(value.branchId) ||
    typeof value.requestTokenDigest !== "string" ||
    !digestPattern.test(value.requestTokenDigest) ||
    !isIsoDate(value.quotedAt) ||
    !isFutureExpiration(value.expiresAt) ||
    !Array.isArray(value.items) ||
    value.items.length < 1 ||
    value.items.length > 40 ||
    !hasFrozenPrices(value.prices, value.items, true)
  )
    return false;
  return new Set(value.items.map(item => isRecord(item) ? item.repairTypeId : null)).size === value.items.length &&
    value.items.every(item => isRecord(item) && isUuid(item.repairTypeId) &&
      isCurrencyAmount(item.minimumAmount) && isCurrencyAmount(item.maximumAmount) &&
      item.maximumAmount > 0 && item.maximumAmount >= item.minimumAmount &&
      (item.confidence === "alta" || item.confidence === "media" || item.confidence === "baja") &&
      (item.references === undefined || (Array.isArray(item.references) && item.references.length <= 3 && item.references.every(isAiQuotationReference))));
}

// Solo el proveedor del servidor podrá emitir estos importes; nunca se aceptan
// rangos enviados directamente por el formulario del navegador.
export function createAiReceptionQuotationToken(
  requestToken: string,
  items: AiQuotationItem[],
  prices: FrozenPrices,
) {
  const request = verifyReceptionRequestToken(requestToken);
  if (!request || request.expiresAt > Date.now())
    throw new Error("La espera del técnico no ha terminado o la recepción expiró.");
  const payload: AiReceptionPayload = {
    version: 1,
    requestId: request.requestId,
    branchId: request.branchId,
    requestTokenDigest: getLiveQuotationTokenDigest(requestToken),
    quotedAt: new Date().toISOString(),
    expiresAt: Date.parse(request.createdAt) + receptionDuration,
    items,
    prices,
  };
  if (
    !isAiReceptionPayload(payload) ||
    items.length !== request.repairs.length ||
    !request.repairs.every((repair) =>
      items.some((item) => item.repairTypeId === repair.repairTypeId),
    )
  ) {
    throw new Error(
      "La estimación no contiene rangos válidos para todas las reparaciones.",
    );
  }
  return { payload, token: createEncryptedToken("ai-reception", payload) };
}

export function verifyAiReceptionQuotationToken(token: string, requestToken: string) {
  const request = verifyReceptionRequestToken(requestToken);
  const estimate = verifyEncryptedToken(token, "ai-reception", isAiReceptionPayload);
  if (!request || !estimate || estimate.requestId !== request.requestId ||
    estimate.branchId !== request.branchId ||
    estimate.requestTokenDigest !== getLiveQuotationTokenDigest(requestToken) ||
    estimate.expiresAt !== Date.parse(request.createdAt) + receptionDuration ||
    Date.parse(estimate.quotedAt) < request.expiresAt || Date.parse(estimate.quotedAt) > Date.now() ||
    estimate.items.length !== request.repairs.length ||
    !request.repairs.every(repair => estimate.items.some(item => item.repairTypeId === repair.repairTypeId))) return null;
  return { request, estimate };
}

function isLiveQuotationRequestPayload(
  value: unknown,
  minimumExpiration = Date.now(),
): value is LiveQuotationRequestPayload {
  if (!isRecord(value)) {
    return false;
  }

  const repairs = value.repairs;

  return (
    value.version === LIVE_QUOTATION_PROTOCOL_VERSION &&
    isUuid(value.requestId) &&
    isUuid(value.branchId) &&
    isNonEmptyString(value.branchName, 150) &&
    isLiveQuotationEquipment(value.equipment) &&
    Array.isArray(repairs) &&
    repairs.length > 0 &&
    repairs.length <= 40 &&
    repairs.every(isLiveQuotationRepair) &&
    hasUniqueRepairTypeIds(repairs) &&
    isIsoDate(value.createdAt) &&
    isFutureExpiration(value.expiresAt, minimumExpiration)
  );
}

function isLiveQuotationEquipment(
  value: unknown,
): value is LiveQuotationEquipment {
  if (!isRecord(value)) {
    return false;
  }

  return (
    (value.catalogModelId === undefined || isUuid(value.catalogModelId)) &&
    isNonEmptyString(value.brand, 120) &&
    isNonEmptyString(value.model, 120) &&
    isOptionalString(value.modelNumber, 120) &&
    isOptionalString(value.capacity, 80) &&
    isOptionalString(value.color, 80) &&
    isValidImei(value.imei) &&
    isOptionalString(value.serialNumber, 150) &&
    isNonEmptyString(value.generalDescription, 1_000)
  );
}

function isLiveQuotationRepair(value: unknown): value is LiveQuotationRepair {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isUuid(value.repairTypeId) &&
    isNonEmptyString(value.categoryName, 120) &&
    isNonEmptyString(value.repairTypeName, 150) &&
    isNonEmptyString(value.problemDescription, 1_000)
  );
}

function hasUniqueRepairTypeIds(repairs: LiveQuotationRepair[]) {
  return (
    new Set(repairs.map((repair) => repair.repairTypeId)).size ===
    repairs.length
  );
}

function isLiveQuotationResponsePayload(
  value: unknown,
  minimumExpiration = Date.now(),
): value is PricedResponse {
  if (!isRecord(value)) {
    return false;
  }

  const items = value.items;

  return (
    value.version === LIVE_QUOTATION_PROTOCOL_VERSION &&
    isUuid(value.requestId) &&
    isUuid(value.branchId) &&
    typeof value.requestTokenDigest === "string" &&
    digestPattern.test(value.requestTokenDigest) &&
    isUuid(value.technicianId) &&
    isNonEmptyString(value.technicianName, 150) &&
    Array.isArray(items) &&
    items.length > 0 &&
    items.length <= 40 &&
    items.every(isLiveQuotationResponseItem) &&
    hasUniqueResponseRepairTypeIds(items) &&
    hasFrozenPrices(value.prices, items, false) &&
    isIsoDate(value.quotedAt) &&
    isFutureExpiration(value.expiresAt, minimumExpiration)
  );
}

function isLiveQuotationResponseItem(
  value: unknown,
): value is LiveQuotationResponseItem {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isUuid(value.repairTypeId) &&
    isCurrencyAmount(value.partsAmount) &&
    isCurrencyAmount(value.laborAmount) &&
    value.partsAmount + value.laborAmount > 0
  );
}

function hasUniqueResponseRepairTypeIds(items: LiveQuotationResponseItem[]) {
  return new Set(items.map((item) => item.repairTypeId)).size === items.length;
}

function isLiveQuotationClosurePayload(
  value: unknown,
): value is LiveQuotationClosurePayload {
  if (!isRecord(value)) {
    return false;
  }

  return (
    value.version === LIVE_QUOTATION_PROTOCOL_VERSION &&
    isUuid(value.requestId) &&
    isUuid(value.branchId) &&
    typeof value.requestTokenDigest === "string" &&
    digestPattern.test(value.requestTokenDigest) &&
    (value.reason === "cancelled" ||
      value.reason === "customer_rejected" ||
      value.reason === "accepted") &&
    isIsoDate(value.closedAt) &&
    isFutureExpiration(value.expiresAt)
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" && uuidPattern.test(value);
}

function isNonEmptyString(
  value: unknown,
  maximumLength: number,
): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= maximumLength
  );
}

function isOptionalString(
  value: unknown,
  maximumLength: number,
): value is string {
  return typeof value === "string" && value.length <= maximumLength;
}

function isValidImei(value: unknown): value is string {
  return typeof value === "string" && (value === "" || /^\d{15}$/.test(value));
}

function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function isFutureExpiration(value: unknown, minimum = Date.now()): value is number {
  return (
    typeof value === "number" && Number.isInteger(value) && value > minimum
  );
}

function isCurrencyAmount(value: unknown): value is number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 9_999_999_999.99
  ) {
    return false;
  }

  const amountInCents = value * 100;

  return Math.abs(amountInCents - Math.round(amountInCents)) < 0.000001;
}
