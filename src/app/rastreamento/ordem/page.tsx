import { redirect } from "next/navigation";
import { OrderView } from "../../../components/tracking/order-view";
import { currentTrackingOrder } from "../../../lib/supabase/tracking";

export default async function TrackingOrderPage() {
  const order = await currentTrackingOrder();
  if (!order) redirect("/rastreamento");
  return <main><OrderView order={order} /></main>;
}
