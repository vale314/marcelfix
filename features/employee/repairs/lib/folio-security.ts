export const FOLIO_SECURITY_FIELDS = [
  "devicePin",
  "devicePassword",
  "unlockPattern",
  "accessNotes",
  "googleEmail",
  "googlePhone",
  "googlePassword",
  "appleId",
  "applePhone",
  "applePassword",
] as const;

export type FolioSecurityField = (typeof FOLIO_SECURITY_FIELDS)[number];

export type EmployeeFolioSecurity = Readonly<{
  registered: boolean;
  usesBiometrics: boolean | null;
  recordedAt: string | null;
  availableFields: Readonly<Record<FolioSecurityField, boolean>>;
}>;

export type FolioSecurityValue =
  | {
      kind: "text";
      value: string;
    }
  | {
      kind: "pattern";
      nodes: number[];
    };

export type RevealFolioSecurityResult =
  | {
      status: "success";
      data: FolioSecurityValue | null;
    }
  | {
      status: "error";
      message: string;
    };

export function isFolioSecurityField(
  value: unknown,
): value is FolioSecurityField {
  return (
    typeof value === "string" &&
    FOLIO_SECURITY_FIELDS.some((field) => field === value)
  );
}

export function parseFolioUnlockPattern(value: string): number[] | null {
  try {
    const nodes: unknown = JSON.parse(value);

    if (
      !Array.isArray(nodes) ||
      nodes.length < 4 ||
      nodes.length > 9 ||
      !nodes.every(
        (node: unknown): node is number =>
          typeof node === "number" &&
          Number.isInteger(node) &&
          node >= 1 &&
          node <= 9,
      ) ||
      new Set(nodes).size !== nodes.length
    ) {
      return null;
    }

    return nodes;
  } catch {
    return null;
  }
}
