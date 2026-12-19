import type { CSSProperties } from "react";
import { formatDate, statusLabels } from "../../lib/orders";
import { trackingSteps } from "../../lib/tracking-flow";
import type { TrackingResult } from "../../types/database";

const markerPaths = {
  recorded: "m4.5 8 2.3 2.3 4.7-4.7",
  current: "M8 6v4m-2-2h4",
  waiting: "M8 4.5v3.7l2.2 1.5M13.5 8A5.5 5.5 0 1 1 2.5 8a5.5 5.5 0 0 1 11 0Z",
  closed: "m5 5 6 6m0-6-6 6",
  upcoming: "",
  unrecorded: "",
};

const dayFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric",
});

export function OrderTimeline({ order }: {
  order: Pick<TrackingResult, "status" | "timeline" | "receivedAt" | "deliveredAt">;
}) {
  const steps = trackingSteps(order);
  return (
    <section className="order-card order-timeline" aria-labelledby="order-timeline-title">
      <h2 id="order-timeline-title">Etapas do atendimento</h2>
      <ol className="order-steps" role="list">
        {steps.map(({ status, label, state, isCurrent, date, description }, index) => {
          const next = steps[index + 1];
          const connected = state === "recorded" && next && (next.state === "recorded" || next.isCurrent);
          const caption = state === "closed" ? "Encerrada" : isCurrent && state !== "recorded" ? "Etapa atual" : null;
          const marker = markerPaths[state];
          return (
            <li className="order-step" key={status} data-state={state} data-link={connected ? "recorded" : undefined}
              aria-current={isCurrent ? "step" : undefined} style={{ "--step-index": index } as CSSProperties}>
              <span className="order-step__mark" aria-hidden="true">
                {marker ? <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path d={marker} stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
                </svg> : <span className="order-step__dot" />}
              </span>
              <div className="order-step__card">
                {caption && <span className="order-step__badge">{caption}</span>}
                <strong className="order-step__title">{label}</strong>
                {state === "recorded" ? <span className="order-step__detail">
                  {date ? <>Concluída em <time dateTime={date}>{dayFormatter.format(new Date(date))}</time></> : "Concluída"}
                </span> : description && <span className="order-step__detail">{description}</span>}
                {state === "upcoming" && <span className="sr-only">Etapa futura</span>}
                {state === "unrecorded" && <span className="sr-only">Etapa sem atualização</span>}
              </div>
            </li>
          );
        })}
      </ol>
      {order.timeline.length > 1 && (
        <details className="order-history">
          <summary>Ver histórico de atualizações</summary>
          <ol className="admin-list">{order.timeline.map((entry, index) => (
            <li key={`${entry.date}-${index}`}>
              <strong>{statusLabels[entry.status]}</strong> · {formatDate(entry.date)}
              {entry.message && <p>{entry.message}</p>}
            </li>
          ))}</ol>
        </details>
      )}
    </section>
  );
}
