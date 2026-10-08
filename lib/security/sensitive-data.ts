import "server-only";

import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
} from "node:crypto";

const encryptionAlgorithm = "aes-256-gcm";
const tokenVersion = "sd1";
const initializationVectorLength = 12;
const authenticationTagLength = 16;
const maximumPlainTextLength = 10_000;
const maximumEncryptedValueLength = 20_000;

const associatedData = Buffer.from("marcelfix:sensitive-data:v1", "utf8");

function getEncryptionKey() {
  const secret = process.env.MARCELFIX_ACCESS_CODE_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      "MARCELFIX_ACCESS_CODE_SECRET no está configurado correctamente.",
    );
  }

  /*
   * Se deriva una clave independiente para estos datos.
   * Aunque comparte el secreto maestro con los NIP, el dominio
   * evita reutilizar directamente la misma clave criptográfica.
   */
  return createHmac("sha256", secret)
    .update("marcelfix:sensitive-data:key:v1")
    .digest();
}

export function encryptSensitiveValue(value: string | null | undefined) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  if (value.length > maximumPlainTextLength) {
    throw new Error("El valor sensible supera la longitud permitida.");
  }

  const initializationVector = randomBytes(initializationVectorLength);

  const cipher = createCipheriv(
    encryptionAlgorithm,
    getEncryptionKey(),
    initializationVector,
  );

  cipher.setAAD(associatedData);

  const encryptedValue = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);

  const authenticationTag = cipher.getAuthTag();

  return [
    tokenVersion,
    initializationVector.toString("base64url"),
    encryptedValue.toString("base64url"),
    authenticationTag.toString("base64url"),
  ].join(".");
}

export function decryptSensitiveValue(
  encryptedValue: string | null | undefined,
) {
  if (
    encryptedValue === null ||
    encryptedValue === undefined ||
    encryptedValue === ""
  ) {
    return null;
  }

  if (encryptedValue.length > maximumEncryptedValueLength) {
    throw new Error("El valor cifrado supera la longitud permitida.");
  }

  const [
    version,
    encodedInitializationVector,
    encodedCipherText,
    encodedAuthenticationTag,
    ...extraParts
  ] = encryptedValue.split(".");

  if (
    version !== tokenVersion ||
    !encodedInitializationVector ||
    !encodedCipherText ||
    !encodedAuthenticationTag ||
    extraParts.length > 0
  ) {
    throw new Error("El valor cifrado tiene un formato inválido.");
  }

  try {
    const initializationVector = Buffer.from(
      encodedInitializationVector,
      "base64url",
    );

    const cipherText = Buffer.from(encodedCipherText, "base64url");

    const authenticationTag = Buffer.from(
      encodedAuthenticationTag,
      "base64url",
    );

    if (
      initializationVector.length !== initializationVectorLength ||
      authenticationTag.length !== authenticationTagLength
    ) {
      throw new Error("Longitud criptográfica inválida.");
    }

    const decipher = createDecipheriv(
      encryptionAlgorithm,
      getEncryptionKey(),
      initializationVector,
    );

    decipher.setAAD(associatedData);
    decipher.setAuthTag(authenticationTag);

    return Buffer.concat([
      decipher.update(cipherText),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    throw new Error("No fue posible descifrar el valor sensible.");
  }
}
