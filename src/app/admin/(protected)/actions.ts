"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { brlCents, dateValue, idValue, textValue, type ActionState } from "../../../lib/forms";
import { normalizeCpf, normalizePhone, trackingCode } from "../../../lib/customer";
import { equipmentSpecFieldLength, equipmentSpecFields, equipmentSpecsLength, joinEquipmentSpecs } from "../../../lib/equipment-specs";
import { formatDate, isOrderStatus } from "../../../lib/orders";
import { incompatibleDatabase, operationError } from "../../../lib/supabase/operation-error";
import { requireAdmin } from "../../../lib/supabase/server";
import { openTrackingCode, sealTrackingCode } from "../../../lib/supabase/tracking-code";
import { issueTrackingPin, trackingPinConfigured } from "../../../lib/supabase/tracking-pin";
import type { CustomerInput, EquipmentInput, QuoteItemInput } from "../../../types/database";

const invalid = { message: "Confira os dados informados e tente novamente." };
const rejected = { message: "Operação indisponível para os dados ou para a etapa atual." };
const pinUnavailable = { message: "A emissão de PIN está indisponível neste ambiente. Verifique a configuração do servidor." };

function customerInput(form: FormData): CustomerInput {
  const phone = normalizePhone(textValue(form, "phone", 30, true));
  const rawCpf = textValue(form, "cpf", 20);
  const cpf = rawCpf ? normalizeCpf(rawCpf) : null;
  const email = textValue(form, "email", 254);
  if (!phone || (rawCpf && !cpf)) throw new Error();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error();
  return { name: textValue(form, "name", 120, true), phone, cpf, email: email || null, notes: textValue(form, "notes", 2000) || null };
}

function equipmentInput(form: FormData): EquipmentInput {
  const values = Object.fromEntries(equipmentSpecFields.map(([name]) => [name, textValue(form, name, equipmentSpecFieldLength)]));
  const specs = joinEquipmentSpecs(values, textValue(form, "technical_specs", equipmentSpecsLength));
  if (specs.length > equipmentSpecsLength) throw new Error("Especificações excedem o limite");
  return {
    kind: textValue(form, "kind", 80, true),
    brand: textValue(form, "brand", 100) || null,
    model: textValue(form, "model", 100) || null,
    serial_number: textValue(form, "serial_number", 150) || null,
    technical_specs: specs || null,
    notes: textValue(form, "notes", 2000) || null,
  };
}

export async function createCustomer(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireAdmin();
  let id: string;
  try {
    const { data, error } = await db.from("customers").insert(customerInput(form)).select("id").single();
    if (error || !data) return rejected;
    id = data.id;
  } catch {
    return invalid;
  }
  redirect(`/admin/clientes/${id}`);
}

export async function updateCustomer(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireAdmin();
  try {
    const id = idValue(form, "id");
    const { data, error } = await db.from("customers").update(customerInput(form)).eq("id", id).select("id").maybeSingle();
    if (error || !data) return rejected;
    revalidatePath(`/admin/clientes/${id}`);
    return { ok: true, message: "Cliente atualizado." };
  } catch {
    return invalid;
  }
}

export async function archiveCustomer(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireAdmin();
  try {
    const id = idValue(form, "id");
    const { data, error } = await db.from("customers").update({ archived_at: new Date().toISOString() })
      .eq("id", id).is("archived_at", null).select("id").maybeSingle();
    if (error || !data) return rejected;
    revalidatePath(`/admin/clientes/${id}`);
    return { ok: true, message: "Cliente arquivado. O histórico continua disponível." };
  } catch {
    return invalid;
  }
}

export async function createEquipment(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireAdmin();
  let id: string;
  try {
    const { data, error } = await db.from("equipment")
      .insert({ ...equipmentInput(form), customer_id: idValue(form, "customer") }).select("id").single();
    if (error || !data) return rejected;
    id = data.id;
  } catch {
    return invalid;
  }
  redirect(`/admin/equipamentos/${id}`);
}

export async function updateEquipment(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireAdmin();
  try {
    const id = idValue(form, "id");
    const { data, error } = await db.from("equipment").update(equipmentInput(form)).eq("id", id).select("id").maybeSingle();
    if (error || !data) return rejected;
    revalidatePath(`/admin/equipamentos/${id}`);
    return { ok: true, message: "Equipamento atualizado." };
  } catch {
    return invalid;
  }
}

export async function createOrder(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireAdmin();
  if (!trackingPinConfigured()) return pinUnavailable;
  const missingOrderFields = { message: "Confira os dados obrigatórios do cliente, do equipamento e do problema relatado antes de criar a OS." };
  try {
    const request = idValue(form, "request");
    const newCustomer = form.get("customer_mode") === "new";
    const newEquipment = form.get("equipment_mode") === "new";
    if (newCustomer && !newEquipment) return missingOrderFields;
    const { digest, sealed } = sealTrackingCode(request);
    const issued = issueTrackingPin(digest);
    const equipment = newEquipment ? equipmentInput(form) : null;
    if (equipment) equipment.notes = null;
    const { data, error } = await db.rpc("mct_open_order_with_pin", {
      p_request: request,
      p_customer: newCustomer ? null : idValue(form, "customer"),
      p_equipment: newEquipment ? null : idValue(form, "equipment"),
      p_new_customer: newCustomer ? { ...customerInput(form), notes: null } : null,
      p_new_equipment: equipment,
      p_intake: {
        problem: textValue(form, "reported_problem", 3000, true),
        condition: textValue(form, "intake_condition", 2000) || null,
        accessories: textValue(form, "accessories", 2000) || null,
        damage: textValue(form, "damage", 2000) || null,
        notes: textValue(form, "intake_notes", 2000) || null,
        internal: textValue(form, "internal_notes", 4000) || null,
        received_on: dateValue(form, "received_on"),
        expected: dateValue(form, "expected"),
      },
      p_tracking_digest: digest, p_sealed_code: sealed, p_pin_digest: issued.digest,
      p_accept_duplicate: form.get("accept_duplicate") === "on",
    });
    if (error?.message === "possible_customer_duplicate") return {
      duplicate: true, message: "Há um cadastro semelhante. Volte à etapa Cliente para buscar o cadastro ou confirme que se trata de outra pessoa.",
    };
    if (error) return { message: operationError(error, "Não foi possível abrir a ordem. Confira o cliente e o equipamento selecionados.") };
    if (!data) return rejected;
    revalidatePath("/admin/ordens");
    return { ok: true, orderId: data.id, trackingPin: data.pinIssued ? issued.pin : undefined };
  } catch {
    return missingOrderFields;
  }
}

export async function findOrderCustomers(query: string) {
  const { db } = await requireAdmin();
  if (typeof query !== "string" || query.trim().length < 2 || query.length > 120) return { data: [] };
  const { data, error } = await db.rpc("mct_find_order_customers", { p_query: query.trim() });
  return { data: data ?? [], error: Boolean(error) };
}

export async function findOrderEquipment(customer: string, query: string) {
  const { db } = await requireAdmin();
  if (typeof customer !== "string" || !/^[a-f0-9-]{36}$/i.test(customer) || typeof query !== "string" || query.length > 120) return { data: [] };
  let request = db.from("equipment").select("id,kind,brand,model,technical_specs").eq("customer_id", customer)
    .order("kind").order("id").limit(40);
  const search = query.trim();
  if (search) {
    const escaped = search.replace(/[\\%_]/g, "\\$&");
    request = request.ilike("kind", "%" + escaped + "%");
  }
  const { data, error } = await request;
  return { data: data ?? [], error: Boolean(error) };
}

export async function updateOrder(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireAdmin();
  try {
    const id = idValue(form, "id");
    const { error } = await db.rpc("mct_update_order", {
      p_order: id,
      p_diagnosis: textValue(form, "diagnosis", 4000) || null,
      p_tests: textValue(form, "tests_performed", 4000) || null,
      p_notes: textValue(form, "internal_notes", 4000) || null,
      p_expected: dateValue(form, "expected_date"),
      p_public: textValue(form, "public_message", 1000) || null,
    });
    if (error) return rejected;
    revalidatePath(`/admin/ordens/${id}`);
    return { ok: true, message: "Informações da ordem registradas." };
  } catch {
    return invalid;
  }
}

export async function changeStatus(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireAdmin();
  try {
    const id = idValue(form, "id");
    const status = textValue(form, "status", 30, true);
    if (!isOrderStatus(status)) return invalid;
    const { error } = await db.rpc("mct_change_status", {
      p_order: id, p_status: status,
      p_public: textValue(form, "public_message", 1000) || null,
      p_note: textValue(form, "internal_note", 3000) || null,
    });
    if (error) return rejected;
    revalidatePath(`/admin/ordens/${id}`);
    return { ok: true, message: "Status atualizado." };
  } catch {
    return invalid;
  }
}

function quoteItems(form: FormData): QuoteItemInput[] {
  const descriptions = form.getAll("item_description");
  const quantities = form.getAll("item_quantity");
  const amounts = form.getAll("item_amount");
  const kinds = form.getAll("item_kind");
  if (descriptions.length < 1 || descriptions.length > 100 ||
    ![quantities.length, amounts.length, kinds.length].every((length) => length === descriptions.length)) throw new Error();

  return descriptions.map((description, index) => {
    const kind = kinds[index];
    const amount = amounts[index];
    const quantity = Number(quantities[index]);
    if (typeof description !== "string" || !description.trim() || description.length > 250 ||
      typeof amount !== "string" || !Number.isInteger(quantity) || quantity < 1 || quantity > 10000 ||
      (kind !== "servico" && kind !== "peca")) throw new Error();
    return { kind, description: description.trim(), quantity, unit_cents: brlCents(amount) };
  });
}

export async function createQuote(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireAdmin();
  try {
    const id = idValue(form, "id");
    const methods = form.getAll("payment_method");
    if (!methods.length || !methods.every((value) => value === "pix" || value === "debito" || value === "credito")) {
      return { message: "Selecione pelo menos uma forma de pagamento válida." };
    }
    const additional = brlCents(textValue(form, "additional", 10) || "0");
    const additionalDescription = textValue(form, "additional_description", 400) || null;
    if (additional > 0 && !additionalDescription) return { message: "Descreva as despesas adicionais informadas." };
    const { error } = await db.rpc("mct_issue_commercial_quote", {
      p_order: id,
      p_description: textValue(form, "description", 2000) || null,
      p_items: quoteItems(form),
      p_discount: brlCents(textValue(form, "discount", 10) || "0"),
      p_details: {
        methods,
        additional, additionalDescription,
        payment: textValue(form, "payment", 500) || null,
        installments: textValue(form, "installments", 500) || null,
        warranty: textValue(form, "warranty", 1000) || null,
        start: dateValue(form, "expected_start"), finish: dateValue(form, "expected_finish"),
        schedule: textValue(form, "schedule", 1000) || null,
      },
    });
    if (error) return { message: operationError(error, "Não foi possível emitir o orçamento. Confira os dados e a etapa da OS.") };
    revalidatePath(`/admin/ordens/${id}`);
    return { ok: true, message: "Versão emitida. Confirme o recebimento pelo cliente para iniciar o prazo." };
  } catch {
    return { message: "Confira os itens, os valores, o desconto e as datas do orçamento." };
  }
}

export async function decideQuote(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireAdmin();
  try {
    const id = idValue(form, "id");
    const decision = textValue(form, "decision", 10, true);
    const channel = textValue(form, "channel", 12, true);
    if ((decision !== "aprovado" && decision !== "recusado") || !["email", "whatsapp", "telefone", "presencial"].includes(channel)) return invalid;
    const { error } = await db.rpc("mct_decide_quote", {
      p_quote: idValue(form, "quote"), p_decision: decision, p_channel: channel,
      p_reference: textValue(form, "reference", 1000, true), p_decided_at: new Date().toISOString(),
    });
    if (error) return rejected;
    revalidatePath(`/admin/ordens/${id}`);
    return { ok: true, message: "Decisão registrada para esta versão." };
  } catch {
    return invalid;
  }
}

export async function shareTracking(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireAdmin();
  try {
    const id = idValue(form, "id");
    const [credential, details] = await Promise.all([
      db.rpc("mct_tracking_admin", { p_order: id }),
      db.from("service_orders").select("order_number,customer_id,equipment_id,received_at").eq("id", id).maybeSingle(),
    ]);
    const protectedCode = credential.data;
    if (!protectedCode?.sealed || protectedCode.blocked || !details.data) return rejected;
    const code = openTrackingCode(protectedCode.sealed, protectedCode.reference);
    if (!code) return rejected;
    const order = details.data;
    const [customer, machine] = await Promise.all([
      db.from("customers").select("name,phone").eq("id", order.customer_id).maybeSingle(),
      db.from("equipment").select("kind,brand,model").eq("id", order.equipment_id).maybeSingle(),
    ]);
    const share = customer.data && machine.data ? {
      name: customer.data.name, phone: normalizePhone(customer.data.phone) ?? "", number: order.order_number,
      equipment: [machine.data.brand, machine.data.model].filter(Boolean).join(" ") || machine.data.kind,
      received: formatDate(order.received_at),
    } : undefined;
    return { ok: true, code, codePurpose: "consulta", share };
  } catch {
    return { message: "Não foi possível recuperar o código protegido. Verifique a configuração do servidor." };
  }
}

export async function preserveTracking(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireAdmin();
  try {
    const id = idValue(form, "id");
    const input = textValue(form, "original_code", 300, true);
    const code = trackingCode(input.includes("#") ? input.slice(input.lastIndexOf("#") + 1) : input);
    if (!code) return invalid;
    const { digest, sealed } = sealTrackingCode(id, code);
    const { data } = await db.rpc("mct_preserve_tracking", { p_order: id, p_digest: digest, p_sealed_code: sealed });
    if (!data) return { message: "O código informado não corresponde a um código ativo desta ordem." };
    revalidatePath("/admin/ordens/" + id);
    return { ok: true, message: "O mesmo código agora pode ser compartilhado novamente." };
  } catch {
    return invalid;
  }
}

export async function resetTrackingPin(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireAdmin();
  if (!trackingPinConfigured()) return pinUnavailable;
  try {
    const order = idValue(form, "id");
    const { data: credential, error: credentialError } = await db.rpc("mct_tracking_admin", { p_order: order });
    if (credentialError) return { message: operationError(credentialError, "Não foi possível consultar o acompanhamento desta ordem.") };
    if (!credential || credential.blocked) return { message: "A ordem precisa de um código de acompanhamento ativo para receber um PIN." };
    if (!credential.codeDigest || credential.pinVersion === undefined) return { message: incompatibleDatabase };
    if (credential.expiresAt && Date.parse(credential.expiresAt) <= Date.now()) {
      return { message: "O código de acompanhamento expirou. A emissão de PIN exige um código ativo." };
    }
    const issued = issueTrackingPin(credential.codeDigest);
    const { data, error } = await db.rpc("mct_reset_tracking_pin", {
      p_order: order, p_code_digest: credential.codeDigest, p_pin_digest: issued.digest, p_previous: credential.pinVersion,
    });
    if (error) return { message: operationError(error, "Não foi possível emitir o PIN para esta ordem.") };
    if (!data) return { message: "O PIN não foi alterado. Atualize a página e confira o código de acompanhamento antes de tentar novamente." };
    revalidatePath(`/admin/ordens/${order}`);
    return { ok: true, trackingPin: issued.pin, message: "PIN emitido. As sessões anteriores foram encerradas." };
  } catch {
    return invalid;
  }
}

export async function blockTracking(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireAdmin();
  try {
    const id = idValue(form, "id");
    const { data } = await db.rpc("mct_block_tracking", { p_order: id, p_reason: textValue(form, "reason", 400, true) });
    if (!data) return rejected;
    revalidatePath("/admin/ordens/" + id);
    return { ok: true, message: "A consulta e as sessões desta ordem foram bloqueadas." };
  } catch {
    return invalid;
  }
}

export async function updateExposure(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireAdmin();
  try {
    const id = idValue(form, "id");
    const { error } = await db.rpc("mct_update_exposure", {
      p_order: id,
      p_problem: textValue(form, "public_problem", 3000) || null,
      p_diagnosis: textValue(form, "public_diagnosis", 3000) || null,
      p_intake: textValue(form, "public_intake", 2000) || null,
      p_specs: form.get("show_specs") === "on",
      p_serial: form.get("show_serial") === "on",
      p_expected_diagnosis: dateValue(form, "expected_diagnosis"),
      p_diagnosed_on: dateValue(form, "diagnosed_on"),
    });
    if (error) return rejected;
    revalidatePath(`/admin/ordens/${id}`);
    return { ok: true, message: "Informações visíveis ao cliente atualizadas." };
  } catch {
    return invalid;
  }
}

export async function rotateDecision(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireAdmin();
  try {
    const id = idValue(form, "id");
    const revoke = form.get("mode") === "revoke";
    const { data, error } = await db.rpc("mct_rotate_decision", { p_order: id, p_revoke: revoke });
    if (error) return rejected;
    revalidatePath(`/admin/ordens/${id}`);
    return revoke ? { ok: true, message: "Código de decisão revogado." } :
      { ok: true, code: data ?? undefined, codePurpose: "decisao" };
  } catch {
    return invalid;
  }
}
