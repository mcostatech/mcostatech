"use server";

import { revalidatePath } from "next/cache";
import { brlCents, dateValue, idValue, textValue, type ActionState } from "../../../lib/forms";
import { formatDate } from "../../../lib/orders";
import { operationError } from "../../../lib/supabase/operation-error";
import { requireAdmin } from "../../../lib/supabase/server";

export async function recordQuoteReceipt(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireAdmin();
  try {
    const id = idValue(form, "id");
    const date = dateValue(form, "date");
    if (!date) return { message: "Informe a data documentada do recebimento." };
    const { data, error } = await db.rpc("mct_record_quote_receipt", {
      p_order: id, p_quote: idValue(form, "quote"), p_date: date, p_channel: textValue(form, "channel", 15, true),
      p_reference: textValue(form, "reference", 1000, true),
    });
    const failure = "Confira a data, a versão vigente e a referência do recebimento.";
    if (error || !data) return { message: error ? operationError(error, failure) : failure };
    revalidatePath(`/admin/ordens/${id}`);
    return { ok: true, message: `Recebimento confirmado. Aprovação até ${formatDate(data)}.` };
  } catch {
    return { message: "Confira os campos de recebimento." };
  }
}

export async function saveOrderOperation(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireAdmin();
  const failure = { message: "Confira a etapa, as datas e os dados exigidos para registrar esta operação." };
  try {
    const id = idValue(form, "id");
    const action = textValue(form, "operation", 20, true);
    const amount = textValue(form, "amount", 10);
    const { error } = await db.rpc("mct_update_order_operations", {
      p_order: id, p_action: action, p_data: {
        date: dateValue(form, "date"),
        channel: textValue(form, "channel", 15) || null,
        reference: textValue(form, "reference", 1000) || null,
        notes: textValue(form, "notes", 1000) || null,
        status: textValue(form, "status", 30) || null,
        kind: textValue(form, "kind", 20) || null,
        request: action === "resposta" ? idValue(form, "request") : null,
        submission: action === "solicitacao" ? idValue(form, "submission") : null,
        confirmed: form.get("confirmed") === "on",
        amount: amount ? brlCents(amount) : null,
      },
    });
    if (error) return failure;
    revalidatePath(`/admin/ordens/${id}`);
    revalidatePath("/admin/ordens");
    return { ok: true, message: "Registro incluído na ordem." };
  } catch {
    return failure;
  }
}
