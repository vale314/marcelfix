"use client";

import { useCallback, useEffect, useState } from "react";

import {
  getEquipmentBrands, getEquipmentModels,
  type EquipmentCatalogPage, type EquipmentCatalogResult,
} from "@/features/employee/reception/actions/get-equipment-catalog";
import { cleanCatalogName, isCatalogId } from "@/features/equipment-catalog/lib/equipment-catalog";

export type EquipmentCatalogSection = EquipmentCatalogPage & {
  isLoading: boolean;
  error: string | null;
  loadMore: () => void;
  retry: () => void;
  refresh: () => void;
};

export type EquipmentCatalog = {
  brands: EquipmentCatalogSection;
  models: EquipmentCatalogSection;
  refresh: () => void;
};

export type EquipmentCatalogLoaders = {
  getBrands: typeof getEquipmentBrands;
  getModels: typeof getEquipmentModels;
};
const defaultLoaders: EquipmentCatalogLoaders = { getBrands: getEquipmentBrands, getModels: getEquipmentModels };

type SectionState = EquipmentCatalogPage & { key: string; error: string | null };
const emptyPage: EquipmentCatalogPage = { options: [], page: 0, total: 0, hasNext: false };

function useCatalogSection(collection: "brands" | "models", brandId: string, query: string, enabled: boolean, loaders: EquipmentCatalogLoaders): EquipmentCatalogSection {
  const [result, setResult] = useState<SectionState | null>(null);
  const [requestedPage, setRequestedPage] = useState({ key: "", page: 1 });
  const [revision, setRevision] = useState(0);
  const search = cleanCatalogName(query);
  const key = JSON.stringify([collection, brandId, search, revision]);
  const page = requestedPage.key === key ? requestedPage.page : 1;
  const available = collection === "brands" || isCatalogId(brandId);
  const current = available && result?.key === key ? result : null;
  const isLoading = enabled && available && (!current || current.page !== page);

  useEffect(() => {
    if (!enabled || !available) return;
    let cancelled = false;
    async function load() {
      let response: EquipmentCatalogResult;
      try {
        response = collection === "brands" ? await loaders.getBrands(search, page) : await loaders.getModels(brandId, search, page);
      } catch {
        response = { status: "error", message: "No fue posible consultar el catálogo. Inténtalo nuevamente." };
      }
      if (cancelled) return;
      setResult(previous => {
        const stored = previous?.key === key ? previous : null;
        if (response.status === "error") return { ...(stored ?? emptyPage), key, page, error: response.message };
        const options = page === 1 ? response.data.options : [...(stored?.options ?? []), ...response.data.options];
        return { ...response.data, options: [...new Map(options.map(option => [option.id, option])).values()], key, error: null };
      });
    }
    const timer = window.setTimeout(() => { void load(); }, 250);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [enabled, available, collection, brandId, search, page, key, loaders]);

  const refresh = useCallback(() => setRevision(previous => previous + 1), []);
  return {
    ...(current ?? emptyPage), isLoading, error: current?.error ?? null,
    loadMore: () => {
      if (current?.hasNext && !isLoading && !current.error) setRequestedPage({ key, page: page + 1 });
    },
    retry: refresh, refresh,
  };
}

export function useEquipmentCatalog({ brandId = "", brandQuery = "", modelQuery = "", enabled = true }: {
  brandId?: string; brandQuery?: string; modelQuery?: string; enabled?: boolean;
}, loaders: EquipmentCatalogLoaders = defaultLoaders): EquipmentCatalog {
  const brands = useCatalogSection("brands", "", brandQuery, enabled, loaders);
  const models = useCatalogSection("models", brandId, modelQuery, enabled, loaders);
  const refreshBrands = brands.refresh;
  const refreshModels = models.refresh;
  const refresh = useCallback(() => {
    refreshBrands();
    refreshModels();
  }, [refreshBrands, refreshModels]);
  return { brands, models, refresh };
}
