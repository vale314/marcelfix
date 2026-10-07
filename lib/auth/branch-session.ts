import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export type BranchSession = {
  branchId: string;
  expiresAt: number;
};

type BranchSessionPayload = BranchSession & {
  version: 1;
};

const sessionCookieName = "marcelfix_branch_session";
const sessionDurationSeconds = 60 * 60 * 12;

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getSessionSecret() {
  const secret = process.env.MARCELFIX_ACCESS_CODE_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      "MARCELFIX_ACCESS_CODE_SECRET no está configurado correctamente.",
    );
  }

  return secret;
}

function signPayload(encodedPayload: string) {
  return createHmac("sha256", getSessionSecret())
    .update(`branch-session:v1:${encodedPayload}`)
    .digest("base64url");
}

function createSessionToken(payload: BranchSessionPayload) {
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );

  const signature = signPayload(encodedPayload);

  return `${encodedPayload}.${signature}`;
}

function isBranchSessionPayload(value: unknown): value is BranchSessionPayload {
  if (!value || typeof value !== "object") {
    return false;
  }

  const payload = value as Record<string, unknown>;

  return (
    payload.version === 1 &&
    typeof payload.branchId === "string" &&
    uuidPattern.test(payload.branchId) &&
    typeof payload.expiresAt === "number" &&
    Number.isInteger(payload.expiresAt) &&
    payload.expiresAt > Date.now()
  );
}

function parseSessionToken(token: string) {
  const [encodedPayload, providedSignature, ...extraParts] = token.split(".");

  if (!encodedPayload || !providedSignature || extraParts.length > 0) {
    return null;
  }

  try {
    const expectedSignature = Buffer.from(
      signPayload(encodedPayload),
      "base64url",
    );

    const receivedSignature = Buffer.from(providedSignature, "base64url");

    if (
      expectedSignature.length !== receivedSignature.length ||
      !timingSafeEqual(expectedSignature, receivedSignature)
    ) {
      return null;
    }

    const decodedPayload: unknown = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8"),
    );

    if (!isBranchSessionPayload(decodedPayload)) {
      return null;
    }

    return decodedPayload;
  } catch {
    return null;
  }
}

export async function createBranchSession(branchId: string) {
  if (!uuidPattern.test(branchId)) {
    throw new Error("La sucursal indicada no es válida.");
  }

  const expiresAt = Date.now() + sessionDurationSeconds * 1_000;

  const token = createSessionToken({
    version: 1,
    branchId,
    expiresAt,
  });

  const cookieStore = await cookies();

  cookieStore.set(sessionCookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/empleado",
    maxAge: sessionDurationSeconds,
  });
}

export async function getBranchSession(): Promise<BranchSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(sessionCookieName)?.value;

  if (!token) {
    return null;
  }

  const payload = parseSessionToken(token);

  if (!payload) {
    return null;
  }

  return {
    branchId: payload.branchId,
    expiresAt: payload.expiresAt,
  };
}

export async function deleteBranchSession() {
  const cookieStore = await cookies();

  cookieStore.set(sessionCookieName, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/empleado",
    maxAge: 0,
  });
}
