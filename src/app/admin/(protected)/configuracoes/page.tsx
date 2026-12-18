import { ActionForm } from "../../../../components/admin/action-form";
import { weekdays } from "../../../../lib/calendar";
import { formatDate } from "../../../../lib/orders";
import { requireAdmin } from "../../../../lib/supabase/server";
import type { CalendarClosure } from "../../../../types/database";
import { estimateDate, publishTerms, saveClosure, saveHours } from "../operation-actions";

function ClosureFields({ entry }: { entry?: CalendarClosure }) {
  return <>
    {entry && <input type="hidden" name="id" value={entry.id} />}
    <label>Motivo<input name="reason" maxLength={150} required defaultValue={entry?.reason} /></label>
    <label>Início<input name="starts_on" type="date" required defaultValue={entry?.starts_on} /></label>
    <label>Término<input name="ends_on" type="date" required defaultValue={entry?.ends_on} /></label>
    <label className="check-field"><input name="active" type="checkbox" defaultChecked={entry?.active ?? true} /> Ativo</label>
  </>;
}

export default async function Settings() {
  const { db } = await requireAdmin();
  const [hours, closures, terms] = await Promise.all([
    db.from("operating_hours").select("*").order("weekday"),
    db.from("calendar_closures").select("*").order("starts_on", { ascending: false }).limit(100),
    db.from("service_terms").select("*").order("version", { ascending: false }).limit(50),
  ]);
  return <>
    <h1>Configurações operacionais</h1>
    {[hours, closures, terms].some(({ error }) => error) && <p role="alert">Algumas configurações estão indisponíveis.</p>}
    <section className="admin-panel">
      <h2>Expediente em São Paulo</h2>
      {hours.data?.length ? <ul className="admin-list">{hours.data.map((entry) => (
        <li key={entry.weekday}>{weekdays[entry.weekday]} · {entry.active ? `${entry.opens_at.slice(0, 5)} às ${entry.closes_at.slice(0, 5)}` : "Sem expediente"}</li>
      ))}</ul> : <p>Expediente ainda não cadastrado.</p>}
      <ActionForm action={saveHours} label="Salvar dia de funcionamento">
        <label>Dia da semana<select name="weekday">{weekdays.map((day, index) => <option key={day} value={index}>{day}</option>)}</select></label>
        <label>Abertura<input name="opens" type="time" required /></label>
        <label>Fechamento<input name="closes" type="time" required /></label>
        <label className="check-field"><input name="active" type="checkbox" defaultChecked /> Dia de funcionamento</label>
      </ActionForm>
    </section>
    <section className="admin-panel">
      <h2>Períodos sem expediente</h2>
      <ActionForm action={saveClosure} label="Cadastrar período"><ClosureFields /></ActionForm>
      {closures.data?.map((entry) => <details className="admin-panel" key={entry.id}>
        <summary>{entry.reason} · {formatDate(entry.starts_on)} a {formatDate(entry.ends_on)}</summary>
        <ActionForm action={saveClosure} label="Salvar período"><ClosureFields entry={entry} /></ActionForm>
      </details>)}
    </section>
    <section className="admin-panel">
      <h2>Estimativa por dias de funcionamento</h2>
      <ActionForm action={estimateDate} label="Calcular estimativa interna">
        <label>Data de referência<input name="start" type="date" required /></label>
        <label>Dias úteis<input name="days" type="number" min={0} max={120} required /></label>
      </ActionForm>
    </section>
    <section className="admin-panel">
      <h2>Termos de serviço</h2>
      <ActionForm action={publishTerms} label="Publicar versão" confirm="Confirma que esta versão está autorizada para uso em novos orçamentos?">
        <label>Título<input name="title" required maxLength={120} /></label>
        <label>Texto aprovado<textarea name="body" required maxLength={10000} /></label>
        <label className="check-field"><input name="confirmed" type="checkbox" required /> Texto aprovado pela MCosta Tech</label>
      </ActionForm>
      {terms.data?.length ? terms.data.map((version) => <details className="admin-panel" key={version.id}>
        <summary>Versão {version.version} · {version.title} · {formatDate(version.published_at)}</summary>
        <p className="order-message">{version.body}</p>
      </details>) : <p>Nenhuma versão publicada.</p>}
    </section>
  </>;
}
