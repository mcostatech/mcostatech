import Link from "next/link";
import { AdminTable, CustomerCell, ListFilter, Pager, SortFilter, filterValue, listFilter, orderListColumns, searchPattern, type Filters } from "../../../../components/admin/list";
import { AdminPageHeader } from "../../../../components/admin/record-fields";
import { operationQueues } from "../../../../lib/commercial";
import { formatDate, isOrderStatus, statusLabels } from "../../../../lib/orders";
import { requireAdmin } from "../../../../lib/supabase/server";

export default async function OrdersPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const { db } = await requireAdmin();
  const filters = await searchParams;
  const { search, page, first, last } = listFilter(filters);
  const status = filterValue(filters.status);
  const queue = filterValue(filters.pendencia);
  const from = filterValue(filters.de);
  const to = filterValue(filters.ate);
  const sort = filterValue(filters.ordem);
  let query = db.from("service_orders").select(orderListColumns, { count: "exact" }).order("received_at", { ascending: sort === "inversa" }).order("id").range(first, last);
  if (search) query = query.ilike("order_number", searchPattern(search));
  if (isOrderStatus(status)) query = query.eq("status", status);
  if (status === "abertas") query = query.not("status", "in", "(entregue,cancelado)");
  if (/^\d{4}-\d{2}-\d{2}$/.test(from)) query = query.gte("received_at", `${from}T00:00:00-03:00`);
  if (/^\d{4}-\d{2}-\d{2}$/.test(to)) query = query.lte("received_at", `${to}T23:59:59.999999-03:00`);
  const queueResult = Object.hasOwn(operationQueues, queue) && await db.rpc("mct_order_queue", {
    p_queue: queue, p_search: search, p_status: isOrderStatus(status) || status === "abertas" ? status : "",
    p_from: /^\d{4}-\d{2}-\d{2}$/.test(from) ? from : null,
    p_to: /^\d{4}-\d{2}-\d{2}$/.test(to) ? to : null,
    p_inverse: sort === "inversa", p_offset: first, p_limit: last - first + 1,
  });
  const queuedOrders = queueResult ? queueResult.data?.items ?? [] : [];
  const result = queueResult
    ? queuedOrders.length ? await db.from("service_orders").select(orderListColumns).in("id", queuedOrders.map((order) => order.id)) : null
    : await query;
  const queuedById = new Map(result?.data?.map((order) => [order.id, order]));
  const data = queueResult ? queuedOrders.flatMap(({ id }) => queuedById.get(id) ?? []) : result?.data ?? [];
  const count = queueResult ? queueResult.data?.count : result?.count;
  const error = (queueResult && queueResult.error) || result?.error;

  return (
    <>
      <AdminPageHeader title="Ordens de serviço" createHref="/admin/ordens/nova" createLabel="Nova ordem" />
      <ListFilter search={search} label="Número da ordem">
        <label>Status<select name="status" defaultValue={status}>
          <option value="">Todos</option>
          <option value="abertas">Ordens abertas</option>
          {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label>Pendência<select name="pendencia" defaultValue={queue}>
          <option value="">Todas</option>
          {Object.entries(operationQueues).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label>Recebidas de<input name="de" type="date" defaultValue={from} /></label>
        <label>Recebidas até<input name="ate" type="date" defaultValue={to} /></label>
        <SortFilter value={sort} recent />
      </ListFilter>
      {error ? <p role="alert">Não foi possível consultar as ordens. Confira o período.</p> : (
        <>
          <AdminTable label="Ordens de serviço" columns={["Ordem", "Cliente", "Status", "Recebimento"]} empty="Nenhuma ordem encontrada com estes filtros."
            rows={data.map((order) => ({ id: order.id, cells: [
              <Link className="text-link" href={"/admin/ordens/" + order.id}>{order.order_number}</Link>,
              <CustomerCell customer={order.customer} />,
              <span className="status-tag" data-status={order.status}>{statusLabels[order.status]}</span>,
              formatDate(order.received_at),
            ] }))} />
          <Pager path="/admin/ordens" filters={filters} page={page} count={count ?? 0} />
        </>
      )}
    </>
  );
}
