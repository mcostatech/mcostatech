import { AccessShell } from "../../../components/tracking/access-shell";
import { SharedAccess } from "../../../components/tracking/shared-access";

export default function AccessPage() {
  return <AccessShell individual><SharedAccess /></AccessShell>;
}
