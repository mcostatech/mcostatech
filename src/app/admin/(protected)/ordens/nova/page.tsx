import { randomUUID } from "node:crypto";
import { OrderWizard } from "../../../../../components/admin/order-wizard";
import { AdminPageHeader } from "../../../../../components/admin/record-fields";
import { filterValue, type Filters } from "../../../../../components/admin/list";
import { isId } from "../../../../../lib/forms";
import { requireAdmin } from "../../../../../lib/supabase/server";

export default async function NewOrder({ searchParams }: { searchParams: Promise<Filters> }) {
  const { db } = await requireAdmin();
  const filters = await searchParams;
  const requested = filterValue(filters.equipamento);
  const equipment = isId(requested)
    ? (await db.from("equipment").select("id,kind,brand,model,technical_specs,customer_id").eq("id", requested).maybeSingle()).data
    : null;
  const owner = equipment
    ? (await db.from("customers").select("id,name").eq("id", equipment.customer_id).is("archived_at", null).maybeSingle()).data
    : null;
  return <>
    <AdminPageHeader title="Nova ordem de serviço" />
    <OrderWizard request={randomUUID()}
      initialCustomer={owner ? { ...owner, phoneHint: null } : undefined}
      initialEquipment={owner && equipment ? {
        id: equipment.id, kind: equipment.kind, brand: equipment.brand, model: equipment.model, technical_specs: equipment.technical_specs,
      } : undefined} />
  </>;
}
