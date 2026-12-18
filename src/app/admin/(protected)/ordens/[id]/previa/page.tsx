import { notFound } from "next/navigation";
import { OrderView } from "../../../../../../components/tracking/order-view";
import { isId } from "../../../../../../lib/forms";
import { requireAdmin } from "../../../../../../lib/supabase/server";
import "../../../../../../styles/tracking.css";

export default async function OrderPreview({ params }: { params: Promise<{ id: string }> }) {
  const { db } = await requireAdmin();
  const { id } = await params;
  if (!isId(id)) notFound();
  const { data, error } = await db.rpc("mct_preview_order", { p_order: id });
  if (error) throw new Error("Prévia indisponível");
  if (!data) notFound();
  return <OrderView order={data} preview />;
}
