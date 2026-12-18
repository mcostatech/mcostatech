import Link from "next/link";
import { AdminTable, ListFilter, Pager, SortFilter, filterValue, listFilter, searchPattern, type Filters } from "../../../../components/admin/list";
import { AdminPageHeader } from "../../../../components/admin/record-fields";
import { requireAdmin } from "../../../../lib/supabase/server";

export default async function CustomersPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const { db } = await requireAdmin();
  const filters = await searchParams;
  const { search, page, first, last } = listFilter(filters);
  const sort = filterValue(filters.ordem);
  const status = filterValue(filters.situacao);
  let query = db.from("customers").select("id,name,phone,archived_at", { count: "exact" }).order("name", { ascending: sort !== "inversa" }).order("id").range(first, last);
  if (search) query = query.ilike("name", searchPattern(search));
  if (status === "ativos") query = query.is("archived_at", null);
  if (status === "arquivados") query = query.not("archived_at", "is", null);
  const { data, count, error } = await query;
  return (
    <>
      <AdminPageHeader title="Clientes" createHref="/admin/clientes/novo" createLabel="Novo cliente" />
      <ListFilter search={search} label="Nome do cliente">
        <label>Situação<select name="situacao" defaultValue={status}>
          <option value="">Todos</option><option value="ativos">Ativos</option><option value="arquivados">Arquivados</option>
        </select></label>
        <SortFilter value={sort} />
      </ListFilter>
      {error ? <p role="alert">Não foi possível carregar os clientes.</p> : (
        <>
          <AdminTable label="Clientes" columns={["Cliente", "Telefone", "Situação"]} empty="Nenhum cliente encontrado com estes filtros."
            rows={(data ?? []).map((customer) => ({ id: customer.id, cells: [
              <Link className="text-link" href={"/admin/clientes/" + customer.id}>{customer.name}</Link>,
              customer.phone, <span className="status-tag">{customer.archived_at ? "Arquivado" : "Ativo"}</span>,
            ] }))} />
          <Pager path="/admin/clientes" filters={filters} page={page} count={count ?? 0} />
        </>
      )}
    </>
  );
}
