import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Database } from "../../types/database";
import { adminCookieOptions, adminSessionKey, supabaseConfig } from "./config";

export async function sessionClient() {
  const config = supabaseConfig();
  if (!config) return null;

  const jar = await cookies();
  return createServerClient<Database>(config.url, config.key, {
    cookieOptions: adminCookieOptions,
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
    cookies: {
      getAll: () => jar.getAll(),
      setAll(updates) {
        try {
          for (const { name, value, options } of updates) jar.set(name, value, options);
        } catch {
          // A renovação de cookies em leituras de Server Components é feita pelo proxy.
        }
      },
    },
  });
}

export async function clearAdminSession() {
  const jar = await cookies();
  for (const { name } of jar.getAll()) {
    if (name === adminSessionKey || name.startsWith(`${adminSessionKey}.`) ||
      name === `${adminSessionKey}-code-verifier` || name.startsWith(`${adminSessionKey}-code-verifier.`)) {
      jar.delete(name);
    }
  }
}

export function publicClient() {
  const config = supabaseConfig();
  return config ? createClient<Database>(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  }) : null;
}

export const activeAdmin = cache(async () => {
  const db = await sessionClient();
  if (!db) return null;

  try {
    const { data: { user }, error } = await db.auth.getUser();
    if (error || !user) return null;
    const { data: canAccess } = await db.rpc("mct_is_admin");
    return canAccess === true ? { db, id: user.id } : null;
  } catch {
    return null;
  }
});

export async function requireAdmin() {
  const admin = await activeAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}
