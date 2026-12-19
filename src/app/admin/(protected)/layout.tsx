import type { ReactNode } from "react";
import { requireAdmin } from "../../../lib/supabase/server";
import { AdminShell } from "../../../components/admin/admin-shell";

export default async function ProtectedLayout({ children }: { children: ReactNode }) {
  const { db, id } = await requireAdmin();
  const { data } = await db.from("administrators").select("name").eq("id", id).maybeSingle();
  return <AdminShell name={data?.name ?? "Administrador"}>{children}</AdminShell>;
}
