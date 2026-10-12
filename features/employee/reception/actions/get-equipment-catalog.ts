"use server";

import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";

import { getEmployeeSessionBranch } from "@/features/employee/auth/queries/get-employee-session-branch";

export type EquipmentCatalogPage = {
  options: string[];
  page: number;
  total: number;
  hasNext: boolean;
};

export type EquipmentCatalogResult =
  | {
      status: "success";
      data: EquipmentCatalogPage;
    }
  | {
      status: "error";
      message: string;
      retryAfterSeconds: number | null;
    }
  | {
      status: "waiting";
      retryAfterSeconds: number;
    };

type CatalogEndpoint = "manufacturers/" | "devices/by-manufacturer/";
type CatalogCollection = "manufacturers" | "devices";

const BRANDS_CACHE_TTL_SECONDS = 30 * 24 * 60 * 60;
const MODELS_CACHE_TTL_SECONDS = 30 * 24 * 60 * 60;
const MIN_REQUEST_INTERVAL_MS = 15_000;

const pendingCatalogPages = new Map<string, Promise<EquipmentCatalogPage>>();
const nextCatalogRequestAt = new Map<string, number>();

class CatalogWait extends Error {
  readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds: number) {
    super("La siguiente consulta del catálogo todavía debe esperar.");

    this.name = "CatalogWait";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

class CatalogError extends Error {
  readonly retryAfterSeconds: number | null;

  constructor(message: string, retryAfterSeconds: number | null = null) {
    super(message);

    this.name = "CatalogError";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

function failure(
  message: string,
  retryAfterSeconds: number | null = null,
): EquipmentCatalogResult {
  return {
    status: "error",
    message,
    retryAfterSeconds,
  };
}

function isValidPage(page: number) {
  return Number.isSafeInteger(page) && page >= 1;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeBrand(value: string) {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

function getBrandName(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }

  if (isRecord(value) && typeof value.name === "string" && value.name.trim()) {
    return value.name.trim();
  }

  return null;
}

function parseCatalogPage(
  value: unknown,
  collection: CatalogCollection,
  requestedPage: number,
  expectedBrand: string | null = null,
): EquipmentCatalogPage {
  const invalidResponse =
    "El catálogo devolvió una respuesta inválida. Puedes agregar los datos manualmente.";

  if (!isRecord(value)) {
    throw new CatalogError(invalidResponse);
  }

  const items = value[collection];
  const total = value.total;
  const hasNext = value.has_next;

  if (
    !Array.isArray(items) ||
    value.page !== requestedPage ||
    typeof total !== "number" ||
    !Number.isSafeInteger(total) ||
    total < 0 ||
    typeof hasNext !== "boolean"
  ) {
    throw new CatalogError(invalidResponse);
  }

  const rows: unknown[] = items;
  const names: string[] = [];
  const responseBrand = getBrandName(value.manufacturer);

  const wrongBrandResponse =
    "El catálogo devolvió modelos que no corresponden a la marca seleccionada. Puedes agregar los datos manualmente.";

  if (
    expectedBrand &&
    responseBrand &&
    normalizeBrand(responseBrand) !== normalizeBrand(expectedBrand)
  ) {
    throw new CatalogError(wrongBrandResponse);
  }

  for (const item of rows) {
    if (
      !isRecord(item) ||
      typeof item.name !== "string" ||
      item.name.trim().length === 0
    ) {
      throw new CatalogError(invalidResponse);
    }

    if (expectedBrand) {
      const itemBrand =
        getBrandName(item.manufacturer) ??
        getBrandName(item.brand) ??
        getBrandName(item.manufacturer_name) ??
        getBrandName(item.brand_name) ??
        responseBrand;

      if (!itemBrand) {
        throw new CatalogError(invalidResponse);
      }

      if (normalizeBrand(itemBrand) !== normalizeBrand(expectedBrand)) {
        throw new CatalogError(wrongBrandResponse);
      }
    }

    names.push(item.name.trim());
  }

  if (hasNext && names.length === 0) {
    throw new CatalogError(invalidResponse);
  }

  return {
    options: [...new Set(names)],
    page: requestedPage,
    total,
    hasNext,
  };
}

function getRetryAfterSeconds(value: string | null) {
  if (!value) {
    return 60;
  }

  const seconds = Number(value);

  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.max(1, Math.ceil(seconds));
  }

  const retryAt = Date.parse(value);

  if (Number.isFinite(retryAt)) {
    return Math.max(1, Math.ceil((retryAt - Date.now()) / 1_000));
  }

  return 60;
}

function reserveCatalogRequest(apiKey: string) {
  const account = createHash("sha256").update(apiKey).digest("hex");
  const now = Date.now();
  const nextAllowedAt = nextCatalogRequestAt.get(account) ?? 0;

  if (nextAllowedAt > now) {
    throw new CatalogWait(Math.ceil((nextAllowedAt - now) / 1_000));
  }

  nextCatalogRequestAt.set(account, now + MIN_REQUEST_INTERVAL_MS);

  return account;
}

async function fetchCatalogPage(
  endpoint: CatalogEndpoint,
  collection: CatalogCollection,
  page: number,
  apiKey: string,
  filters: Record<string, string> = {},
): Promise<EquipmentCatalogPage> {
  // La pausa se aplica cuando Next necesita descargar una página.
  const account = reserveCatalogRequest(apiKey);
  const url = new URL("https://api.mobileapi.dev/" + endpoint);

  url.searchParams.set("page", String(page));
  url.searchParams.set("limit", "50");

  for (const [name, value] of Object.entries(filters)) {
    url.searchParams.set(name, value);
  }

  const response = await fetch(url, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: "Token " + apiKey,
    },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(12_000),
  });

  if (response.status === 401 || response.status === 403) {
    throw new CatalogError(
      "No fue posible acceder al catálogo de equipos. Puedes agregar los datos manualmente.",
    );
  }

  if (response.status === 429) {
    const retryAfterSeconds = getRetryAfterSeconds(
      response.headers.get("retry-after"),
    );

    nextCatalogRequestAt.set(
      account,
      Math.max(
        nextCatalogRequestAt.get(account) ?? 0,
        Date.now() + retryAfterSeconds * 1_000,
      ),
    );

    throw new CatalogError(
      "El catálogo alcanzó su límite de consultas. Las opciones cargadas se conservan; espera antes de reintentar.",
      retryAfterSeconds,
    );
  }

  if (response.status === 204) {
    return {
      options: [],
      page,
      total: 0,
      hasNext: false,
    };
  }

  if (!response.ok) {
    throw new CatalogError(
      "El catálogo no pudo atender la consulta. Inténtalo nuevamente o agrega los datos manualmente.",
    );
  }

  let data: unknown;

  try {
    data = await response.json();
  } catch {
    throw new CatalogError(
      "El catálogo devolvió una respuesta inválida. Puedes agregar los datos manualmente.",
    );
  }

  return parseCatalogPage(
    data,
    collection,
    page,
    collection === "devices" ? (filters.manufacturer ?? null) : null,
  );
}

async function readSharedPage(
  key: string,
  readPage: () => Promise<EquipmentCatalogPage>,
): Promise<EquipmentCatalogPage> {
  const pending = pendingCatalogPages.get(key);

  if (pending) {
    return pending;
  }

  const request = readPage();
  pendingCatalogPages.set(key, request);

  try {
    return await request;
  } finally {
    pendingCatalogPages.delete(key);
  }
}

async function getCachedBrandsPage(
  page: number,
  apiKey: string,
): Promise<EquipmentCatalogPage> {
  const accountFingerprint = createHash("sha256").update(apiKey).digest("hex");

  const readPage = unstable_cache(
    async () =>
      fetchCatalogPage("manufacturers/", "manufacturers", page, apiKey),
    ["marcelfix:equipment-brands:v1", accountFingerprint, String(page)],
    {
      revalidate: BRANDS_CACHE_TTL_SECONDS,
    },
  );

  return readSharedPage(
    JSON.stringify(["brands", accountFingerprint, page]),
    readPage,
  );
}

async function getCachedModelsPage(
  brand: string,
  page: number,
  apiKey: string,
): Promise<EquipmentCatalogPage> {
  const accountFingerprint = createHash("sha256").update(apiKey).digest("hex");
  const brandKey = normalizeBrand(brand);

  const readPage = unstable_cache(
    async () =>
      fetchCatalogPage("devices/by-manufacturer/", "devices", page, apiKey, {
        manufacturer: brand,
      }),
    [
      "marcelfix:equipment-models-by-brand:v1",
      accountFingerprint,
      brandKey,
      String(page),
    ],
    {
      revalidate: MODELS_CACHE_TTL_SECONDS,
    },
  );

  return readSharedPage(
    JSON.stringify(["models", accountFingerprint, brandKey, page]),
    readPage,
  );
}

async function requestCatalogPage(
  page: number,
  brand: string | null = null,
): Promise<EquipmentCatalogResult> {
  try {
    const branch = await getEmployeeSessionBranch();

    if (!branch) {
      return failure(
        "La sesión de la sucursal ya no es válida. Vuelve a iniciar sesión.",
      );
    }

    const apiKey = process.env.MOBILEAPI_API_KEY?.trim();

    if (!apiKey) {
      return failure(
        "El catálogo de equipos no está configurado. Puedes agregar los datos manualmente.",
      );
    }

    const data =
      brand === null
        ? await getCachedBrandsPage(page, apiKey)
        : await getCachedModelsPage(brand, page, apiKey);

    return {
      status: "success",
      data,
    };
  } catch (error) {
    if (error instanceof CatalogWait) {
      return {
        status: "waiting",
        retryAfterSeconds: error.retryAfterSeconds,
      };
    }

    if (error instanceof CatalogError) {
      return failure(error.message, error.retryAfterSeconds);
    }

    return failure(
      "No fue posible conectar con el catálogo de equipos. Inténtalo nuevamente o agrega los datos manualmente.",
    );
  }
}

export async function getEquipmentBrands(
  page = 1,
): Promise<EquipmentCatalogResult> {
  if (!isValidPage(page)) {
    return failure("La página solicitada no es válida.");
  }

  return requestCatalogPage(page);
}

export async function getEquipmentModels(
  brand: string,
  page = 1,
): Promise<EquipmentCatalogResult> {
  if (typeof brand !== "string" || !brand.trim() || brand.trim().length > 120) {
    return failure("Selecciona una marca válida.");
  }

  if (!isValidPage(page)) {
    return failure("La página solicitada no es válida.");
  }

  return requestCatalogPage(page, brand.trim().replace(/\s+/g, " "));
}
