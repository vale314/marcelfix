export type RepairedEquipmentFolio = {
  id: string;
  brand: string;
};

export type BrandRepairsRow = {
  brandKey: string;
  brandName: string;
  equipmentCount: number;
  percentage: number;
};

export type BrandRepairsSummary = {
  totalEquipment: number;
  rows: BrandRepairsRow[];
};

export type BrandRepairsResult =
  | { status: "success"; data: BrandRepairsSummary }
  | { status: "error"; message: string };

export function summarizeRepairedEquipmentByBrand(
  folios: Iterable<RepairedEquipmentFolio>,
): BrandRepairsSummary {
  const seenFolios = new Set<string>();
  const brands = new Map<
    string,
    { brandName: string; equipmentCount: number }
  >();

  for (const folio of folios) {
    if (seenFolios.has(folio.id)) {
      continue;
    }

    seenFolios.add(folio.id);

    const brandName =
      folio.brand.normalize("NFKC").replace(/\s+/g, " ").trim() || "Sin marca";
    const brandKey = brandName.toLocaleLowerCase("es-MX");
    const currentBrand = brands.get(brandKey);

    if (currentBrand) {
      currentBrand.equipmentCount += 1;
    } else {
      brands.set(brandKey, { brandName, equipmentCount: 1 });
    }
  }

  const totalEquipment = seenFolios.size;
  const rows = Array.from(brands, ([brandKey, brand]) => ({
    brandKey,
    ...brand,
    percentage: (brand.equipmentCount / totalEquipment) * 100,
  })).sort(
    (a, b) =>
      b.equipmentCount - a.equipmentCount ||
      a.brandName.localeCompare(b.brandName, "es-MX") ||
      a.brandKey.localeCompare(b.brandKey, "es-MX"),
  );

  return { totalEquipment, rows };
}
