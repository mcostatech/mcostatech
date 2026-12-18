import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "../../../../../components/admin/action-form";
import { AdminPageHeader, EquipmentFields } from "../../../../../components/admin/record-fields";
import { isId } from "../../../../../lib/forms";
import { statusLabels } from "../../../../../lib/orders";
import { requireAdmin } from "../../../../../lib/supabase/server";
import { updateEquipment } from "../../actions";

export default async function EquipmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { db } = await requireAdmin();
  const { id } = await params;
  if (!isId(id)) notFound();

  const [equipment, orders] = await Promise.all([
    db.from("equipment").select("*").eq("id", id).maybeSingle(),
    db.from("service_orders").select("id,order_number,status").eq("equipment_id", id).order("received_at", { ascending: false }).limit(50),
  ]);
  if (equipment.error) throw new Error("Consulta indisponível");
  if (!equipment.data) notFound();
  const item = equipment.data;
  const { data: customer } = await db.from("customers").select("id,name,archived_at").eq("id", item.customer_id).maybeSingle();

  return (
    <>
      <AdminPageHeader title={[item.kind, item.brand, item.model].filter(Boolean).join(" ")}
        createHref={customer && !customer.archived_at ? `/admin/ordens/nova?equipamento=${id}` : undefined} createLabel="Abrir ordem" />
      {customer && <p>Cliente: <Link className="text-link" href={`/admin/clientes/${customer.id}`}>{customer.name}</Link></p>}
      <div className="admin-sections admin-sections--two">
        <section className="admin-panel">
          <h2>Dados do equipamento</h2>
          {customer?.archived_at ? <p>O cliente deste equipamento está arquivado.</p> : (
            <ActionForm action={updateEquipment} label="Salvar equipamento">
              <input type="hidden" name="id" value={id} />
              <EquipmentFields value={item} />
            </ActionForm>
          )}
        </section>
        <section className="admin-panel">
          <h2>Histórico de atendimentos</h2>
          {orders.error ? <p role="alert">Histórico indisponível.</p> : orders.data?.length ? (
            <ul className="admin-list">{orders.data.map((order) => (
              <li key={order.id}>
                <Link className="text-link" href={`/admin/ordens/${order.id}`}>{order.order_number}</Link>
                {" · "}{statusLabels[order.status]}
              </li>
            ))}</ul>
          ) : <p>Nenhum atendimento registrado.</p>}
        </section>
      </div>
    </>
  );
}
