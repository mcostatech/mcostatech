import Link from "next/link";
import { randomUUID } from "node:crypto";
import type { ReactNode } from "react";
import { leaveTracking } from "../../app/rastreamento/actions";
import { contact, orderHelp } from "../../lib/contact";
import { paymentLabels, requestLabels, requestStatusLabels } from "../../lib/commercial";
import { equipmentSpecFields, splitEquipmentSpecs } from "../../lib/equipment-specs";
import { formatDate, formatMoney, statusLabels } from "../../lib/orders";
import { statusAdvice } from "../../lib/tracking-flow";
import type { TrackingResult } from "../../types/database";
import { SiteLogo } from "../site-logo";
import { ThemeToggle } from "../theme-toggle";
import { UiIcon } from "../ui-icon";
import { PortalDecision, PortalRequest, PrintOrder } from "./order-controls";
import { TrackingNotices } from "./notices";
import { OrderTimeline } from "./order-timeline";
import { PickupDetails } from "./pickup-details";

function OrderCard({ title, children }: { title: string; children: ReactNode }) {
  return <section className="order-card"><h2>{title}</h2>{children}</section>;
}

export function OrderView({ order, preview = false }: { order: TrackingResult; preview?: boolean }) {
  const quote = order.quote;
  const latest = order.timeline[order.timeline.length - 1];
  const equipment = [order.equipment.type, order.equipment.brand, order.equipment.model].filter(Boolean).join(" · ");
  const specs = splitEquipmentSpecs(order.equipment.specs);
  const listedSpecs = equipmentSpecFields.filter(([name]) => specs.values[name]);
  const canDecide = quote?.canDecide && quote.terms && !preview;
  const help = orderHelp(order.number);
  const keyDates = [
    { label: "Recebimento", value: order.receivedAt },
    { label: "Previsão de diagnóstico", value: order.expectedDiagnosis },
    { label: "Diagnóstico concluído", value: order.diagnosedOn },
    { label: "Orçamento emitido", value: quote?.issuedAt },
    { label: "Orçamento recebido pelo cliente", value: quote?.receiptOn },
    { label: quote?.approval?.decision === "recusado" ? "Recusa registrada" : "Aprovação registrada", value: quote?.approval?.date },
    { label: "Previsão de conclusão", value: order.expectedDate },
    { label: "Conclusão técnica registrada", value: order.readyAt },
    { label: "Entrega registrada", value: order.pickup?.deliveredOn ?? order.deliveredAt },
  ];
  return (
    <article className="order-portal">
      <header className="order-heading">
        <SiteLogo href="/" />
        <div className="order-heading-actions print-hidden"><ThemeToggle /><PrintOrder /></div>
      </header>

      <section className="order-card order-status" aria-labelledby="order-title">
        <div>
          <p className="admin-muted">Ordem de serviço</p>
          <h1 id="order-title">{order.number}</h1>
          <p>{equipment}</p>
          <p className="admin-muted">Recebido em {formatDate(order.receivedAt)}</p>
        </div>
        <div className="order-stage-summary">
          <p className="order-status-label"><UiIcon name="orders" /><strong>{statusLabels[order.status]}</strong></p>
          <p>{order.pickup?.deliveredOn ? "O equipamento foi retirado ou devolvido." : statusAdvice[order.status]}</p>
          {order.message && <p className="order-message">{order.message}</p>}
          {latest && <p className="admin-muted">Última atualização pública em {formatDate(latest.date)}</p>}
        </div>
      </section>

      <OrderTimeline order={order} />

      <TrackingNotices items={order.notices} />

      <div className="order-card-grid">
        <OrderCard title="Equipamento">
          <p>{equipment}</p>
          {order.equipment.serialHint && <p>Série: {order.equipment.serialHint}</p>}
          {order.equipment.specs && <>
            <h3 className="order-subtitle">Especificações técnicas</h3>
            {listedSpecs.length > 0 && <dl className="order-specs">
              {listedSpecs.map(([name, label]) => <div key={name}><dt>{label}</dt><dd>{specs.values[name]}</dd></div>)}
            </dl>}
            {specs.other && <p className="order-message">{specs.other}</p>}
          </>}
        </OrderCard>
        <OrderCard title="Datas do atendimento">
          <dl className="order-dates">{keyDates.filter((row) => row.value || row.label === "Previsão de conclusão").map((row) => (
            <div key={row.label}><dt>{row.label}</dt><dd>{row.value ? formatDate(row.value) : "A confirmar"}</dd></div>
          ))}</dl>
        </OrderCard>
      </div>

      {order.problem && <OrderCard title="Problema relatado"><p className="order-message">{order.problem}</p></OrderCard>}
      {order.diagnosis && <OrderCard title="Diagnóstico técnico"><p className="order-message">{order.diagnosis}</p></OrderCard>}
      {order.intake && <OrderCard title="Anotações de recebimento"><p className="order-message">{order.intake}</p></OrderCard>}

      <OrderCard title="Orçamento">
        {quote ? (
          <>
            <p className="order-quote-meta"><span className="status-tag">Versão {quote.version}</span> Emitida em {formatDate(quote.issuedAt)}</p>
            {quote.description && <p className="order-message">{quote.description}</p>}
            <ul className="order-quote">
              {quote.items.map((item, index) => (
                <li key={index}>
                  <div><small>{item.kind === "peca" ? "Peça" : "Serviço"}</small><p>{item.description}</p>
                    <p>{item.quantity} × {formatMoney(item.unitCents)}</p>
                  </div>
                  <strong>{formatMoney(item.totalCents)}</strong>
                </li>
              ))}
            </ul>
            <p>Subtotal: {formatMoney(quote.items.reduce((total,item) => total + item.totalCents, 0))}</p>
            {Boolean(quote.additionalCents) && <p>Despesas adicionais: {formatMoney(quote.additionalCents ?? 0)} · {quote.additionalDescription}</p>}
            {quote.discountCents > 0 && <p>Desconto: {formatMoney(quote.discountCents)}</p>}
            <p className="order-total"><strong>Total</strong><strong>{formatMoney(quote.totalCents)}</strong></p>
            {quote.paymentMethods?.length ? <p>Formas de pagamento: {quote.paymentMethods.map((method) => paymentLabels[method]).join(", ")}.</p> : null}
            {quote.paymentCondition && <p>Condição de pagamento: {quote.paymentCondition}.</p>}
            {quote.installments && <p>Parcelamento: {quote.installments}.</p>}
            {quote.expectedStart && <p>Início previsto: {formatDate(quote.expectedStart)}.</p>}
            {quote.expectedFinish && <p>Conclusão prevista no orçamento: {formatDate(quote.expectedFinish)}.</p>}
            {quote.scheduleNotes && <p className="order-message">{quote.scheduleNotes}</p>}
            {quote.awaitingReceipt && <p>A validade começa quando o recebimento do orçamento for confirmado.</p>}
            {quote.validUntil && <p>Validade: {formatDate(quote.validUntil)}{quote.expired ? " · Vencida" : ""}</p>}
            {quote.approval && <p role="status">
              {quote.approval.decision === "aprovado" ? "Orçamento aprovado" : "Orçamento recusado"}
              {" em "}{formatDate(quote.approval.date)}{" · "}
              {quote.approval.origin === "cliente" ? "Decisão registrada pelo cliente no portal" : "Decisão registrada pela equipe"}.
            </p>}
          </>
        ) : <p>O orçamento será exibido quando estiver disponível.</p>}
      </OrderCard>

      {canDecide && quote?.terms && (
        <section className="order-card order-decision print-hidden">
          <h2>Decisão sobre o orçamento</h2>
          <p>Versão {quote.version} · {formatMoney(quote.totalCents)}. Confira os termos e use o código de decisão recebido no atendimento.</p>
          <PortalDecision version={quote.version} termsVersion={quote.terms.version} />
        </section>
      )}

      {quote?.terms && <section className="order-card order-terms">
        <h2>{quote.terms.title} · Versão {quote.terms.version}</h2>
        <p className="order-message">{quote.terms.body}</p>
      </section>}

      {(order.warrantyReference || quote?.warrantyNotes) && <OrderCard title="Garantia">
        {order.warrantyReference && <p>Referência dos 90 dias de garantia legal para serviços e produtos duráveis: {formatDate(order.warrantyReference)}.
          Defeitos ocultos, reclamações formalizadas e outros direitos seguem as regras aplicáveis.</p>}
        {quote?.warrantyNotes && <p className="order-message">{quote.warrantyNotes}</p>}
      </OrderCard>}

      {order.pickup && <OrderCard title="Retirada e devolução">
        <PickupDetails pickup={order.pickup} />
        {!order.pickup.deliveredOn && help && <p className="print-hidden"><a className="text-link" href={help} rel="noreferrer">Combinar retirada ou devolução pelo WhatsApp</a></p>}
      </OrderCard>}

      {!preview && order.requestsAvailable && <section className="order-card print-hidden">
        <h2>Cancelamento, arrependimento e garantia</h2>
        <p>Envie sua solicitação nesta ordem ou use um dos canais de contato. A confirmação e o protocolo aparecem nesta página.</p>
        <PortalRequest submission={randomUUID()} />
        {order.requests?.length ? <ul className="admin-list">
          {order.requests.map((request) => <li key={request.id}>
            <strong>{requestLabels[request.kind]}</strong> · {requestStatusLabels[request.status]}
            <p className="order-message">Protocolo {request.id} · {formatDate(request.createdAt)}</p>
            {request.customerMessage && <p className="order-message">{request.customerMessage}</p>}
          </li>)}
        </ul> : null}
      </section>}

      <footer className="order-footer">
        <p>MCosta Tech · {contact.region}</p>
        <nav className="order-actions print-hidden" aria-label="Links da ordem">
          {help && <a className="text-link" href={help} rel="noreferrer">Contato sobre esta ordem</a>}
          {/* A landing inicia outro documento, com sua política de scripts consentidos. */}
          {// eslint-disable-next-line @next/next/no-html-link-for-pages
          <a className="text-link" href="/">Página institucional</a>}
          <Link className="text-link" href="/privacidade">Privacidade</Link>
          {!preview && <form action={leaveTracking}><button type="submit" className="text-link">Encerrar consulta</button></form>}
        </nav>
      </footer>
    </article>
  );
}
