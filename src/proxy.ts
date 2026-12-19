import { createServerClient } from "@supabase/ssr";
import { createHash, randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { adminCookieOptions, supabaseConfig } from "./lib/supabase/config";
import { initializeTheme } from "./lib/theme";
import type { Database } from "./types/database";

const themeDigest = createHash("sha256").update(initializeTheme).digest("base64");

export async function proxy(request: NextRequest) {
  const nonce = randomBytes(16).toString("base64");
  const development = process.env.NODE_ENV === "development";
  const policy = [
    "default-src 'self'", "base-uri 'none'", "object-src 'none'", "frame-ancestors 'none'", "form-action 'self'",
    // O Next.js procura a primeira diretiva que começa com script-src.
    `script-src 'self' 'nonce-${nonce}' 'sha256-${themeDigest}'${development ? " 'unsafe-eval'" : ""}`,
    "script-src-attr 'none'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data:", "connect-src 'self'",
  ].join("; ");

  function next() {
    // O Next.js lê a política da requisição para aplicar o nonce aos scripts da resposta.
    const headers = new Headers(request.headers);
    headers.set("Content-Security-Policy", policy);
    const response = NextResponse.next({ request: { headers } });
    response.headers.set("Content-Security-Policy", policy);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }

  let response = next();
  if (!/^\/admin(?:\/|$)/.test(request.nextUrl.pathname)) return response;
  const config = supabaseConfig();
  if (!config) return response;

  const db = createServerClient<Database>(config.url, config.key, {
    cookieOptions: adminCookieOptions,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(updates) {
        for (const { name, value } of updates) request.cookies.set(name, value);
        response = next();
        for (const { name, value, options } of updates) response.cookies.set(name, value, options);
      },
    },
  });

  try {
    await db.auth.getClaims();
  } catch {
    // As rotas administrativas verificam a sessão e a permissão de forma independente.
  }
  return response;
}

export const config = { matcher: ["/admin/:path*", "/rastreamento/:path*"] };
