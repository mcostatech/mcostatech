import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { trackingCode } from "../customer";

function encryptionKey() {
  const value = process.env.MCOSTA_TRACKING_ENCRYPTION_KEY;
  if (!value || !/^[a-f0-9]{64}$/.test(value)) throw new Error("Proteção de rastreamento indisponível");
  return Buffer.from(value, "hex");
}

export function trackingCodeDigest(code: string) {
  return createHash("sha256").update(code).digest("hex");
}

export function sealTrackingCode(reference: string, code = randomBytes(18).toString("hex")) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), nonce);
  cipher.setAAD(Buffer.from("mcosta:tracking:v1:" + reference));
  const encrypted = Buffer.concat([cipher.update(code, "utf8"), cipher.final()]);
  const sealed = ["v1", nonce.toString("base64url"), cipher.getAuthTag().toString("base64url"), encrypted.toString("base64url")].join(".");
  return { digest: trackingCodeDigest(code), sealed };
}

export function openTrackingCode(sealed: string, reference: string) {
  const [version, nonce, tag, payload] = sealed.split(".");
  if (version !== "v1" || !nonce || !tag || !payload) throw new Error("Credencial protegida inválida");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(nonce, "base64url"));
  decipher.setAAD(Buffer.from("mcosta:tracking:v1:" + reference));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return trackingCode(Buffer.concat([decipher.update(Buffer.from(payload, "base64url")), decipher.final()]).toString("utf8"));
}
