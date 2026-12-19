import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm } from "../../../components/admin/action-form";
import { AuthCard } from "../../../components/admin/auth-card";
import { PasswordField } from "../../../components/admin/password-field";
import { activeAdmin } from "../../../lib/supabase/server";
import { gatewaySecret, supabaseConfig } from "../../../lib/supabase/config";
import { signIn } from "../auth-actions";

export default async function LoginPage() {
  if (await activeAdmin()) redirect("/admin");
  const configured = Boolean(supabaseConfig() && gatewaySecret());
  return (
    <AuthCard title="Acesso administrativo" back={{ href: "/", label: "Voltar à MCosta Tech" }}>
      {configured ? (
        <>
          <ActionForm action={signIn} label="Entrar">
            <label>E-mail<input name="email" type="email" autoComplete="username" required maxLength={254} /></label>
            <PasswordField />
          </ActionForm>
          <p><Link className="text-link" href="/admin/recuperar">Esqueci minha senha</Link></p>
        </>
      ) : <p role="status">Área administrativa indisponível neste ambiente.</p>}
    </AuthCard>
  );
}
