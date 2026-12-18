import Link from "next/link";
import type { ReactNode } from "react";
import { leaveTracking } from "../../app/rastreamento/actions";
import { contact, orderHelp } from "../../lib/contact";
import { equipmentSpecFields, splitEquipmentSpecs } from "../../lib/equipment-specs";
import { formatDate, formatMoney, statusLabels } from "../../lib/orders";
import { statusAdvice } from "../../lib/tracking-flow";
import type { TrackingResult } from "../../types/database";
import { SiteLogo } from "../site-logo";
import { ThemeToggle } from "../theme-toggle";
import { UiIcon } from "../ui-icon";
import { PortalDecision, PrintOrder } from "./order-controls";
import { TrackingNotices } from "./notices";
import { OrderTimeline } from "./order-timeline";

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
    { label: "Orçamento disponibilizado", value: quote?.issuedAt },
    { label: quote?.approval?.decision === "recusado" ? "Recusa registrada" : "Aprovação registrada", value: quote?.approval?.date },
    { label: "Previsão de conclusão", value: order.expectedDate },
    { label: "Disponível para retirada", value: order.readyAt },
    { label: "Entrega registrada", value: order.deliveredAt },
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
          <p>{statusAdvice[order.status]}</p>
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
            {quote.discountCents > 0 && <p>Desconto: {formatMoney(quote.discountCents)}</p>}
            <p className="order-total"><strong>Total</strong><strong>{formatMoney(quote.totalCents)}</strong></p>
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

      {quote?.terms && <OrderCard title={`${quote.terms.title} · Versão ${quote.terms.version}`}>
        <p className="order-message">{quote.terms.body}</p>
      </OrderCard>}

      <footer className="order-footer">
        <p>MCosta Tech · {contact.region}</p>
        <nav className="order-actions print-hidden" aria-label="Links da ordem">
          {help && <a className="text-link" href={help} rel="noreferrer">Contato sobre esta ordem</a>}
          <Link className="text-link" href="/">Página institucional</Link>
          <Link className="text-link" href="/privacidade">Privacidade</Link>
          {!preview && <form action={leaveTracking}><button type="submit" className="text-link">Encerrar consulta</button></form>}
        </nav>
      </footer>
    </article>
  );
}
