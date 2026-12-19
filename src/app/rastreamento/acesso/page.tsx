import { AccessShell } from "../../../components/tracking/access-shell";
import { SharedAccess } from "../../../components/tracking/shared-access";
import { trackingPinConfigured } from "../../../lib/supabase/tracking-pin";

export default function AccessPage() {
  return <AccessShell individual>{trackingPinConfigured() ? <SharedAccess /> :
    <p role="status">Consulta indisponível neste ambiente.</p>}</AccessShell>;
}
