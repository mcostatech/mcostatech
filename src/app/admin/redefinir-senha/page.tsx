import { ActionForm } from "../../../components/admin/action-form";
import { AuthCard } from "../../../components/admin/auth-card";
import { PasswordField } from "../../../components/admin/password-field";
import { requireAdmin } from "../../../lib/supabase/server";
import { updatePassword } from "../auth-actions";

export default async function ResetPage() {
  await requireAdmin();
  return (
    <AuthCard title="Redefinir senha" back={{ href: "/admin/login", label: "Voltar ao acesso administrativo" }}>
      <ActionForm action={updatePassword} label="Atualizar senha">
        <PasswordField reset />
      </ActionForm>
    </AuthCard>
  );
}
