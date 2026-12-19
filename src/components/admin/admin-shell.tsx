"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { signOut } from "../../app/admin/auth-actions";
import { SiteLogo } from "../site-logo";
import { ThemeToggle } from "../theme-toggle";
import { UiIcon } from "../ui-icon";

const groups = [
  { title: "Gerenciamento", items: [
    { href: "/admin", label: "Visão geral", icon: "overview" },
    { href: "/admin/ordens", label: "Ordens de serviço", icon: "orders" },
    { href: "/admin/clientes", label: "Clientes", icon: "people" },
    { href: "/admin/equipamentos", label: "Equipamentos", icon: "device" },
    { href: "/admin/comunicados", label: "Comunicados", icon: "notice" },
  ] },
  { title: "Sistema", items: [
    { href: "/admin/configuracoes", label: "Configurações", icon: "settings" },
    { href: "/", label: "Visualizar site", icon: "external" },
  ] },
] as const;

function AdminNavigation({ pathname, name, onNavigate }: { pathname: string; name: string; onNavigate?: () => void }) {
  return <>
    <nav className="admin-nav" aria-label="Navegação administrativa">
      {groups.map(({ title, items }) => <div className="admin-nav-group" key={title}>
        <p className="admin-nav-heading">{title}</p>
        {items.map(({ href, label, icon }) => {
          const active = pathname === href || (href !== "/admin" && href !== "/" && pathname.startsWith(href + "/"));
          return <Link key={href} href={href} aria-current={active ? "page" : undefined} title={label} onClick={onNavigate}>
            <UiIcon name={icon} /><span>{label}</span>
          </Link>;
        })}
      </div>)}
    </nav>
    <div className="admin-nav-account">
      <span className="admin-avatar" aria-hidden="true">{name.trim().slice(0, 1).toUpperCase()}</span>
      <div className="admin-identity"><strong title={name}>{name}</strong><span>Administração</span></div>
      <form action={signOut}><button type="submit" className="admin-icon-button" aria-label="Sair" title="Sair"><UiIcon name="logout" /></button></form>
    </div>
  </>;
}

export function AdminShell({ name, children }: { name: string; children: ReactNode }) {
  const pathname = usePathname();
  const [compact, setCompact] = useState<boolean>();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const dialogFocus = useRef<HTMLButtonElement>(null);
  const main = useRef<HTMLElement>(null);
  const restoreScroll = useRef<(() => void) | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try { setCompact(localStorage.getItem("mct-admin-menu") === "compact"); } catch { setCompact(false); }
    });
    const desktop = window.matchMedia("(min-width: 960px)");
    const resize = () => {
      if (desktop.matches && dialog.current?.open) {
        restoreScroll.current?.();
        restoreScroll.current = null;
        dialog.current.close();
      }
    };
    desktop.addEventListener("change", resize);
    return () => {
      window.cancelAnimationFrame(frame);
      desktop.removeEventListener("change", resize);
      restoreScroll.current?.();
    };
  }, []);

  function toggleCompact() {
    const next = !compact;
    setCompact(next);
    try { localStorage.setItem("mct-admin-menu", next ? "compact" : "full"); } catch {}
  }

  function openMenu() {
    const panel = dialog.current;
    if (!panel || panel.open) return;
    const overflow = document.body.style.overflow;
    restoreScroll.current = () => { document.body.style.overflow = overflow; };
    panel.showModal();
    document.body.style.overflow = "hidden";
    dialogFocus.current?.focus();
  }

  function closeMenu() {
    restoreScroll.current?.();
    restoreScroll.current = null;
    if (trigger.current?.getClientRects().length) trigger.current.focus();
  }

  function dismissMenu() {
    closeMenu();
    dialog.current?.close();
  }

  return (
    <div className="admin-workspace" data-compact={compact ?? false}>
      <a href="#admin-conteudo" className="skip-link">Pular para o conteúdo</a>
      <aside className="admin-sidebar" id="admin-menu-desktop">
        <div className="admin-sidebar-brand"><SiteLogo href="/admin" />
          <Link href="/admin" className="admin-compact-brand" aria-label="MCosta Tech — visão geral">M</Link>
        </div>
        <AdminNavigation pathname={pathname} name={name} />
      </aside>
      <div className="admin-shell">
        <header className="admin-bar">
          <div className="admin-bar-start">
            <button type="button" className="admin-icon-button admin-desktop-toggle" aria-controls="admin-menu-desktop"
              aria-expanded={!compact} aria-label={compact ? "Expandir menu" : "Recolher menu"} onClick={toggleCompact}><UiIcon name="menu" /></button>
            <button ref={trigger} type="button" className="admin-icon-button admin-mobile-toggle" aria-haspopup="dialog"
              aria-controls="admin-menu-mobile" aria-label="Abrir menu" onClick={openMenu}><UiIcon name="menu" /></button>
            <span className="admin-bar-label">Painel administrativo</span>
          </div>
          <ThemeToggle />
        </header>
        <main className="admin-page" id="admin-conteudo" ref={main} tabIndex={-1}>{children}</main>
      </div>
      <dialog className="admin-drawer" id="admin-menu-mobile" ref={dialog} onClose={closeMenu}
        onCancel={(event) => { event.preventDefault(); dismissMenu(); }}
        aria-label="Menu administrativo" onClick={(event) => { if (event.target === event.currentTarget) dismissMenu(); }}>
        <div className="admin-drawer-content">
          <header><SiteLogo href="/admin" /><button ref={dialogFocus} type="button" className="admin-icon-button"
            aria-label="Fechar menu" onClick={dismissMenu}><UiIcon name="close" /></button></header>
          <AdminNavigation pathname={pathname} name={name} onNavigate={() => {
            dismissMenu();
            requestAnimationFrame(() => main.current?.focus());
          }} />
        </div>
      </dialog>
    </div>
  );
}
