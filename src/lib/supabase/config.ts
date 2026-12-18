export const adminSessionKey = "mct-admin-session";
export const adminCookieOptions = {
  name: adminSessionKey,
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
};

export function supabaseConfig() {
  // A URL e a chave são lidas no servidor no ambiente que está executando o build.
  const address: unknown = Reflect.get(process.env, "NEXT_PUBLIC_SUPABASE_URL");
  const key: unknown = Reflect.get(process.env, "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  if (typeof address !== "string" || typeof key !== "string" || !address || !key) return null;

  try {
    const url = new URL(address);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (url.protocol !== "https:" && !(local && url.protocol === "http:")) return null;
    if (url.username || url.password || url.search || url.hash) return null;

    if (!key.startsWith("sb_publishable_")) {
      const payload = key.split(".")[1];
      if (!payload || JSON.parse(Buffer.from(payload, "base64url").toString()).role !== "anon") return null;
    }
    return { url: url.origin, key };
  } catch {
    return null;
  }
}

export function gatewaySecret() {
  const secret = process.env.MCOSTA_GATEWAY_SECRET;
  return secret && /^[a-f0-9]{64}$/.test(secret) ? secret : null;
}
