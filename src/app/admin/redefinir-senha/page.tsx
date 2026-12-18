import { ActionForm } from "../../../components/admin/action-form";
import { requireAdmin } from "../../../lib/supabase/server";
import { updatePassword } from "../auth-actions";

export default async function ResetPage() {
  await requireAdmin();
  return (
    <main className="container section access-page">
      <h1>Redefinir senha</h1>
      <ActionForm action={updatePassword} label="Atualizar senha">
        <label>Nova senha<input name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} /></label>
      </ActionForm>
    </main>
  );
}
