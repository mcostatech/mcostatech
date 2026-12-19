import "server-only";
import { createHmac, randomInt } from "node:crypto";

function trackingPinSecret() {
  const secret = process.env.MCOSTA_TRACKING_PIN_SECRET;
  return secret && /^[a-f0-9]{64}$/.test(secret) &&
    secret !== process.env.MCOSTA_GATEWAY_SECRET && secret !== process.env.MCOSTA_TRACKING_ENCRYPTION_KEY ? secret : null;
}

export function trackingPinConfigured() { return trackingPinSecret() !== null; }

export function trackingPinDigest(codeDigest: string, pin: string) {
  const secret = trackingPinSecret();
  if (!secret) throw new Error("Proteção de PIN indisponível");
  // Vincula o PIN ao código da ordem. O segredo de verificação não vai ao banco.
  return createHmac("sha256", Buffer.from(secret, "hex"))
    .update(`mcosta:tracking-pin:v1:${codeDigest}:${pin}`).digest("hex");
}

export function issueTrackingPin(codeDigest: string) {
  const pin = String(randomInt(100_000_000)).padStart(8, "0");
  return { pin, digest: trackingPinDigest(codeDigest, pin) };
}
