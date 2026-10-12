"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  getEquipmentBrands,
  getEquipmentModels,
  type EquipmentCatalogPage,
  type EquipmentCatalogResult,
} from "@/features/employee/reception/actions/get-equipment-catalog";

export type EquipmentCatalogSection = EquipmentCatalogPage & {
  loadedCount: number;
  isLoading: boolean;
  error: string | null;
  loadMore: () => void;
  retry: () => void;
};

export type EquipmentCatalog = {
  brands: EquipmentCatalogSection;
  models: EquipmentCatalogSection;
  retryAfterSeconds: number;
  modelSearchNeedsMoreCharacters: boolean;
};

type CatalogEntry = EquipmentCatalogPage & {
  isLoading: boolean;
  error: string | null;
  retryAt: number;
  resumeAutomatically: boolean;
};

type UseEquipmentCatalogOptions = {
  brand: string;
  brandQuery?: string;
  modelQuery?: string;
  enabled?: boolean;
};

const BRANDS_KEY = "brands";

const EMPTY_ENTRY: CatalogEntry = {
  options: [],
  page: 0,
  total: 0,
  hasNext: false,
  isLoading: false,
  error: null,
  retryAt: 0,
  resumeAutomatically: false,
};

function normalizeFilter(value: string) {
  return value
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function filterOptions(options: string[], query: string) {
  const filter = normalizeFilter(query);

  return filter
    ? options.filter((option) => normalizeFilter(option).includes(filter))
    : options;
}

function getModelsKey(brand: string) {
  return `models:${JSON.stringify(brand.toLowerCase())}`;
}

export function useEquipmentCatalog({
  brand,
  brandQuery = "",
  modelQuery = "",
  enabled = true,
}: UseEquipmentCatalogOptions): EquipmentCatalog {
  const [entries, setEntries] = useState<Map<string, CatalogEntry>>(
    () => new Map(),
  );
  const [clock, setClock] = useState(0);

  const inFlight = useRef(new Set<string>());
  const retryTimes = useRef(new Map<string, number>());

  const selectedBrand = brand.trim().replace(/\s+/g, " ");
  const modelsKey = getModelsKey(selectedBrand);

  const brandEntry = entries.get(BRANDS_KEY) ?? EMPTY_ENTRY;
  const modelEntry = selectedBrand
    ? (entries.get(modelsKey) ?? EMPTY_ENTRY)
    : EMPTY_ENTRY;

  const needsTimer = Math.max(brandEntry.retryAt, modelEntry.retryAt) > clock;

  const startRequest = useCallback(
    (key: string, manufacturer: string | null, page: number) => {
      if (
        inFlight.current.has(key) ||
        Date.now() < (retryTimes.current.get(key) ?? 0)
      ) {
        return false;
      }

      inFlight.current.add(key);

      async function fetchPage() {
        let result: EquipmentCatalogResult;

        try {
          result =
            manufacturer === null
              ? await getEquipmentBrands(page)
              : await getEquipmentModels(manufacturer, page);
        } catch {
          result = {
            status: "error",
            message:
              "No fue posible cargar las opciones. Inténtalo nuevamente o agrega los datos manualmente.",
            retryAfterSeconds: null,
          };
        }

        inFlight.current.delete(key);

        const now = Date.now();
        const retryAt =
          result.status !== "success" && result.retryAfterSeconds !== null
            ? now + result.retryAfterSeconds * 1_000
            : 0;

        if (retryAt > 0) {
          retryTimes.current.set(key, retryAt);
        } else {
          retryTimes.current.delete(key);
        }

        setClock(now);

        setEntries((previous) => {
          const current = previous.get(key) ?? EMPTY_ENTRY;
          const next = new Map(previous);

          if (result.status === "waiting") {
            next.set(key, {
              ...current,
              isLoading: false,
              retryAt,
              resumeAutomatically: true,
            });
          } else if (result.status === "error") {
            next.set(key, {
              ...current,
              isLoading: false,
              error: result.message,
              retryAt,
              resumeAutomatically: false,
            });
          } else {
            next.set(key, {
              ...result.data,
              options: [
                ...new Set([...current.options, ...result.data.options]),
              ],
              isLoading: false,
              error: null,
              retryAt: 0,
              resumeAutomatically: false,
            });
          }

          return next;
        });
      }

      void fetchPage();

      return true;
    },
    [],
  );

  useEffect(() => {
    if (!enabled || !needsTimer) {
      return;
    }

    const timer = window.setInterval(() => {
      setClock(Date.now());
    }, 1_000);

    return () => window.clearInterval(timer);
  }, [enabled, needsTimer]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    function resumePage(key: string, manufacturer: string | null) {
      const entry = entries.get(key);

      if (entry?.isLoading || (entry && entry.retryAt > clock)) {
        return;
      }

      if (
        !entry ||
        entry.resumeAutomatically ||
        (!entry.error && (entry.page === 0 || entry.hasNext))
      ) {
        startRequest(key, manufacturer, (entry?.page ?? 0) + 1);
      }
    }

    // Las páginas guardadas se leen sin esperar. El servidor regula
    // únicamente las descargas que todavía faltan en la caché.
    resumePage(BRANDS_KEY, null);

    if (selectedBrand) {
      resumePage(modelsKey, selectedBrand);
    }
  }, [enabled, entries, selectedBrand, modelsKey, clock, startRequest]);

  function requestNextPage(
    key: string,
    manufacturer: string | null,
    retry: boolean,
  ) {
    const entry = entries.get(key);

    if (!enabled || !entry || entry.isLoading) {
      return;
    }

    if (retry ? !entry.error : entry.error || !entry.hasNext) {
      return;
    }

    if (!startRequest(key, manufacturer, entry.page + 1)) {
      return;
    }

    setEntries((previous) => {
      const current = previous.get(key) ?? EMPTY_ENTRY;
      const next = new Map(previous);

      next.set(key, {
        ...current,
        isLoading: true,
        retryAt: 0,
        resumeAutomatically: false,
      });

      return next;
    });
  }

  const brands: EquipmentCatalogSection = {
    ...brandEntry,
    options: filterOptions(brandEntry.options, brandQuery),
    loadedCount: brandEntry.options.length,
    isLoading:
      enabled &&
      (brandEntry.isLoading ||
        brandEntry.resumeAutomatically ||
        (!brandEntry.error && (brandEntry.page === 0 || brandEntry.hasNext))),
    loadMore: () => requestNextPage(BRANDS_KEY, null, false),
    retry: () => requestNextPage(BRANDS_KEY, null, true),
  };

  const models: EquipmentCatalogSection = {
    ...modelEntry,
    options: filterOptions(modelEntry.options, modelQuery),
    loadedCount: modelEntry.options.length,
    isLoading:
      enabled &&
      Boolean(selectedBrand) &&
      (modelEntry.isLoading ||
        modelEntry.resumeAutomatically ||
        (!modelEntry.error && (modelEntry.page === 0 || modelEntry.hasNext))),
    loadMore: () => {
      if (selectedBrand) {
        requestNextPage(modelsKey, selectedBrand, false);
      }
    },
    retry: () => {
      if (selectedBrand) {
        requestNextPage(modelsKey, selectedBrand, true);
      }
    },
  };

  return {
    brands,
    models,
    retryAfterSeconds: Math.max(
      0,
      Math.ceil(
        (Math.max(
          brandEntry.error ? brandEntry.retryAt : 0,
          modelEntry.error ? modelEntry.retryAt : 0,
        ) -
          clock) /
          1_000,
      ),
    ),
    modelSearchNeedsMoreCharacters: false,
  };
}
