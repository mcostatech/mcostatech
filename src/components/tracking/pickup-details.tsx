import { formatDate, formatMoney } from "../../lib/orders";
import type { PickupSummary } from "../../types/database";

export function PickupDetails({ pickup }: { pickup: PickupSummary }) {
  return <>
    <dl className="order-dates">
      <div><dt>Disponibilidade comunicada</dt><dd>{formatDate(pickup.noticeOn)}</dd></div>
      <div><dt>Prazo de retirada</dt><dd>{formatDate(pickup.deadline)}</dd></div>
      {pickup.deliveredOn ? <div><dt>Retirada ou devolução</dt><dd>{formatDate(pickup.deliveredOn)}</dd></div> :
        <div><dt>Situação</dt><dd>{pickup.daysRemaining !== null && pickup.daysRemaining < 0
          ? "Prazo ultrapassado · combine a devolução"
          : pickup.daysRemaining === 0 ? "O prazo termina hoje" : `${pickup.daysRemaining} dias restantes`}</dd></div>}
      {pickup.policyVersion != null && <>
        <div><dt>Política de guarda</dt><dd>Versão {pickup.policyVersion}</dd></div>
        <div><dt>Guarda gratuita</dt><dd>{pickup.freeDays} dias corridos</dd></div>
        <div><dt>Início da eventual taxa</dt><dd>{formatDate(pickup.chargeStartsOn)}</dd></div>
        <div><dt>Dias corridos de guarda</dt><dd>{pickup.elapsed}</dd></div>
        {pickup.billableDays !== null && <div><dt>Dias sujeitos à taxa</dt><dd>{pickup.billableDays}</dd></div>}
        {pickup.estimatedCents !== null && <div><dt>Estimativa de armazenamento</dt><dd>{formatMoney(pickup.estimatedCents)}</dd></div>}
        {pickup.agreedCents !== null && <div><dt>Valor acordado e registrado</dt><dd>{formatMoney(pickup.agreedCents)}</dd></div>}
        {pickup.review === "isenta" && <div><dt>Guarda</dt><dd>Isenta</dd></div>}
        {pickup.review === "suspensa" && <div><dt>Guarda</dt><dd>Taxa suspensa</dd></div>}
      </>}
    </dl>
    {pickup.conditions && <p className="order-message">{pickup.conditions}</p>}
  </>;
}
