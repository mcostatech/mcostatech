import "server-only";
import { cookies } from "next/headers";
import { gatewaySecret } from "./config";
import { publicClient } from "./server";
import { trackingPinConfigured } from "./tracking-pin";

export const trackingCookie = "mct-tracking";
export const rememberedTrackingSeconds = 24 * 60 * 60;
export const trackingCookieOptions = {
  httpOnly: true, secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const, path: "/rastreamento", maxAge: 30 * 60,
};

export async function trackingSession() {
  const token = (await cookies()).get(trackingCookie)?.value;
  return token && /^[a-f0-9]{36}$/.test(token) ? token : null;
}

export async function currentTrackingOrder() {
  const token = await trackingSession();
  const p_gateway = gatewaySecret();
  const db = publicClient();
  if (!token || !p_gateway || !db || !trackingPinConfigured()) return null;

  try {
    const { data, error } = await db.rpc("mct_portal_snapshot", { p_session: token, p_gateway });
    return error ? null : data;
  } catch {
    return null;
  }
}

export async function publicNotices() {
  const db = publicClient();
  if (!db) return [];
  try {
    const { data } = await db.rpc("mct_public_notices", { p_area: "consulta" });
    return data ?? [];
  } catch {
    return [];
  }
}
