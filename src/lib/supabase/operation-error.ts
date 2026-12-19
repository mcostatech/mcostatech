import type { PostgrestError } from "@supabase/supabase-js";

export const incompatibleDatabase = "O banco de dados está em uma versão incompatível com esta aplicação. Verifique as migrations do ambiente.";
export const unpublishedTerms = "Para emitir o orçamento, publique os termos definitivos em Configurações operacionais.";

const incompatibleCodes = ["PGRST202", "PGRST204", "PGRST205", "42883", "42P01", "42703"];
const temporaryCodes = ["", "PGRST000", "PGRST001", "PGRST002", "PGRST003", "40001", "57014", "57P01"];
const knownMessages = new Map([
  ["Publique termos definitivos para emitir", unpublishedTerms],
  ["Ordem fora da etapa de orçamento", "A etapa atual da OS não permite emitir um orçamento."],
  ["Orçamento não está em decisão", "Esta versão não está mais aguardando uma decisão. Atualize a ordem para conferir a versão vigente."],
  ["Recebimento inválido ou já registrado", "Confira a data, o canal e a referência. O recebimento pode já ter sido registrado."],
  ["Condições do orçamento inválidas", "Confira as formas de pagamento, as despesas adicionais e as datas previstas do orçamento."],
  ["Desconto acima do orçamento", "O desconto deve ser menor ou igual ao total dos itens e das despesas adicionais."],
  ["Itens inválidos", "Confira a descrição, a quantidade e o valor de cada item do orçamento."],
  ["Cliente indisponível", "O cliente selecionado está indisponível. Atualize a busca e selecione um cadastro ativo."],
  ["Dados de contato inválidos", "Confira o telefone com DDD e o CPF, se informado."],
]);

export function operationError(error: Pick<PostgrestError, "code" | "message">, fallback: string) {
  if (incompatibleCodes.includes(error.code)) return incompatibleDatabase;
  if (temporaryCodes.includes(error.code) || error.code.startsWith("08")) {
    return "Houve uma falha temporária de comunicação. Atualize a página para conferir o resultado antes de tentar novamente.";
  }
  // Só mensagens conhecidas do banco podem ser traduzidas para o painel.
  return (error.code === "P0001" ? knownMessages.get(error.message) : undefined) ?? fallback;
}
