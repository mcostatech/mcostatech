import { ActionForm } from "../../../../components/admin/action-form";
import { requireAdmin } from "../../../../lib/supabase/server";
import type { Announcement } from "../../../../types/database";
import { saveAnnouncement } from "../operation-actions";
import { NoticeFields } from "../../../../components/admin/notice-fields";
import { formatDate } from "../../../../lib/orders";

function noticeStatus(notice: Announcement, today: string) {
  if (!notice.active) return "Desativado";
  if (notice.starts_on > today) return "Agendado";
  if (notice.ends_on < today) return "Expirado";
  return "Ativo";
}

export default async function Announcements() {
  const { db } = await requireAdmin();
  const { data, error } = await db.from("announcements").select("*").order("starts_on", { ascending: false }).limit(100);
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());
  return <>
    <h1>Comunicados</h1>
    <p className="admin-muted">Publique avisos no acompanhamento para informar recessos, feriados, alterações no atendimento ou interrupções temporárias.</p>
    <div className="admin-sections admin-sections--two">
      <section className="admin-panel">
        <h2>Novo comunicado</h2>
        <ActionForm action={saveAnnouncement} label="Salvar comunicado"><NoticeFields /></ActionForm>
      </section>
      <section className="admin-panel">
        <h2>Comunicados cadastrados</h2>
        {error ? <p role="alert">Comunicados indisponíveis.</p> : data?.length ? data.map((notice) => (
          <details className="admin-details" key={notice.id}>
            <summary><strong>{notice.title}</strong> <span className="status-tag">{noticeStatus(notice, today)}</span></summary>
            <p className="admin-muted">{formatDate(notice.starts_on)} a {formatDate(notice.ends_on)}</p>
            <ActionForm action={saveAnnouncement} label="Salvar alterações"><NoticeFields notice={notice} /></ActionForm>
          </details>
        )) : <p>Nenhum comunicado cadastrado.</p>}
      </section>
    </div>
  </>;
}
