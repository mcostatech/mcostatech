"use server";

import { redirect } from "next/navigation";
import type { ActionState } from "../../lib/forms";
import { textValue } from "../../lib/forms";
import { activeAdmin, clearAdminSession, publicClient, sessionClient } from "../../lib/supabase/server";
import { gatewayArgs } from "../../lib/supabase/gateway";
import { siteUrl } from "../../lib/contact";

function loginInput(data: FormData) {
  try {
    const email = textValue(data, "email", 254, true).toLowerCase();
    const password = data.get("password");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
    return { email, password: typeof password === "string" && password.length <= 256 ? password : "" };
  } catch {
    return null;
  }
}

async function permitAuth() {
  const gateway = await gatewayArgs();
  const db = publicClient();
  if (!gateway || !db) return false;

  try {
    const { data } = await db.rpc("mct_limit_auth", gateway);
    return data === true;
  } catch {
    return false;
  }
}

export async function signIn(_: ActionState, form: FormData): Promise<ActionState> {
  const input = loginInput(form);
  const db = await sessionClient();
  if (!db) return { message: "Área administrativa indisponível neste ambiente." };
  const failure = { message: "Não foi possível entrar. Confira os dados ou tente novamente mais tarde." };
  if (!input?.password || !(await permitAuth())) return failure;

  try {
    const { error } = await db.auth.signInWithPassword(input);
    if (error) return failure;
    const { data } = await db.rpc("mct_is_admin");
    if (data !== true) {
      await db.auth.signOut({ scope: "local" });
      await clearAdminSession();
      return failure;
    }
  } catch {
    await clearAdminSession();
    return failure;
  }
  redirect("/admin");
}

export async function signOut() {
  const db = await sessionClient();
  if (db) {
    try {
      await db.auth.signOut({ scope: "local" });
    } catch {
      // A página de login volta a verificar a sessão.
    }
  }
  await clearAdminSession();
  redirect("/admin/login");
}

export async function requestRecovery(_: ActionState, form: FormData): Promise<ActionState> {
  const input = loginInput(form);
  const db = await sessionClient();
  if (!db) return { message: "Recuperação indisponível neste ambiente." };
  if (!input) return { message: "Informe um e-mail válido." };
  const received = { ok: true, message: "Se o endereço puder recuperar o acesso, as instruções serão enviadas por e-mail." };
  if (!(await permitAuth())) return received;

  try {
    const origin = new URL(process.env.MCOSTA_AUTH_ORIGIN ?? siteUrl);
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname);
    if (origin.protocol !== "https:" && !(origin.protocol === "http:" && loopback)) return received;
    const callback = new URL("/admin/autenticacao/retorno", origin.origin);
    await db.auth.resetPasswordForEmail(input.email, { redirectTo: callback.href });
  } catch {
    return received;
  }
  return received;
}

export async function updatePassword(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await activeAdmin();
  if (!admin) return { message: "A sessão expirou. Solicite novamente a recuperação." };
  const value = form.get("password");
  if (typeof value !== "string" || value.length < 12 || value.length > 128) {
    return { message: "Escolha uma senha entre 12 e 128 caracteres." };
  }

  try {
    const { error } = await admin.db.auth.updateUser({ password: value });
    if (error) return { message: "Não foi possível atualizar a senha." };
  } catch {
    return { message: "Não foi possível atualizar a senha." };
  }
  try {
    await admin.db.auth.signOut({ scope: "global" });
  } catch {
    // A sessão local é limpa mesmo quando o provedor não responde ao logout.
  }
  await clearAdminSession();
  redirect("/admin/login");
}
