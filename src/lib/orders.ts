import type { OrderStatus } from "../types/database";
import { commercialTimeZone } from "./commercial";

export const statusLabels: Record<OrderStatus, string> = {
  recebido: "Recebido",
  em_diagnostico: "Em diagnóstico",
  aguardando_aprovacao: "Aguardando aprovação",
  orcamento_aprovado: "Orçamento aprovado",
  em_manutencao: "Em manutenção",
  aguardando_pecas: "Aguardando peças",
  em_testes_finais: "Em testes finais",
  pronto_para_retirada: "Pronto para retirada",
  entregue: "Entregue",
  orcamento_recusado: "Orçamento recusado",
  cancelado: "Cancelado",
};

const nextStatuses: Record<OrderStatus, OrderStatus[]> = {
  recebido: ["em_diagnostico", "cancelado"],
  em_diagnostico: ["cancelado"],
  aguardando_aprovacao: ["cancelado"],
  orcamento_aprovado: ["em_manutencao", "cancelado"],
  em_manutencao: ["aguardando_pecas", "em_testes_finais", "cancelado"],
  aguardando_pecas: ["em_manutencao", "cancelado"],
  em_testes_finais: ["em_manutencao", "pronto_para_retirada", "cancelado"],
  pronto_para_retirada: ["entregue"],
  entregue: [],
  orcamento_recusado: ["em_diagnostico", "cancelado"],
  cancelado: [],
};

export const quoteStatuses: OrderStatus[] = [
  "em_diagnostico", "aguardando_aprovacao", "orcamento_aprovado",
  "em_manutencao", "aguardando_pecas", "em_testes_finais",
];

export function availableStatuses(status: OrderStatus) {
  return nextStatuses[status];
}

export function isOrderStatus(value: string | undefined): value is OrderStatus {
  return typeof value === "string" && Object.hasOwn(statusLabels, value);
}

export function formatMoney(cents: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}

export function formatDate(value: string | null) {
  if (!value) return "—";
  if (value.length === 10) return value.split("-").reverse().join("/");
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: commercialTimeZone, dateStyle: "short", timeStyle: "short",
  }).format(new Date(value));
}
