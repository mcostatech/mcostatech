import Link from "next/link";
import { AdminTable, CustomerCell, ListFilter, Pager, SortFilter, filterValue, listFilter, searchPattern, type Filters } from "../../../../components/admin/list";
import { AdminPageHeader } from "../../../../components/admin/record-fields";
import { requireAdmin } from "../../../../lib/supabase/server";

export default async function EquipmentList({ searchParams }: { searchParams: Promise<Filters> }) {
  const { db } = await requireAdmin();
  const filters = await searchParams;
  const { search, page, first, last } = listFilter(filters);
  const sort = filterValue(filters.ordem);
  let query = db.from("equipment").select("id,kind,brand,model,customer:customers!equipment_customer_id_fkey(id,name)", { count: "exact" }).order("kind", { ascending: sort !== "inversa" }).order("id").range(first, last);
  if (search) query = query.ilike("kind", searchPattern(search));
  const { data, count, error } = await query;
  return (
    <>
      <AdminPageHeader title="Equipamentos" createHref="/admin/equipamentos/novo" createLabel="Novo equipamento" />
      <ListFilter search={search} label="Tipo de equipamento"><SortFilter value={sort} /></ListFilter>
      {error ? <p role="alert">Não foi possível carregar os equipamentos.</p> : (
        <>
          <AdminTable label="Equipamentos" columns={["Equipamento", "Cliente", "Marca", "Modelo"]} empty="Nenhum equipamento encontrado com estes filtros."
            rows={(data ?? []).map((item) => ({ id: item.id, cells: [
              <Link className="text-link" href={"/admin/equipamentos/" + item.id}>{item.kind}</Link>,
              <CustomerCell customer={item.customer} />,
              item.brand || "—", item.model || "—",
            ] }))} />
          <Pager path="/admin/equipamentos" filters={filters} page={page} count={count ?? 0} />
        </>
      )}
    </>
  );
}
