"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requestLabels } from "../../lib/commercial";
import { idValue, textValue } from "../../lib/forms";
import type { RequestKind } from "../../types/database";
import { trackingCode, trackingPin } from "../../lib/customer";
import { gatewaySecret } from "../../lib/supabase/config";
import { publicClient } from "../../lib/supabase/server";
import { gatewayArgs } from "../../lib/supabase/gateway";
import { trackingCodeDigest } from "../../lib/supabase/tracking-code";
import { trackingPinConfigured, trackingPinDigest } from "../../lib/supabase/tracking-pin";
import { rememberedTrackingSeconds, trackingCookie, trackingCookieOptions, trackingSession } from "../../lib/supabase/tracking";

export type TrackingState = { message?: string; retryAt?: number };

type RequestState = { message?: string; protocol?: string };

export async function submitOrderRequest(_: RequestState, form: FormData): Promise<RequestState> {
  const failure = { message: "Não foi possível registrar a solicitação. Confirme o acesso à ordem ou use os canais de contato." };
  const [session, gateway] = await Promise.all([trackingSession(), gatewayArgs()]);
  const db = publicClient();
  if (!session || !gateway || !db || form.get("confirmed") !== "on") return failure;
  try {
    const kind = textValue(form, "kind", 20, true);
    if (!Object.hasOwn(requestLabels, kind)) return failure;
    const { data, error } = await db.rpc("mct_submit_portal_request", {
      ...gateway, p_session: session, p_submission: idValue(form, "submission"),
      p_kind: kind as RequestKind, p_reason: textValue(form, "reason", 1000),
    });
    if (error || !data) return failure;
    revalidatePath("/rastreamento/ordem");
    return { protocol: data };
  } catch {
    return failure;
  }
}

function submittedCode(form: FormData, name: string) {
  const entry = form.get(name);
  return typeof entry === "string" && entry.length <= 64 ? entry.trim().toLowerCase() : "";
}

export async function lookupOrder(_: TrackingState, form: FormData): Promise<TrackingState> {
  const db = publicClient();
  const gateway = await gatewayArgs();
  if (!db || !gateway || !trackingPinConfigured()) return { message: "Consulta indisponível neste ambiente." };
  const failure = { message: "Não foi possível confirmar o acesso. Confira os dados e tente novamente." };
  const code = trackingCode(submittedCode(form, "code"));
  const submittedPin = form.get("pin");
  const pin = typeof submittedPin === "string" ? trackingPin(submittedPin) : null;
  const remember = form.get("remember") === "on";
  if (!code || !pin) return failure;
  let session: string;

  try {
    const digest = trackingCodeDigest(code);
    const { data, error } = await db.rpc("mct_verify_tracking_pin", {
      ...gateway, p_code_digest: digest, p_pin_digest: trackingPinDigest(digest, pin), p_remember: remember,
    });
    if (error || !data) return failure;
    if (data.retryAfter > 0) return {
      message: "Limite temporário de tentativas. Aguarde ou fale com a MCosta Tech.",
      retryAt: Date.now() + data.retryAfter * 1000,
    };
    if (!data.session || !/^[a-f0-9]{36}$/.test(data.session)) return failure;
    session = data.session;
  } catch {
    return failure;
  }
  const previous = await trackingSession();
  if (previous) {
    await db.rpc("mct_close_tracking", { p_session: previous, p_gateway: gateway.p_gateway }).then(() => undefined, () => undefined);
  }
  (await cookies()).set(trackingCookie, session, {
    ...trackingCookieOptions, maxAge: remember ? rememberedTrackingSeconds : trackingCookieOptions.maxAge,
  });
  redirect("/rastreamento/ordem");
}

export async function resumeTracking(value: string) {
  const code = typeof value === "string" && value.length <= 64 ? trackingCode(value) : null;
  const session = await trackingSession();
  const secret = gatewaySecret();
  const db = publicClient();
  if (!code || !session || !secret || !db) return false;
  const { data } = await db.rpc("mct_resume_tracking", { p_code: code, p_session: session, p_gateway: secret });
  return data === true;
}

export async function decideInPortal(_: TrackingState, form: FormData): Promise<TrackingState> {
  const db = publicClient();
  const gateway = await gatewayArgs();
  const session = await trackingSession();
  const failure = { message: "Não foi possível registrar a decisão. Confira o código e a versão do orçamento ou entre em contato." };
  if (!db || !gateway || !session || form.get("confirmed") !== "on") return failure;

  const p_decision = form.get("decision");
  const p_version = Number(form.get("version"));
  const p_terms_version = Number(form.get("termsVersion"));
  if ((p_decision !== "aprovado" && p_decision !== "recusado") ||
    !Number.isInteger(p_version) || p_version < 1 || p_version > 2147483647 ||
    !Number.isInteger(p_terms_version) || p_terms_version < 1 || p_terms_version > 2147483647) return failure;

  try {
    const { data, error } = await db.rpc("mct_decide_portal", {
      ...gateway, p_session: session, p_code: submittedCode(form, "approvalCode"),
      p_version, p_terms_version, p_decision,
    });
    if (error || data !== true) return failure;
  } catch {
    return failure;
  }
  redirect("/rastreamento/ordem");
}

export async function leaveTracking() {
  const db = publicClient();
  const secret = gatewaySecret();
  const session = await trackingSession();
  if (db && secret && session) {
    await db.rpc("mct_close_tracking", { p_session: session, p_gateway: secret }).then(() => undefined, () => undefined);
  }
  (await cookies()).set(trackingCookie, "", { ...trackingCookieOptions, maxAge: 0 });
  redirect("/rastreamento");
}
