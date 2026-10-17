export type EquipmentCatalogOption = { id: string; name: string };

export type SavedCatalogEquipment = {
  brand: EquipmentCatalogOption;
  model: EquipmentCatalogOption & { brandId: string };
  brandCreated: boolean;
  modelCreated: boolean;
};

export const CATALOG_NAME_MAX_LENGTH = 120;
export const CATALOG_PAGE_SIZE = 20;

export function isCatalogId(value: unknown): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function cleanCatalogName(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

export function getCatalogNameKey(value: string) {
  return cleanCatalogName(value).toLowerCase();
}

export function isCatalogName(value: unknown): value is string {
  return typeof value === "string" && cleanCatalogName(value).length > 0 &&
    cleanCatalogName(value).length <= CATALOG_NAME_MAX_LENGTH;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseSavedCatalogEquipment(value: unknown): SavedCatalogEquipment | null {
  if (!isRecord(value) || !isRecord(value.brand) || !isRecord(value.model)) return null;
  const brand = value.brand;
  const model = value.model;
  if (!isCatalogId(brand.id) || !isCatalogName(brand.name) ||
    !isCatalogId(model.id) || !isCatalogName(model.name) || model.brandId !== brand.id ||
    typeof value.brandCreated !== "boolean" || typeof value.modelCreated !== "boolean") return null;
  return {
    brand: { id: brand.id, name: brand.name },
    model: { id: model.id, name: model.name, brandId: brand.id },
    brandCreated: value.brandCreated,
    modelCreated: value.modelCreated,
  };
}
