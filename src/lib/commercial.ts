export const commercialTimeZone = "America/Sao_Paulo";

export const paymentLabels = {
  pix: "Pix",
  debito: "Cartão de débito",
  credito: "Cartão de crédito",
} as const;

export const requestLabels = {
  cancelamento: "Cancelamento do atendimento",
  arrependimento: "Direito de arrependimento",
  garantia: "Solicitação de garantia",
} as const;

export const requestStatusLabels = {
  recebida: "Recebida",
  em_atendimento: "Em atendimento",
  concluida: "Concluída",
} as const;

export const backupStatusLabels = {
  pendente: "Pendente",
  realizado: "Realizado",
  parcial: "Parcialmente realizado",
  impossivel: "Tecnicamente impossibilitado",
  nao_aplicavel: "Não aplicável",
  exclusao_pendente: "Exclusão pendente",
  excluido: "Excluído ou devolvido definitivamente",
} as const;

export const operationQueues = {
  retirada: "Disponíveis para retirada ou devolução",
  proxima: "Retirada nos próximos 7 dias",
  atrasada: "Retirada com prazo ultrapassado",
  entregue: "Equipamentos entregues",
  backups: "Backups com retenção perto do término",
  backups_vencidos: "Backups com retenção vencida",
  solicitacoes: "Solicitações em aberto",
} as const;

export function commercialDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("pt-BR", {
    timeZone: commercialTimeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((entry) => entry.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
