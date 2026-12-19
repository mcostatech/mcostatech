import Link from "next/link";
import type { ReactNode } from "react";

export type Filters = Record<string, string | string[] | undefined>;
export const pageSize = 20;
export const orderListColumns = "id,order_number,status,received_at,customer:customers!service_orders_customer_id_fkey(id,name)";

export function CustomerCell({ customer }: { customer: { id: string; name: string } | null | undefined }) {
  return customer ? <Link className="text-link" href={`/admin/clientes/${customer.id}`}>{customer.name}</Link> : <span className="admin-muted">Vínculo indisponível</span>;
}

export function filterValue(value: string | string[] | undefined) {
  return typeof value === "string" ? value.trim().slice(0, 120) : "";
}

export function listFilter(filters: Filters) {
  const search = filterValue(filters.q);
  const page = Math.min(10000, Math.max(1, Number.parseInt(filterValue(filters.p), 10) || 1));
  return { search, page, first: (page - 1) * pageSize, last: page * pageSize - 1 };
}

export function searchPattern(value: string) {
  return `%${value.replace(/[\\%_]/g, "\\$&")}%`;
}

export function Pager({ path, filters, page, count }: { path: string; filters: Filters; page: number; count: number }) {
  const pages = Math.max(1, Math.ceil(count / pageSize));
  function address(target: number) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      const text = filterValue(value);
      if (key !== "p" && text) query.set(key, text);
    }
    query.set("p", String(target));
    return `${path}?${query}`;
  }

  return (
    <nav className="admin-pager" aria-label="Paginação">
      {page > 1 && <Link className="text-link" href={address(page - 1)}>Anterior</Link>}
      <span>Página {page} de {pages}</span>
      {page < pages && <Link className="text-link" href={address(page + 1)}>Próxima</Link>}
    </nav>
  );
}

export function ListFilter({ search, label, children }: { search: string; label: string; children?: ReactNode }) {
  return (
    <form className="admin-filter" method="get">
      <label>{label}<input name="q" type="search" defaultValue={search} maxLength={120} /></label>
      {children}
      <button className="btn btn--secondary btn--sm" type="submit">Pesquisar</button>
    </form>
  );
}

export function AdminTable({ label, columns, rows, empty }: {
  label: string; columns: string[]; rows: { id: string; cells: ReactNode[] }[]; empty: string;
}) {
  if (!rows.length) return <p className="admin-empty">{empty}</p>;
  return <div className="admin-table-wrap">
    <table className="admin-table" role="table" aria-label={label}>
      <thead role="rowgroup"><tr role="row">{columns.map((column) => <th role="columnheader" scope="col" key={column}>{column}</th>)}</tr></thead>
      <tbody role="rowgroup">{rows.map(({ id, cells }) => <tr role="row" key={id}>{cells.map((cell, index) =>
        <td role="cell" key={columns[index]}><span aria-hidden="true" className="admin-cell-label">{columns[index]}</span><div>{cell}</div></td>)}</tr>)}</tbody>
    </table>
  </div>;
}

export function SortFilter({ value, recent = false }: { value: string; recent?: boolean }) {
  return <label>Ordenação<select name="ordem" defaultValue={value}>
    <option value="">{recent ? "Mais recentes primeiro" : "A–Z"}</option>
    <option value="inversa">{recent ? "Mais antigas primeiro" : "Z–A"}</option>
  </select></label>;
}
