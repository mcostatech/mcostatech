import { ActionForm } from "../../../components/admin/action-form";
import { AuthCard } from "../../../components/admin/auth-card";
import { requestRecovery } from "../auth-actions";

export default function RecoverPage() {
  return (
    <AuthCard title="Recuperar acesso" back={{ href: "/admin/login", label: "Voltar ao login" }}>
      <ActionForm action={requestRecovery} label="Solicitar instruções">
        <label>E-mail cadastrado<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
      </ActionForm>
    </AuthCard>
  );
}
