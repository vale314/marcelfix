import "server-only";

import { createHmac } from "node:crypto";

export type AccessCodeScope = "branch" | "employee" | "technician";

const accessCodePattern = /^\d{4}$/;

export function isValidAccessCode(value: string) {
  return accessCodePattern.test(value);
}

export function hashAccessCode(value: string, scope: AccessCodeScope) {
  if (!isValidAccessCode(value)) {
    throw new Error("El código debe contener exactamente 4 dígitos.");
  }

  const secret = process.env.MARCELFIX_ACCESS_CODE_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      "MARCELFIX_ACCESS_CODE_SECRET no está configurado correctamente.",
    );
  }

  return createHmac("sha256", secret).update(`${scope}:${value}`).digest("hex");
}
