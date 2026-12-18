import Link from "next/link";
import { ActionForm } from "../../../components/admin/action-form";
import { requestRecovery } from "../auth-actions";

export default function RecoverPage() {
  return (
    <main className="container section access-page">
      <h1>Recuperar acesso</h1>
      <ActionForm action={requestRecovery} label="Solicitar instruções">
        <label>E-mail cadastrado<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
      </ActionForm>
      <Link className="text-link" href="/admin/login">Voltar ao login</Link>
    </main>
  );
}
