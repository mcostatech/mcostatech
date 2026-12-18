import Link from "next/link";
import type { ReactNode } from "react";
import { contactLinks } from "../../lib/contact";
import { SiteLogo } from "../site-logo";
import { ThemeToggle } from "../theme-toggle";
import { UiIcon } from "../ui-icon";

export function AccessShell({ children, individual = false }: { children: ReactNode; individual?: boolean }) {
  return (
    <main className="access-page">
      <header className="access-top"><SiteLogo href="/" /><ThemeToggle /></header>
      <section className="order-card access-card" aria-labelledby="access-title">
        <span className="access-shield"><UiIcon name="shield" /></span>
        <h1 id="access-title">Acesso protegido</h1>
        <p className="admin-muted">Confirme os dados do atendimento para acompanhar sua ordem de serviço.</p>
        {children}
        <p className="access-safety">Use a opção de lembrar somente em um dispositivo de confiança.</p>
      </section>
      <footer className="access-footer">
        <a className="text-link" href={contactLinks.whatsapp.href}>Precisa de ajuda? Fale pelo WhatsApp</a>
        <Link className="text-link" href={individual ? "/rastreamento" : "/"}>
          {individual ? "Usar a consulta manual" : "Voltar ao site"}
        </Link>
      </footer>
    </main>
  );
}
