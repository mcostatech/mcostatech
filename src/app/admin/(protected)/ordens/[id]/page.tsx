import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "../../../../../components/admin/action-form";
import { QuoteItems } from "../../../../../components/admin/quote-items";
import { isId } from "../../../../../lib/forms";
import { availableStatuses, formatDate, formatMoney, quoteStatuses, statusLabels } from "../../../../../lib/orders";
import { gatewaySecret } from "../../../../../lib/supabase/config";
import { requireAdmin } from "../../../../../lib/supabase/server";
import { blockTracking, changeStatus, createQuote, decideQuote, preserveTracking, rotateDecision, shareTracking, updateExposure, updateOrder } from "../../actions";

export default async function OrderPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ criada?: string }>;
}) {
  const { db } = await requireAdmin();
  const { id } = await params;
  if (!isId(id)) notFound();
  const [orderResult, history, quotes, tracking, filters] = await Promise.all([
    db.from("service_orders").select("*").eq("id", id).maybeSingle(),
    db.from("order_history").select("*").eq("order_id", id).order("id", { ascending: false }).limit(100),
    db.from("quotes").select("*").eq("order_id", id).order("version", { ascending: false }).limit(50),
    db.rpc("mct_tracking_admin", { p_order: id }),
    searchParams,
  ]);
  if (orderResult.error) throw new Error("Consulta indisponível");
  if (!orderResult.data) notFound();
  const order = orderResult.data;
  const quoteIds = (quotes.data ?? []).map((quote) => quote.id);
  const [customer, equipment, items, approvals, terms] = await Promise.all([
    db.from("customers").select("id,name").eq("id", order.customer_id).maybeSingle(),
    db.from("equipment").select("id,kind,model").eq("id", order.equipment_id).maybeSingle(),
    quoteIds.length ? db.from("quote_items").select("*").in("quote_id", quoteIds).order("position") : { data: [], error: null },
    quoteIds.length ? db.from("quote_approvals").select("*").in("quote_id", quoteIds) : { data: [], error: null },
    db.from("service_terms").select("id,version,title").order("version", { ascending: false }).limit(50),
  ]);

  const validStatuses = availableStatuses(order.status);
  const latest = quotes.data?.[0];
  const canDecide = order.status === "aguardando_aprovacao" && latest && !approvals.data?.some((entry) => entry.quote_id === latest.id);
  const editable = order.status !== "entregue" && order.status !== "cancelado";

  return (
    <>
      <header className="admin-toolbar">
        <div><h1>{order.order_number}</h1>
          <p><span className="status-tag" data-status={order.status}>{statusLabels[order.status]}</span> · Recebido em {formatDate(order.received_at)}</p>
        </div>
        <Link className="btn btn--secondary btn--sm" href={`/admin/ordens/${id}/previa`}>Ver prévia e imprimir</Link>
      </header>
      {filters.criada === "1" && <p className="form-feedback" role="status">Ordem criada. O código e o link estão em Acompanhamento do cliente.</p>}
      {[customer, equipment, history, quotes, items, approvals, terms].some((result) => result.error) &&
        <p role="alert">Alguns dados desta ordem estão indisponíveis.</p>}
      <div className="admin-sections admin-sections--two">
        <section className="admin-panel">
          <h2>Recebimento</h2>
          {customer.data && <p>Cliente: <Link className="text-link" href={`/admin/clientes/${customer.data.id}`}>{customer.data.name}</Link></p>}
          {equipment.data && <p>Equipamento: <Link className="text-link" href={`/admin/equipamentos/${equipment.data.id}`}>
            {[equipment.data.kind, equipment.data.model].filter(Boolean).join(" ")}
          </Link></p>}
          <p><strong>Problema relatado:</strong> {order.reported_problem}</p>
          <p><strong>Condição:</strong> {order.intake_condition || "—"}</p>
          <p><strong>Acessórios:</strong> {order.accessories || "—"}</p>
          {order.intake_damage && <p><strong>Avarias:</strong> {order.intake_damage}</p>}
          {order.intake_notes && <p><strong>Observações de recebimento:</strong> {order.intake_notes}</p>}
          {order.completed_at && <p>Concluída em {formatDate(order.completed_at)}</p>}
          {order.delivered_at && <p>Entregue em {formatDate(order.delivered_at)}</p>}
        </section>
        <section className="admin-panel">
          <h2>Informações técnicas</h2>
          {editable ? (
            <ActionForm action={updateOrder} label="Salvar informações">
              <input type="hidden" name="id" value={id} />
              <label>Diagnóstico interno<textarea name="diagnosis" maxLength={4000} defaultValue={order.diagnosis ?? ""} /></label>
              <label>Testes realizados<textarea name="tests_performed" maxLength={4000} defaultValue={order.tests_performed ?? ""} /></label>
              <label>Observações internas<textarea name="internal_notes" maxLength={4000} defaultValue={order.internal_notes ?? ""} /></label>
              <label>Previsão confirmada<input type="date" name="expected_date" defaultValue={order.expected_date ?? ""} /></label>
              <label>Mensagem visível no rastreamento<textarea name="public_message" maxLength={1000} defaultValue={order.public_message ?? ""} /></label>
            </ActionForm>
          ) : (
            <>
              <p><strong>Diagnóstico:</strong> {order.diagnosis || "—"}</p>
              <p><strong>Testes:</strong> {order.tests_performed || "—"}</p>
              <p><strong>Observações internas:</strong> {order.internal_notes || "—"}</p>
              <p><strong>Última mensagem pública:</strong> {order.public_message || "—"}</p>
            </>
          )}
        </section>

        {editable && <section className="admin-panel">
          <h2>Dados autorizados para o cliente</h2>
          <ActionForm action={updateExposure} label="Salvar apresentação ao cliente">
            <input type="hidden" name="id" value={id} />
            <label>Problema relatado, versão pública<textarea name="public_problem" maxLength={3000} defaultValue={order.public_problem ?? ""} /></label>
            <label>Diagnóstico em linguagem para o cliente<textarea name="public_diagnosis" maxLength={3000} defaultValue={order.public_diagnosis ?? ""} /></label>
            <label>Anotações autorizadas de recebimento<textarea name="public_intake" maxLength={2000} defaultValue={order.public_intake ?? ""} /></label>
            <label className="check-field"><input name="show_specs" type="checkbox" defaultChecked={order.show_equipment_specs} /> Mostrar especificações verificadas do cadastro</label>
            <label className="check-field"><input name="show_serial" type="checkbox" defaultChecked={order.show_serial_hint} /> Mostrar somente os últimos quatro caracteres da série</label>
            <label>Previsão de diagnóstico<input type="date" name="expected_diagnosis" defaultValue={order.expected_diagnosis ?? ""} /></label>
            <label>Data efetiva do diagnóstico<input type="date" name="diagnosed_on" defaultValue={order.diagnosed_on ?? ""} /></label>
          </ActionForm>
        </section>}

        {validStatuses.length > 0 && <section className="admin-panel">
          <h2>Atualizar status</h2>
          <ActionForm action={changeStatus} label="Registrar mudança">
            <input type="hidden" name="id" value={id} />
            <label>Novo status<select name="status" required defaultValue="">
              <option value="">Selecione</option>
              {validStatuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
            </select></label>
            <label>Nota interna<textarea name="internal_note" maxLength={3000} /></label>
            <label>Mensagem visível no rastreamento<textarea name="public_message" maxLength={1000} /></label>
          </ActionForm>
        </section>}

        {quoteStatuses.includes(order.status) && <section className="admin-panel">
          <h2>{latest ? "Nova versão de orçamento" : "Orçamento"}</h2>
          <ActionForm action={createQuote} label="Emitir versão"
            confirm={latest ? "Emitir outra versão? A execução passa a depender de nova aprovação." : undefined}>
            <input type="hidden" name="id" value={id} />
            <label>Descrição opcional<textarea name="description" maxLength={2000} /></label>
            <label>Validade opcional<input name="valid_until" type="date" /></label>
            <label>Desconto autorizado em reais<input name="discount" inputMode="decimal" maxLength={10} placeholder="0,00" /></label>
            <label>Termos aplicáveis<select name="terms" defaultValue="">
              <option value="">Sem termos publicados associados</option>
              {terms.data?.map((version) => <option value={version.id} key={version.id}>Versão {version.version} · {version.title}</option>)}
            </select></label>
            <QuoteItems />
          </ActionForm>
        </section>}

        {canDecide && latest.terms_id && gatewaySecret() && <section className="admin-panel">
          <h2>Aprovação pelo cliente</h2>
          <p>Compartilhe o código de decisão separadamente do link de consulta. Ele vale por 24 horas e serve somente para esta versão do orçamento.</p>
          <ActionForm action={rotateDecision} label="Emitir código de decisão" confirm="Emitir outro código de decisão? O anterior será invalidado.">
            <input type="hidden" name="id" value={id} />
          </ActionForm>
          <ActionForm action={rotateDecision} label="Revogar código de decisão" confirm="Confirma a revogação dessa autorização?">
            <input type="hidden" name="id" value={id} /><input type="hidden" name="mode" value="revoke" />
          </ActionForm>
        </section>}

        {canDecide && <section className="admin-panel">
          <h2>Decisão sobre a versão {latest.version}</h2>
          <ActionForm action={decideQuote} label="Registrar decisão" confirm="Confirma que esta é a decisão informada pelo cliente?">
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="quote" value={latest.id} />
            <label>Decisão<select name="decision" required defaultValue="">
              <option value="">Selecione</option>
              <option value="aprovado">Aprovado pelo cliente</option><option value="recusado">Recusado pelo cliente</option>
            </select></label>
            <label>Canal<select name="channel" required defaultValue="">
              <option value="">Selecione</option>
              <option value="whatsapp">WhatsApp</option><option value="email">E-mail</option>
              <option value="telefone">Telefone</option><option value="presencial">Presencial</option>
            </select></label>
            <label>Referência da autorização<textarea name="reference" maxLength={1000} required /></label>
          </ActionForm>
        </section>}

        <section className="admin-panel">
          <h2>Acompanhamento do cliente</h2>
          {tracking.error ? <p role="alert">Dados de acompanhamento indisponíveis.</p> :
            tracking.data?.blocked ? <p role="status">Acesso bloqueado por segurança. Consulte o histórico da ordem.</p> :
            tracking.data?.sealed ? <>
              <p>O código acompanha a ordem em todas as etapas. O cliente confirma os seis dígitos antes de ver os dados.</p>
              <ActionForm action={shareTracking} label="Mostrar código e link">
                <input type="hidden" name="id" value={id} />
              </ActionForm>
            </> : tracking.data ? <>
              <p>Para compartilhar novamente, confirme o código original com o link já enviado ao cliente.</p>
              {tracking.data.expiresAt && <p>Validade original {formatDate(tracking.data.expiresAt)}.</p>}
              <ActionForm action={preserveTracking} label="Confirmar código original">
                <input type="hidden" name="id" value={id} />
                <label>Código ou link original<input name="original_code" autoComplete="off" maxLength={300} required /></label>
              </ActionForm>
            </> : <p>Esta ordem ainda não possui um código cadastrado.</p>}
          {tracking.data && !tracking.data.blocked && <details className="admin-details">
            <summary>Bloquear acesso em caso de incidente</summary>
            <ActionForm action={blockTracking} label="Bloquear acompanhamento"
              confirm="Bloquear o código e todas as sessões de consulta desta ordem?">
              <input type="hidden" name="id" value={id} />
              <label>Motivo do bloqueio<textarea name="reason" maxLength={400} required /></label>
            </ActionForm>
          </details>}
        </section>

        <section className="admin-panel">
          <h2>Versões do orçamento</h2>
          {quotes.data?.length ? <ul className="admin-list">{quotes.data.map((quote) => {
            const decision = approvals.data?.find((entry) => entry.quote_id === quote.id);
            return (
              <li key={quote.id}>
                <details>
                  <summary>Versão {quote.version} · {formatMoney(quote.total_cents)} · {decision?.decision ?? (quote.id === latest?.id ? "Sem decisão" : "Substituída")}</summary>
                  <p>Emitida em {formatDate(quote.issued_at)}{quote.valid_until ? ` · Validade ${formatDate(quote.valid_until)}` : ""}</p>
                  {quote.description && <p>{quote.description}</p>}
                  <ul>{items.data?.filter((item) => item.quote_id === quote.id).map((item) => (
                    <li key={item.id}>{item.quantity} × {item.description} · {formatMoney(item.total_cents)}</li>
                  ))}</ul>
                  {decision && <p>{decision.origin === "cliente" ? "Decisão pelo portal" : "Registro da equipe"} · {decision.channel} · {formatDate(decision.decided_at)} · {decision.reference}</p>}
                </details>
              </li>
            );
          })}</ul> : <p>Nenhum orçamento emitido.</p>}
        </section>

        <section className="admin-panel">
          <h2>Histórico da ordem</h2>
          {history.data?.length ? <ol className="admin-list">{history.data.map((entry) => (
            <li key={entry.id}>
              <strong>{statusLabels[entry.next_status]}</strong> · {formatDate(entry.created_at)}
              {entry.internal_note && <p>{entry.internal_note}</p>}
              {entry.public_message && <p>Mensagem pública: {entry.public_message}</p>}
            </li>
          ))}</ol> : <p>Sem eventos disponíveis.</p>}
        </section>
      </div>
    </>
  );
}
