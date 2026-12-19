import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "../../../../../components/admin/action-form";
import { CustomerFields } from "../../../../../components/admin/record-fields";
import { isId } from "../../../../../lib/forms";
import { statusLabels } from "../../../../../lib/orders";
import { requireAdmin } from "../../../../../lib/supabase/server";
import { archiveCustomer, updateCustomer } from "../../actions";

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { db } = await requireAdmin();
  const { id } = await params;
  if (!isId(id)) notFound();
  const [customer, equipment, orders] = await Promise.all([
    db.from("customers").select("*").eq("id", id).maybeSingle(),
    db.from("equipment").select("id,kind,brand,model").eq("customer_id", id).order("kind").limit(100),
    db.from("service_orders").select("id,order_number,status").eq("customer_id", id).order("received_at", { ascending: false }).limit(50),
  ]);
  if (customer.error) throw new Error("Consulta indisponível");
  if (!customer.data) notFound();

  return (
    <>
      <h1>{customer.data.name}</h1>
      {customer.data.archived_at && <p>Cliente arquivado.</p>}
      <div className="admin-sections admin-sections--two">
        <section className="admin-panel">
          <h2>Cadastro</h2>
          <ActionForm action={updateCustomer} label="Salvar cliente">
            <input type="hidden" name="id" value={id} />
            <CustomerFields value={customer.data} />
          </ActionForm>
          {!customer.data.archived_at && (
            <ActionForm action={archiveCustomer} label="Arquivar cliente" confirm="Arquivar este cliente? Novos atendimentos ficarão bloqueados.">
              <input type="hidden" name="id" value={id} />
            </ActionForm>
          )}
        </section>
        <div className="admin-sections">
          <section className="admin-panel">
            <h2>Equipamentos</h2>
            {equipment.error ? <p role="alert">Equipamentos indisponíveis.</p> : equipment.data?.length ? (
              <ul className="admin-list">{equipment.data.map((item) => (
                <li key={item.id}><Link className="text-link" href={`/admin/equipamentos/${item.id}`}>
                  {[item.kind, item.brand, item.model].filter(Boolean).join(" ")}
                </Link></li>
              ))}</ul>
            ) : <p>Nenhum equipamento cadastrado.</p>}
            {!customer.data.archived_at && <Link className="text-link" href={`/admin/equipamentos/novo?cliente=${id}`}>Cadastrar equipamento</Link>}
          </section>
          <section className="admin-panel">
            <h2>Histórico de ordens</h2>
            {orders.error ? <p role="alert">Histórico indisponível.</p> : orders.data?.length ? (
              <ul className="admin-list">{orders.data.map((order) => (
                <li key={order.id}><Link className="text-link" href={`/admin/ordens/${order.id}`}>{order.order_number}</Link>
                  {" · "}{statusLabels[order.status]}</li>
              ))}</ul>
            ) : <p>Nenhuma ordem cadastrada.</p>}
          </section>
        </div>
      </div>
    </>
  );
}
