import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm } from "../../../components/admin/action-form";
import { activeAdmin } from "../../../lib/supabase/server";
import { gatewaySecret, supabaseConfig } from "../../../lib/supabase/config";
import { signIn } from "../auth-actions";

export default async function LoginPage() {
  if (await activeAdmin()) redirect("/admin");
  const configured = Boolean(supabaseConfig() && gatewaySecret());
  return (
    <main className="container section access-page">
      <h1>Acesso administrativo</h1>
      {configured ? (
        <>
          <ActionForm action={signIn} label="Entrar">
            <label>E-mail<input name="email" type="email" autoComplete="username" required maxLength={254} /></label>
            <label>Senha<input name="password" type="password" autoComplete="current-password" required maxLength={256} /></label>
          </ActionForm>
          <p><Link className="text-link" href="/admin/recuperar">Recuperar acesso</Link></p>
        </>
      ) : <p role="status">Área administrativa indisponível neste ambiente.</p>}
      <p><Link href="/" className="text-link">Voltar à MCosta Tech</Link></p>
    </main>
  );
}
