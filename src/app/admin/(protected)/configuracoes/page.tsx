import { ActionForm } from "../../../../components/admin/action-form";
import { weekdays } from "../../../../lib/calendar";
import { paymentLabels } from "../../../../lib/commercial";
import { formatDate, formatMoney } from "../../../../lib/orders";
import { termsDraft } from "../../../../lib/terms-draft";
import { requireAdmin } from "../../../../lib/supabase/server";
import type { CalendarClosure } from "../../../../types/database";
import { estimateDate, publishTerms, saveClosure, saveCommercial, saveHours } from "../operation-actions";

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
  const [hours, closures, terms, commercial] = await Promise.all([
    db.from("operating_hours").select("*").order("weekday"),
    db.from("calendar_closures").select("*").order("starts_on", { ascending: false }).limit(100),
    db.from("service_terms").select("*").order("version", { ascending: false }).limit(50),
    db.rpc("mct_commercial_settings"),
  ]);
  const settings = commercial.data;
  return <>
    <h1>Configurações operacionais</h1>
    {[hours, closures, terms, commercial].some(({ error }) => error) && <p role="alert">Algumas configurações estão indisponíveis.</p>}
    <section className="admin-panel">
      <h2>Expediente em São Paulo</h2>
      <p>Domingos e feriados mediante agendamento. Cadastre no calendário os feriados e recessos confirmados para excluí-los das estimativas.</p>
      {hours.data?.length ? <ul className="admin-list">{hours.data.filter((entry) => entry.weekday !== 0).map((entry) => (
        <li key={entry.weekday}>{weekdays[entry.weekday]} · {entry.active ? `${entry.opens_at.slice(0, 5)} às ${entry.closes_at.slice(0, 5)}` : "Sem expediente"}</li>
      ))}</ul> : <p>Expediente ainda não cadastrado.</p>}
      <ActionForm action={saveHours} label="Salvar dia de funcionamento">
        <label>Dia da semana<select name="weekday">{weekdays.slice(1).map((day, index) => <option key={day} value={index + 1}>{day}</option>)}</select></label>
        <label>Abertura<input name="opens" type="time" required /></label>
        <label>Fechamento<input name="closes" type="time" required /></label>
        <label className="check-field"><input name="active" type="checkbox" defaultChecked /> Dia de funcionamento</label>
      </ActionForm>
    </section>
    {settings && <>
      <section className="admin-panel">
        <h2>Condições comerciais</h2>
        <ul className="admin-list">
          <li>Diagnóstico gratuito. Pagamento na conclusão, salvo acordo no orçamento.</li>
          <li>Formas aceitas: {Object.values(paymentLabels).join(", ")}.</li>
          <li>Retirada em {settings.pickupDays} dias após comunicação comprovada.</li>
          <li>Retenção dos arquivos copiados por {settings.backupDays} dias após a entrega.</li>
          <li>Garantia legal de {settings.warrantyDays} dias para serviços e produtos duráveis, observadas as exceções legais.</li>
        </ul>
        <ActionForm action={saveCommercial} label="Salvar prazo para novos orçamentos">
          <input type="hidden" name="mode" value="prazo" />
          <label>Validade após o recebimento (dias corridos)<input name="days" type="number" min={7} max={365} required defaultValue={settings.quoteDays} /></label>
        </ActionForm>
      </section>
      <section className="admin-panel">
        <h2>Guarda e armazenamento</h2>
        <p>Guarda gratuita por {settings.storageFreeDays} dias. Prazo padrão de retirada de {settings.pickupDays} dias.</p>
        <p>{settings.policyVersion ? `Política ${settings.policyVersion} · vigência a partir de ${formatDate(settings.storageEffectiveOn)}.` : "Cobrança desabilitada."} Valor padrão em preparação: {formatMoney(settings.storageDailyCents)} por dia.</p>
        <ActionForm action={saveCommercial} label="Salvar valor padrão">
          <input type="hidden" name="mode" value="valor" />
          <label>Valor diário em reais<input name="daily" inputMode="decimal" required maxLength={10} defaultValue={(settings.storageDailyCents / 100).toFixed(2).replace(".", ",")} /></label>
        </ActionForm>
        {settings.storageTermsId ? <details className="admin-details">
          <summary>Autorizar nova versão de armazenamento</summary>
          <ActionForm action={saveCommercial} label="Ativar política para novos atendimentos"
            confirm="Confirma o valor, a proporcionalidade e a comunicação prévia desta versão?">
            <input type="hidden" name="mode" value="ativar" />
            <label>Valor diário em reais<input name="daily" inputMode="decimal" required maxLength={10} defaultValue={(settings.storageDailyCents / 100).toFixed(2).replace(".", ",")} /></label>
            <label>Data de início<input name="effective" type="date" required /></label>
            <label>Condições previamente informadas<textarea name="conditions" required maxLength={1500} /></label>
            <label>Limite máximo em reais, se acordado<input name="maximum" inputMode="decimal" maxLength={10} /></label>
            <label className="check-field"><input name="confirmed" type="checkbox" required /> Confirmo autorização expressa, termos definitivos e informação prévia antes da contratação</label>
          </ActionForm>
        </details> : <p>A ativação depende de termos definitivos com condições de guarda expressamente autorizadas.</p>}
        {settings.policyVersion !== null && <ActionForm action={saveCommercial} label="Desativar para novas ordens" confirm="Desativar para novas ordens e preservar o histórico?">
          <input type="hidden" name="mode" value="desativar" />
        </ActionForm>}
      </section>
      <section className="admin-panel">
        <h2>Identificação do prestador</h2>
        <p>Pessoa física. Preencha em sessão administrativa autorizada. A identificação só integra o documento de contratação após a publicação expressa de uma versão.</p>
        <p>{settings.providerReady ? "Identificação registrada." : "Identificação legal pendente."}</p>
        <ActionForm action={saveCommercial} label="Salvar identificação">
          <input type="hidden" name="mode" value="identificacao" />
          <label>Nome civil<input name="name" required maxLength={120} autoComplete="off" /></label>
          <label>CPF<input name="cpf" required maxLength={20} inputMode="numeric" autoComplete="off" /></label>
          <label>Endereço físico para a contratação<textarea name="address" required maxLength={500} autoComplete="off" /></label>
        </ActionForm>
      </section>
    </>}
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
      <details className="admin-details"><summary>Minuta comercial para conferência</summary>
        <p className="order-message">{termsDraft}</p>
      </details>
      {settings?.providerReady ? <ActionForm action={publishTerms} label="Publicar versão" confirm="Confirma a autorização do responsável e a identificação aplicável à contratação?">
        <label>Título<input name="title" required maxLength={120} defaultValue="Termos de prestação de serviços" /></label>
        <label>Texto aprovado<textarea name="body" required maxLength={9000} rows={12} defaultValue={termsDraft} /></label>
        <label className="check-field"><input name="confirmed" type="checkbox" required /> Texto e identificação aprovados expressamente pela MCosta Tech</label>
        <label className="check-field"><input name="storage_confirmed" type="checkbox" /> A aprovação inclui a política de guarda e armazenamento desta versão</label>
      </ActionForm> : <p>Complete a identificação do prestador antes de publicar termos definitivos.</p>}
      {terms.data?.length ? terms.data.map((version) => <details className="admin-panel" key={version.id}>
        <summary>Versão {version.version} · {version.title} · {formatDate(version.published_at)}</summary>
        <p className="order-message">{version.body}</p>
      </details>) : <p>Nenhuma versão publicada.</p>}
    </section>
  </>;
}
