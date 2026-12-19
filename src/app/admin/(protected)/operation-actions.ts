"use server";

import { revalidatePath } from "next/cache";
import { brlCents, dateValue, idValue, textValue, type ActionState } from "../../../lib/forms";
import { addBusinessDays } from "../../../lib/calendar";
import { formatDate } from "../../../lib/orders";
import { requireAdmin } from "../../../lib/supabase/server";

const failure = { message: "Confira os dados. Não foi possível salvar a alteração." };

function period(form: FormData) {
  const starts_on = dateValue(form, "starts_on");
  const ends_on = dateValue(form, "ends_on");
  if (!starts_on || !ends_on || ends_on < starts_on) throw new Error();
  return { starts_on, ends_on };
}

export async function saveAnnouncement(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireAdmin();
  try {
    const placement = textValue(form, "placement", 12, true);
    const priority = Number(form.get("priority"));
    if ((placement !== "rastreamento" && placement !== "consulta" && placement !== "ordem") ||
      ![0, 1, 2].includes(priority)) return failure;
    const values = {
      ...period(form), placement, priority,
      title: textValue(form, "title", 120, true),
      description: textValue(form, "description", 1500, true),
      active: form.get("active") === "on",
    } as const;
    const id = textValue(form, "id", 36);
    const { error } = id
      ? await db.from("announcements").update(values).eq("id", idValue(form, "id"))
      : await db.from("announcements").insert(values);
    if (error) return failure;
    revalidatePath("/admin/comunicados");
    return { ok: true, message: "Comunicado salvo." };
  } catch {
    return failure;
  }
}

export async function publishTerms(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireAdmin();
  try {
    if (form.get("confirmed") !== "on") return { message: "Confirme que o texto foi aprovado pela MCosta Tech." };
    const { data, error } = await db.rpc("mct_publish_commercial_terms", {
      p_title: textValue(form, "title", 120, true),
      p_body: textValue(form, "body", 9000, true),
      p_approved: true, p_storage_approved: form.get("storage_confirmed") === "on",
    });
    if (error || !data) return failure;
    revalidatePath("/admin/configuracoes");
    return { ok: true, message: `Termos versão ${data} publicados para seleção em novos orçamentos.` };
  } catch {
    return failure;
  }
}

export async function saveCommercial(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireAdmin();
  try {
    const action = textValue(form, "mode", 20, true);
    let data: Record<string, string | number | boolean | null>;
    switch (action) {
      case "identificacao":
        data = {
          name: textValue(form, "name", 120, true),
          cpf: textValue(form, "cpf", 20, true),
          address: textValue(form, "address", 500, true),
        };
        break;
      case "prazo":
        data = { days: Number(textValue(form, "days", 3, true)) };
        break;
      case "valor":
      case "ativar": {
        const maximum = textValue(form, "maximum", 10);
        data = {
          daily: brlCents(textValue(form, "daily", 10, true)),
          effective: dateValue(form, "effective"),
          conditions: textValue(form, "conditions", 1500),
          maximum: maximum ? brlCents(maximum) : null,
          confirmed: form.get("confirmed") === "on",
        };
        break;
      }
      case "desativar":
        data = {};
        break;
      default:
        return failure;
    }
    const { error } = await db.rpc("mct_save_commercial", { p_action: action, p_data: data });
    if (error) return failure;
    revalidatePath("/admin/configuracoes");
    return { ok: true, message: "Condição operacional registrada." };
  } catch {
    return failure;
  }
}

export async function saveHours(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireAdmin();
  try {
    const weekday = Number(textValue(form, "weekday", 1, true));
    const opens_at = textValue(form, "opens", 5, true);
    const closes_at = textValue(form, "closes", 5, true);
    const isTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
    if (!Number.isInteger(weekday) || weekday < 1 || weekday > 6 ||
      !isTime(opens_at) || !isTime(closes_at) || closes_at <= opens_at) return failure;
    const { error } = await db.from("operating_hours")
      .upsert({ weekday, opens_at, closes_at, active: form.get("active") === "on" });
    if (error) return failure;
    revalidatePath("/admin/configuracoes");
    return { ok: true, message: "Expediente salvo no fuso de São Paulo." };
  } catch {
    return failure;
  }
}

export async function saveClosure(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireAdmin();
  try {
    const values = { ...period(form), reason: textValue(form, "reason", 150, true), active: form.get("active") === "on" };
    const id = textValue(form, "id", 36);
    const { error } = id
      ? await db.from("calendar_closures").update(values).eq("id", idValue(form, "id"))
      : await db.from("calendar_closures").insert(values);
    if (error) return failure;
    revalidatePath("/admin/configuracoes");
    return { ok: true, message: "Período sem expediente salvo." };
  } catch {
    return failure;
  }
}

export async function estimateDate(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireAdmin();
  try {
    const start = dateValue(form, "start");
    const days = Number(textValue(form, "days", 3, true));
    if (!start) return failure;
    const [hours, closures] = await Promise.all([
      db.from("operating_hours").select("weekday").eq("active", true),
      db.from("calendar_closures").select("starts_on,ends_on,active").eq("active", true).gte("ends_on", start).limit(1000),
    ]);
    if (hours.error || closures.error) return { message: "Não foi possível ler o calendário." };
    const result = addBusinessDays(start, days, hours.data.map((day) => day.weekday).filter((day) => day !== 0), closures.data);
    return result
      ? { ok: true, message: `Estimativa interna: ${formatDate(result)}. Confirme a previsão antes de registrá-la na ordem.` }
      : { message: "Estimativa indisponível. Confira a data e configure o expediente primeiro." };
  } catch {
    return failure;
  }
}
