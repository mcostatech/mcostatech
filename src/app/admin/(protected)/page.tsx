import Link from "next/link";
import { requireAdmin } from "../../../lib/supabase/server";
import { statusLabels, formatDate } from "../../../lib/orders";
import type { OrderStatus } from "../../../types/database";
import { AdminPageHeader } from "../../../components/admin/record-fields";
import { AdminTable, CustomerCell, orderListColumns } from "../../../components/admin/list";
import { UiIcon } from "../../../components/ui-icon";

const indicators: OrderStatus[] = [
  "em_diagnostico", "aguardando_aprovacao", "em_manutencao", "aguardando_pecas", "pronto_para_retirada",
];

export default async function Dashboard() {
  const { db } = await requireAdmin();
  const [active, recent, ...counts] = await Promise.all([
    db.from("service_orders").select("id", { count: "exact", head: true }).not("status", "in", "(entregue,cancelado)"),
    db.from("service_orders").select(orderListColumns).order("received_at", { ascending: false }).limit(8),
    ...indicators.map((status) => db.from("service_orders").select("id", { count: "exact", head: true }).eq("status", status)),
  ]);

  return (
    <>
      <AdminPageHeader title="Visão geral" createHref="/admin/ordens/nova" createLabel="Nova ordem de serviço" />
      {[active, recent, ...counts].some((result) => result.error) && <p role="alert">Alguns dados do painel estão indisponíveis.</p>}
      <ul className="admin-metrics" aria-label="Indicadores de ordens">
        {[{ key: "abertas", title: "Ordens abertas", count: active.count }, ...indicators.map((status, index) => ({
          key: status, title: statusLabels[status], count: counts[index].count,
        }))].map(({ key, title, count }) => <li key={key}>
          <Link href={"/admin/ordens?status=" + key} className="admin-metric">
            <span>{title}</span><strong>{count ?? "—"}</strong><UiIcon name="arrow" />
          </Link>
        </li>)}
      </ul>
      <section className="admin-panel">
        <header className="admin-toolbar">
          <h2>Ordens recentes</h2>
          <Link className="btn btn--primary btn--sm" href="/admin/ordens">Ver todas as ordens</Link>
        </header>
        {!recent.error && <AdminTable label="Ordens recentes" columns={["Ordem", "Cliente", "Status", "Recebimento"]} empty="Nenhuma ordem registrada."
          rows={(recent.data ?? []).map((order) => ({ id: order.id, cells: [
            <Link className="text-link" href={"/admin/ordens/" + order.id}>{order.order_number}</Link>,
            <CustomerCell customer={order.customer} />,
            <span className="status-tag" data-status={order.status}>{statusLabels[order.status]}</span>,
            formatDate(order.received_at),
          ] }))} />}
      </section>
    </>
  );
}
