import { randomUUID } from "node:crypto";
import { saveOrderOperation } from "../../app/admin/(protected)/commercial-actions";
import { backupStatusLabels, commercialDate, requestLabels, requestStatusLabels } from "../../lib/commercial";
import { formatDate, formatMoney, statusLabels } from "../../lib/orders";
import type { Order, OrderOperations } from "../../types/database";
import { PickupDetails } from "../tracking/pickup-details";
import { ActionForm } from "./action-form";

function OperationFields({ id, operation }: { id: string; operation: string }) {
  return <><input type="hidden" name="id" value={id} /><input type="hidden" name="operation" value={operation} /></>;
}

function DateField({ label, defaultValue, required = true }: { label: string; defaultValue?: string; required?: boolean }) {
  return <label>{label}<input name="date" type="date" required={required} defaultValue={defaultValue} /></label>;
}

export function ContactChannel({ portal = false }: { portal?: boolean }) {
  return <label>Canal<select name="channel" required defaultValue="">
    <option value="">Selecione</option><option value="whatsapp">WhatsApp</option><option value="email">E-mail</option>
    <option value="telefone">Telefone</option><option value="presencial">Presencial</option>
    {portal && <option value="portal">Portal</option>}
  </select></label>;
}

export function OrderOperationsPanel({ order, operations, backupOperator }: { order: Order; operations: OrderOperations; backupOperator?: string }) {
  const id = order.id;
  const today = commercialDate();
  const returned = Boolean(order.delivered_at || order.returned_on);
  const canReturn = ["pronto_para_retirada", "orcamento_recusado", "cancelado"].includes(order.status);
  const pickup = operations.pickup;
  const noticeOperation = pickup ? "lembrete" : "retirada";
  return <>
    <details className="admin-panel" open={pickup !== null}>
      <summary><strong>Retirada, devolução e armazenamento</strong></summary>
      {pickup ? <PickupDetails pickup={pickup} /> : <p>A contagem começa com a comunicação comprovada de disponibilidade.</p>}
      {!pickup && returned && <p>Entrega ou devolução registrada em {formatDate(order.delivered_at ?? order.returned_on)}.</p>}
      {operations.policyVersion && <p>Política associada à ordem. Ciência em {formatDate(order.storage_informed_on)}. Referência: {order.storage_acceptance_reference}</p>}
      {!returned && !pickup && !operations.policyVersion && operations.activePolicyVersion && <details className="admin-details">
        <summary>Registrar política informada previamente</summary>
        <ActionForm action={saveOrderOperation} label="Registrar ciência da política">
          <OperationFields id={id} operation="politica" />
          <DateField label="Data da informação prévia" />
          <label>Referência da ciência ou do acordo<textarea name="reference" required maxLength={1000} /></label>
          <label className="check-field"><input type="checkbox" name="confirmed" required /> A política vigente foi apresentada e acordada antes do atendimento</label>
        </ActionForm>
      </details>}
      {canReturn && !returned && <>
        <details className="admin-details">
          <summary>{pickup ? "Registrar novo aviso" : "Registrar comunicação de disponibilidade"}</summary>
          <ActionForm action={saveOrderOperation} label={pickup ? "Registrar aviso" : "Confirmar comunicação"} confirm="Confirma a comunicação informada?">
            <OperationFields id={id} operation={noticeOperation} />
            <DateField label="Data da comunicação" defaultValue={today} /><ContactChannel />
            <label>Referência ou evidência<textarea name="reference" required maxLength={1000} /></label>
            {!pickup && <label className="check-field"><input type="checkbox" name="confirmed" required /> O equipamento estava efetivamente disponível</label>}
          </ActionForm>
        </details>
        {pickup && <details className="admin-details">
          <summary>Prorrogar prazo acordado</summary>
          <ActionForm action={saveOrderOperation} label="Registrar prorrogação">
            <OperationFields id={id} operation="prorrogar" />
            <DateField label="Nova data limite" />
            <label>Referência do acordo<textarea name="reference" required maxLength={1000} /></label>
          </ActionForm>
        </details>}
        <details className="admin-details">
          <summary>Confirmar devolução ou retirada</summary>
          <ActionForm action={saveOrderOperation} label="Registrar devolução" confirm="Confirma que o equipamento já foi devolvido?">
            <OperationFields id={id} operation="devolucao" />
            <DateField label="Data efetiva" defaultValue={today} />
            <label>Referência da entrega ao cliente<textarea name="reference" required maxLength={1000} /></label>
          </ActionForm>
        </details>
      </>}
      {operations.policyVersion && pickup && <details className="admin-details">
        <summary>Rever estimativa ou registrar acordo</summary>
        <ActionForm action={saveOrderOperation} label="Registrar revisão" confirm="Confirma a revisão informada?">
          <OperationFields id={id} operation="armazenamento" />
          <label>Situação<select name="status" required defaultValue=""><option value="">Selecione</option>
            <option value="isenta">Isentar</option><option value="suspensa">Suspender</option><option value="revisada">Registrar valor acordado ou corrigido</option>
          </select></label>
          <label>Valor acordado em reais, quando aplicável<input name="amount" inputMode="decimal" maxLength={10} /></label>
          <label>Motivo e referência do acordo<textarea name="reference" required maxLength={1000} /></label>
          <label className="check-field"><input type="checkbox" name="confirmed" /> A correção de valor foi informada e acordada</label>
        </ActionForm>
      </details>}
    </details>

    <details className="admin-panel">
      <summary><strong>Backup dos arquivos do equipamento</strong></summary>
      <p>Registre somente o acompanhamento técnico e a confirmação de descarte ou devolução dos arquivos.</p>
      <p>{order.backup_status ? backupStatusLabels[order.backup_status] : "Pendente de registro"}</p>
      {backupOperator && <p>Responsável pelo último registro: {backupOperator}.</p>}
      {order.backup_on && <p>Cópia em {formatDate(order.backup_on)}. {order.backup_notes}</p>}
      {operations.retentionDueOn && <p>Retenção até {formatDate(operations.retentionDueOn)}.
        {!order.backup_disposed_on && operations.retentionDueOn < today && " Exclusão pendente de confirmação."}</p>}
      {order.backup_disposed_on && <p>Exclusão ou devolução confirmada em {formatDate(order.backup_disposed_on)}.</p>}
      {order.backup_exception_reason && <p>Conservação excepcional: {order.backup_exception_reason}</p>}
      {!order.backup_disposed_on && <ActionForm action={saveOrderOperation} label="Registrar situação do backup">
        <OperationFields id={id} operation="backup" />
        <label>Situação<select name="status" required defaultValue=""><option value="">Selecione</option>
          {Object.entries(backupStatusLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select></label>
        <DateField label="Data efetiva da cópia ou da exclusão" required={false} />
        <label>Observação técnica ou justificativa<textarea name="notes" maxLength={1000} /></label>
      </ActionForm>}
      {returned && order.backup_on && !order.backup_disposed_on && <details className="admin-details">
        <summary>Registrar exceção de retenção</summary>
        <ActionForm action={saveOrderOperation} label="Registrar conservação excepcional">
          <OperationFields id={id} operation="retencao" />
          <DateField label="Conservar até" />
          <label>Justificativa da conservação<textarea name="notes" required maxLength={1000} /></label>
        </ActionForm>
      </details>}
    </details>

    <details className="admin-panel" open={operations.requests.some((entry) => entry.status !== "concluida")}>
      <summary><strong>Cancelamento, arrependimento e garantia</strong></summary>
      {operations.executionStartedAt && <p>Início efetivo em {formatDate(operations.executionStartedAt)}.</p>}
      {operations.warrantyReference && <p>Referência da garantia de itens e serviços duráveis: {formatDate(operations.warrantyReference)}. Defeitos ocultos e outras circunstâncias legais exigem análise própria.</p>}
      <p>Diagnóstico, recusa e cancelamento antes do início não geram cobrança. Após o início, registre a análise individual e os direitos aplicáveis.</p>
      {operations.requests.map((entry) => <details className="admin-details" key={entry.id}>
        <summary>{requestLabels[entry.kind]} · {requestStatusLabels[entry.status]} · {formatDate(entry.createdAt)}</summary>
        <p>Protocolo <span className="order-message">{entry.id}</span> · {entry.origin === "portal" ? "Portal" : "Equipe"}</p>
        <p>{statusLabels[entry.orderStatus]}{entry.quoteVersion && ` · Orçamento v${entry.quoteVersion}`}{entry.executionStarted ? " · Execução iniciada" : " · Execução não registrada"}</p>
        {entry.reason && <p>{entry.reason}</p>}{entry.customerMessage && <p>Comunicação: {entry.customerMessage}</p>}
        {entry.returnTerms && <p>Devolução: {entry.returnTerms}</p>}
        {entry.refundCents != null && <p>Restituição registrada: {formatMoney(entry.refundCents)}</p>}
        {entry.status !== "concluida" && <ActionForm action={saveOrderOperation} label="Registrar atendimento" confirm="Confirma a atualização do protocolo?">
          <OperationFields id={id} operation="resposta" /><input type="hidden" name="request" value={entry.id} />
          <label>Situação<select name="status" defaultValue="em_atendimento"><option value="em_atendimento">Em atendimento</option><option value="concluida">Concluída</option></select></label>
          <label>Comunicação visível ao cliente<textarea name="notes" maxLength={1000} /></label>
          <label>Condições de devolução ou referência interna<textarea name="reference" maxLength={1000} /></label>
          {entry.kind !== "garantia" && <label>Restituição registrada em reais, se aplicável<input name="amount" inputMode="decimal" maxLength={10} /></label>}
        </ActionForm>}
      </details>)}
      <details className="admin-details">
        <summary>Registrar solicitação recebida por outro canal</summary>
        <ActionForm action={saveOrderOperation} label="Registrar solicitação">
          <OperationFields id={id} operation="solicitacao" /><input type="hidden" name="submission" value={randomUUID()} />
          <label>Tipo<select name="kind" required defaultValue=""><option value="">Selecione</option>
            {Object.entries(requestLabels).map(([value,label]) => <option value={value} key={value}>{label}</option>)}
          </select></label>
          <label>Motivo ou referência, se informado<textarea name="notes" maxLength={1000} /></label>
        </ActionForm>
      </details>
    </details>
  </>;
}
