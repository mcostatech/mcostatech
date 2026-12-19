import { AccessShell } from "../../components/tracking/access-shell";
import { TrackingLookup } from "../../components/tracking/lookup";
import { TrackingNotices } from "../../components/tracking/notices";
import { gatewaySecret, supabaseConfig } from "../../lib/supabase/config";
import { publicNotices } from "../../lib/supabase/tracking";
import { trackingPinConfigured } from "../../lib/supabase/tracking-pin";

export default async function TrackingPage() {
  const available = Boolean(supabaseConfig() && gatewaySecret() && trackingPinConfigured());
  return (
    <AccessShell>
      <TrackingNotices items={available ? await publicNotices() : []} />
      {available ? <TrackingLookup /> : <p role="status">Consulta indisponível neste ambiente.</p>}
    </AccessShell>
  );
}
