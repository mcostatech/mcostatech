import type { OrderShare } from "./contact";

export type ActionState = {
  message?: string; ok?: boolean; code?: string; codePurpose?: "consulta" | "decisao";
  duplicate?: boolean; share?: OrderShare;
  trackingPin?: string; orderId?: string;
};

export function textValue(data: FormData, field: string, max: number, required = false) {
  const entry = data.get(field);
  if (entry !== null && typeof entry !== "string") throw new Error("Campo inválido");
  const value = entry?.trim() ?? "";
  if (value.length > max || (required && !value)) throw new Error("Campo inválido");
  return value;
}

export function idValue(data: FormData, field: string) {
  const value = textValue(data, field, 36, true);
  if (!isId(value)) throw new Error("Identificador inválido");
  return value;
}

export function isId(value: string | undefined): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
}

export function dateValue(data: FormData, field: string) {
  const date = textValue(data, field, 10);
  if (!date) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Data inválida");
  const parsed = new Date(date);
  if (!Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== date) throw new Error("Data inválida");
  return date;
}

export function brlCents(value: string) {
  const match = /^(\d{1,7})(?:[,.](\d{1,2}))?$/.exec(value.trim());
  if (!match) throw new Error("Valor inválido");
  const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  if (cents > 100_000_000) throw new Error("Valor inválido");
  return cents;
}
