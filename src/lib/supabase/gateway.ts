import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { gatewaySecret } from "./config";

export async function gatewayArgs() {
  const secret = gatewaySecret();
  if (!secret) return null;

  // A Vercel define este cabeçalho. Outros ambientes usam um limite compartilhado.
  const request = await headers();
  const address = process.env.VERCEL === "1"
    ? request.get("x-vercel-forwarded-for")?.split(",")[0]?.trim()
    : undefined;

  return {
    p_gateway: secret,
    p_bucket: createHmac("sha256", secret).update(address?.slice(0, 64) || "shared").digest("hex"),
  };
}
