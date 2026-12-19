import type { ReactNode } from "react";
import { SiteLogo } from "../site-logo";
import { ThemeToggle } from "../theme-toggle";

export function AuthCard({ title, children, back }: {
  title: string;
  children: ReactNode;
  back?: { href: string; label: string };
}) {
  return <main className="auth-page">
    <section className="admin-panel auth-card" aria-labelledby="auth-title">
      <header className="auth-card__brand"><SiteLogo href="/" /><ThemeToggle /></header>
      <h1 id="auth-title">{title}</h1>
      {children}
      {back && <p><a href={back.href} className="text-link">{back.label}</a></p>}
    </section>
  </main>;
}
