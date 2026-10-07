import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

export type AccessCodeScope = "branch" | "employee" | "technician";

const accessCodePattern = /^\d{4}$/;
const accessCodeHashPattern = /^[a-f0-9]{64}$/i;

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

export function verifyAccessCode(
  value: string,
  storedHash: string,
  scope: AccessCodeScope,
) {
  if (!isValidAccessCode(value) || !accessCodeHashPattern.test(storedHash)) {
    return false;
  }

  const expectedHash = Buffer.from(storedHash, "hex");

  const receivedHash = Buffer.from(hashAccessCode(value, scope), "hex");

  return (
    expectedHash.length === receivedHash.length &&
    timingSafeEqual(expectedHash, receivedHash)
  );
}

export function recoverAccessCode(storedHash: string, scope: AccessCodeScope) {
  if (!accessCodeHashPattern.test(storedHash)) {
    return null;
  }

  const storedHashBuffer = Buffer.from(storedHash, "hex");

  for (let number = 0; number <= 9_999; number += 1) {
    const candidate = String(number).padStart(4, "0");

    const candidateHashBuffer = Buffer.from(
      hashAccessCode(candidate, scope),
      "hex",
    );

    if (timingSafeEqual(storedHashBuffer, candidateHashBuffer)) {
      return candidate;
    }
  }

  return null;
}
