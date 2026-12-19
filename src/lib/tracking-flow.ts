import type { OrderStatus, TrackingResult } from "../types/database";

const flowStages: { status: OrderStatus; label: string; upcoming: string; active: string }[] = [
  { status: "recebido", label: "Recebimento", upcoming: "Entrada do equipamento", active: "Equipamento recebido" },
  { status: "em_diagnostico", label: "Diagnóstico", upcoming: "Análise do equipamento", active: "Análise em andamento" },
  { status: "aguardando_aprovacao", label: "Orçamento", upcoming: "Após o diagnóstico", active: "Aguardando aprovação" },
  { status: "orcamento_aprovado", label: "Aprovação", upcoming: "Decisão do cliente", active: "Serviço autorizado" },
  { status: "em_manutencao", label: "Manutenção", upcoming: "Após a aprovação", active: "Serviço em andamento" },
  { status: "em_testes_finais", label: "Testes finais", upcoming: "Verificação do serviço", active: "Verificando o equipamento" },
  { status: "pronto_para_retirada", label: "Retirada", upcoming: "Após os testes", active: "Pronto para retirada" },
  { status: "entregue", label: "Entrega", upcoming: "Confirmação da retirada", active: "Equipamento entregue" },
];

type StepState = "recorded" | "current" | "waiting" | "upcoming" | "unrecorded" | "closed";
type TimelineOrder = Pick<TrackingResult, "status" | "timeline"> & Partial<Pick<TrackingResult, "receivedAt" | "deliveredAt">>;

function stageIndex(status: OrderStatus) {
  const stage = status === "aguardando_pecas" ? "em_manutencao" : status === "orcamento_recusado" ? "orcamento_aprovado" : status;
  return flowStages.findIndex((step) => step.status === stage);
}

export function trackingSteps(order: TimelineOrder) {
  const visited = new Set([0]);
  const completed = new Map<number, string>();
  let previous: number | undefined;

  for (const { status, date } of order.timeline) {
    const index = stageIndex(status);
    if (index < 0) continue;
    if (previous !== undefined && index < previous) {
      // Ao voltar uma etapa, as seguintes passam a pertencer a um novo ciclo.
      for (let later = index; later < flowStages.length; later++) {
        visited.delete(later);
        completed.delete(later);
      }
    }
    if (previous !== undefined && index > previous) completed.set(previous, date);
    visited.add(index);
    previous = index;
  }

  const closed = order.status === "cancelado";
  const activeIndex = closed ? previous ?? 0 : stageIndex(order.status);
  const waiting = order.status === "aguardando_pecas" || order.status === "aguardando_aprovacao";

  return flowStages.map((stage, index) => {
    const isCurrent = index === activeIndex;
    let state: StepState = index < activeIndex ? visited.has(index) ? "recorded" : "unrecorded" : "upcoming";
    let date = index === 0
      ? order.receivedAt ?? order.timeline.find(({ status }) => status === "recebido")?.date
      : completed.get(index);
    let description = state === "upcoming" && !closed ? stage.upcoming : "";
    if (isCurrent) {
      if (order.status === "entregue") {
        state = "recorded";
        date = order.deliveredAt ?? order.timeline.findLast(({ status }) => status === "entregue")?.date;
      } else if (closed || order.status === "orcamento_recusado") {
        state = "closed";
        description = closed ? "Atendimento cancelado" : "Orçamento recusado";
      } else {
        state = waiting ? "waiting" : "current";
        description = order.status === "aguardando_pecas" ? "Aguardando peças" : stage.active;
      }
    }

    return { status: stage.status, label: stage.label, state, isCurrent, description, date: state === "recorded" ? date : undefined };
  });
}

export const statusAdvice: Record<OrderStatus, string> = {
  recebido: "O equipamento foi recebido e aguarda análise técnica.",
  em_diagnostico: "Estamos identificando a causa do problema e avaliando os serviços necessários.",
  aguardando_aprovacao: "Confira a versão atual do orçamento e informe sua decisão para seguirmos com o atendimento.",
  orcamento_aprovado: "A autorização foi registrada. A próxima etapa é a execução dos serviços aprovados.",
  em_manutencao: "A equipe está executando os serviços autorizados.",
  aguardando_pecas: "O atendimento aguarda a disponibilidade de peças.",
  em_testes_finais: "Estamos testando o equipamento após o serviço.",
  pronto_para_retirada: "O equipamento está disponível. Entre em contato para combinar a retirada.",
  entregue: "A entrega do equipamento já foi registrada.",
  orcamento_recusado: "A recusa foi registrada. Entre em contato se precisar alinhar os próximos passos.",
  cancelado: "O atendimento foi encerrado. Entre em contato se precisar de orientação.",
};
