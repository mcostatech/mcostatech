import Link from "next/link";
import { ActionForm } from "../../../../../components/admin/action-form";
import { filterValue, searchPattern, type Filters } from "../../../../../components/admin/list";
import { EquipmentFields } from "../../../../../components/admin/record-fields";
import { isId } from "../../../../../lib/forms";
import { requireAdmin } from "../../../../../lib/supabase/server";
import { createEquipment } from "../../actions";

export default async function NewEquipment({ searchParams }: { searchParams: Promise<Filters> }) {
  const { db } = await requireAdmin();
  const filters = await searchParams;
  const requested = filterValue(filters.cliente);
  const query = filterValue(filters.q);
  let customers = db.from("customers").select("id,name").is("archived_at", null).order("name").limit(80);
  if (isId(requested)) customers = customers.eq("id", requested);
  else if (query) customers = customers.ilike("name", searchPattern(query));
  const { data, error } = await customers;
  return (
    <>
      <h1>Novo equipamento</h1>
      {!requested && <form method="get" className="admin-filter">
        <label>Pesquisar cliente<input type="search" name="q" defaultValue={query} maxLength={120} /></label>
        <button className="btn btn--secondary btn--sm" type="submit">Pesquisar</button>
      </form>}
      {error ? <p role="alert">Não foi possível consultar clientes.</p> : data?.length ? (
        <ActionForm action={createEquipment} label="Cadastrar equipamento">
          <label>Cliente
            <select name="customer" required defaultValue={isId(requested) ? requested : ""}>
              <option value="">Selecione um cliente</option>
              {data.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
            </select>
          </label>
          <EquipmentFields />
        </ActionForm>
      ) : <p>Nenhum cliente ativo disponível. <Link className="text-link" href="/admin/clientes">Ver clientes</Link></p>}
    </>
  );
}
