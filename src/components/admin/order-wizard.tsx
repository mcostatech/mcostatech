"use client";

import { useActionState, useRef, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { createOrder, findOrderCustomers, findOrderEquipment } from "../../app/admin/(protected)/actions";
import { normalizeCpf, normalizePhone } from "../../lib/customer";
import { equipmentSpecFieldLength, equipmentSpecFields } from "../../lib/equipment-specs";
import type { OrderCustomer, OrderEquipment } from "../../types/database";
import { TrackingPinOutput } from "./tracking-pin-output";

const steps = ["Cliente", "Equipamento", "Recebimento", "Revisão"] as const;
const customerFields = [
  ["name", "Nome completo", "text", 120], ["phone", "Telefone com DDD", "tel", 30],
  ["cpf", "CPF opcional", "text", 20], ["email", "E-mail opcional", "email", 254],
] as const;
const machineFields = [
  ["kind", "Tipo", 80], ["brand", "Marca", 100], ["model", "Modelo", 100], ["serial_number", "Número de série", 150],
] as const;
const intakeFields = [
  ["reported_problem", "Problema relatado", 3000], ["intake_condition", "Estado físico do equipamento", 2000],
  ["damage", "Avarias identificadas", 2000], ["accessories", "Acessórios recebidos", 2000],
  ["intake_notes", "Observações de recebimento", 2000], ["internal_notes", "Observações internas", 4000],
] as const;

function machineName(item: OrderEquipment) {
  return [item.kind, item.brand, item.model].filter(Boolean).join(" · ");
}

export function OrderWizard({ request, initialCustomer, initialEquipment }: {
  request: string; initialCustomer?: OrderCustomer; initialEquipment?: OrderEquipment;
}) {
  const [phase, setPhase] = useState(0);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [customerMode, setCustomerMode] = useState<"existing" | "new">("existing");
  const [equipmentMode, setEquipmentMode] = useState<"existing" | "new">("existing");
  const [customer, setCustomer] = useState(initialCustomer);
  const [equipment, setEquipment] = useState(initialEquipment);
  const [customers, setCustomers] = useState<OrderCustomer[]>();
  const [equipmentList, setEquipmentList] = useState<OrderEquipment[]>();
  const [lookup, setLookup] = useState("");
  const [equipmentLookup, setEquipmentLookup] = useState("");
  const [feedback, setFeedback] = useState("");
  const [selectionNotice, setSelectionNotice] = useState("");
  const [searching, startSearch] = useTransition();
  const [state, submitOrder, pending] = useActionState(createOrder, {});
  const heading = useRef<HTMLHeadingElement>(null);
  const searchSequence = useRef(0);

  function field(name: string) {
    return { name, value: draft[name] ?? "", onChange: (event: { target: { value: string } }) => {
      const value = event.target.value;
      setDraft((previous) => ({ ...previous, [name]: value }));
    } };
  }

  function selectCustomer(item?: OrderCustomer) {
    if (customer?.id !== item?.id && equipment) setSelectionNotice("O equipamento anterior foi removido. Escolha um equipamento deste cliente.");
    if (customer?.id !== item?.id) {
      setEquipment(undefined);
      setEquipmentList(undefined);
      setEquipmentLookup("");
    }
    setCustomer(item);
  }

  function changeStep(next: number) {
    setFeedback("");
    setPhase(next);
    requestAnimationFrame(() => heading.current?.focus());
  }

  function searchCustomers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const sequence = ++searchSequence.current;
    setFeedback("");
    startSearch(async () => {
      const result = await findOrderCustomers(lookup);
      if (searchSequence.current !== sequence) return;
      setCustomers(result.data);
      if (result.error) setFeedback("Não foi possível pesquisar os clientes.");
    });
  }

  function loadEquipment(owner: OrderCustomer, query = "") {
    const sequence = ++searchSequence.current;
    startSearch(async () => {
      const result = await findOrderEquipment(owner.id, query);
      if (searchSequence.current !== sequence) return;
      setEquipmentList(result.data);
      if (result.error) setFeedback("Não foi possível consultar os equipamentos deste cliente.");
    });
  }

  function advance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phase === 0) {
      if (customerMode === "existing" && !customer) return setFeedback("Selecione o cliente para continuar.");
      if (customerMode === "new" && !normalizePhone(draft.phone ?? "")) return setFeedback("Informe um telefone válido com DDD.");
      if (customerMode === "new" && draft.cpf && !normalizeCpf(draft.cpf)) return setFeedback("Confira o CPF informado.");
      if (customerMode === "existing" && customer) loadEquipment(customer);
    }
    if (phase === 1 && equipmentMode === "existing" && !equipment) return setFeedback("Selecione o equipamento para continuar.");
    changeStep(phase + 1);
  }

  if (state.orderId) return <section className="admin-panel">
    <h2 role="status">Ordem criada</h2>
    {state.trackingPin ? <TrackingPinOutput pin={state.trackingPin} /> :
      <p>Esta abertura já foi registrada. Se precisar de um novo PIN, emita-o no acompanhamento da ordem.</p>}
    <Link className="btn btn--primary" href={`/admin/ordens/${state.orderId}?criada=1`}>Abrir ordem de serviço</Link>
  </section>;

  return (
    <section className="admin-panel order-wizard" aria-labelledby="wizard-title">
      <ol className="wizard-steps">
        {steps.map((step, index) => <li key={step} aria-current={phase === index ? "step" : undefined}
          data-complete={index < phase}><span>{index + 1}</span>{step}</li>)}
      </ol>
      <h2 id="wizard-title" tabIndex={-1} ref={heading}>{steps[phase]}</h2>
      {phase === 0 && <>
        <fieldset className="wizard-modes"><legend className="sr-only">Cadastro do cliente</legend>
          <label><input type="radio" name="customer-choice" checked={customerMode === "existing"}
            onChange={() => { setCustomerMode("existing"); setEquipmentMode("existing"); }} /> Cliente existente</label>
          <label><input type="radio" name="customer-choice" checked={customerMode === "new"}
            onChange={() => { selectCustomer(undefined); setCustomerMode("new"); setEquipmentMode("new"); }} /> Novo cliente</label>
        </fieldset>
        {customerMode === "existing" && <>
          <form className="admin-filter" onSubmit={searchCustomers}>
            <label>Nome, telefone ou CPF<input type="search" value={lookup} onChange={(event) => setLookup(event.target.value)} minLength={2} maxLength={120} required /></label>
            <button className="btn btn--secondary" type="submit" disabled={searching}>Pesquisar</button>
          </form>
          {searching ? <p role="status">Pesquisando…</p> : customers?.length ? <ul className="wizard-results">{customers.map((item) =>
            <li key={item.id}><button type="button" aria-pressed={customer?.id === item.id} onClick={() => selectCustomer(item)}>
              <strong>{item.name}</strong>{item.phoneHint && <span>Telefone {item.phoneHint}</span>}
            </button></li>)}</ul> : customers && <p>Nenhum cliente encontrado. Revise a busca ou cadastre o cliente.</p>}
          {customer && <p className="wizard-selection">Selecionado: <strong>{customer.name}</strong></p>}
        </>}
      </>}
      {phase === 1 && customerMode === "existing" && <>
        <p>Cliente <strong>{customer?.name}</strong></p>
        {selectionNotice && <p role="status">{selectionNotice}</p>}
        <fieldset className="wizard-modes"><legend className="sr-only">Cadastro do equipamento</legend>
          <label><input type="radio" name="equipment-choice" checked={equipmentMode === "existing"} onChange={() => setEquipmentMode("existing")} /> Equipamento existente</label>
          <label><input type="radio" name="equipment-choice" checked={equipmentMode === "new"} onChange={() => setEquipmentMode("new")} /> Novo equipamento</label>
        </fieldset>
        {equipmentMode === "existing" && customer && <>
          <form className="admin-filter" onSubmit={(event) => { event.preventDefault(); loadEquipment(customer, equipmentLookup); }}>
            <label>Pesquisar tipo<input type="search" value={equipmentLookup} onChange={(event) => setEquipmentLookup(event.target.value)} maxLength={120} /></label>
            <button className="btn btn--secondary" type="submit" disabled={searching}>Pesquisar</button>
          </form>
          {searching && <p role="status">Carregando equipamentos…</p>}
          {equipmentList?.length ? <ul className="wizard-results">{equipmentList.map((item) =>
            <li key={item.id}><button type="button" aria-pressed={equipment?.id === item.id} onClick={() => { setEquipment(item); setSelectionNotice(""); }}>
              <strong>{machineName(item)}</strong>{item.technical_specs && <span>{item.technical_specs}</span>}
            </button></li>)}</ul> : equipmentList && <p>Nenhum equipamento encontrado para este cliente.</p>}
          {equipment && <p className="wizard-selection">Selecionado: <strong>{machineName(equipment)}</strong></p>}
        </>}
      </>}
      {phase < 3 ? <form className="operational-form" onSubmit={advance}>
        <fieldset className="wizard-fields">
          {phase === 0 && customerMode === "new" && customerFields.map(([name, label, type, max]) =>
            <label key={name}>{label}<input {...field(name)} type={type} maxLength={max}
              required={name === "name" || name === "phone"} inputMode={name === "cpf" ? "numeric" : undefined} /></label>)}
          {phase === 1 && equipmentMode === "new" && <>
            {machineFields.map(([name, label, max]) => <label key={name}>{label}
              <input {...field(name)} maxLength={max} required={name === "kind"} /></label>)}
            {equipmentSpecFields.map(([name, label]) => <label key={name}>{label}
              <input {...field(name)} maxLength={equipmentSpecFieldLength} />
            </label>)}
            <label className="wizard-full">Outras especificações<textarea {...field("technical_specs")} maxLength={2200} /></label>
          </>}
          {phase === 2 && <>
            <p className="wizard-full admin-muted">Os dados de recebimento ficam no painel. Na página da ordem, você escolhe o que o cliente poderá ver.</p>
            <label>Data de recebimento<input type="date" {...field("received_on")} /></label>
            <label>Previsão inicial<input type="date" {...field("expected")} /></label>
            {intakeFields.map(([name, label, max]) => <label key={name} className={name === "reported_problem" ? "wizard-full" : undefined}>
              {label}<textarea {...field(name)} maxLength={max} required={name === "reported_problem"} />
            </label>)}
          </>}
        </fieldset>
        {feedback && <p className="form-feedback" role="alert">{feedback}</p>}
        <div className="wizard-actions">
          {phase > 0 && <button type="button" className="btn btn--secondary" onClick={() => changeStep(phase - 1)}>Voltar</button>}
          <button type="submit" className="btn btn--primary">Continuar</button>
        </div>
      </form> : <form className="operational-form" action={submitOrder}>
        <dl className="wizard-review">
          <div><dt>Cliente</dt><dd>{customerMode === "new" ? draft.name : customer?.name}</dd></div>
          <div><dt>Equipamento</dt><dd>{equipmentMode === "new" ? [draft.kind, draft.brand, draft.model].filter(Boolean).join(" · ") : equipment && machineName(equipment)}</dd></div>
          <div><dt>Problema relatado</dt><dd>{draft.reported_problem}</dd></div>
          <div><dt>Acessórios</dt><dd>{draft.accessories || "Sem registro"}</dd></div>
          <div><dt>Condições de recebimento</dt><dd>{[draft.intake_condition, draft.damage, draft.intake_notes].filter(Boolean).join(" · ") || "Sem registro"}</dd></div>
          <div><dt>Status inicial</dt><dd>Recebido</dd></div>
        </dl>
        <input type="hidden" name="request" value={request} />
        <input type="hidden" name="customer_mode" value={customerMode} />
        <input type="hidden" name="equipment_mode" value={equipmentMode} />
        <input type="hidden" name="customer" value={customer?.id ?? ""} />
        <input type="hidden" name="equipment" value={equipment?.id ?? ""} />
        {Object.entries(draft).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
        {state.message && <p className="form-feedback" role="alert">{state.message}</p>}
        {state.duplicate && <label className="check-field">
          <input type="checkbox" name="accept_duplicate" required /> Conferi o cadastro semelhante e confirmo que é outra pessoa.
        </label>}
        <div className="wizard-actions">
          <button type="button" className="btn btn--secondary" disabled={pending} onClick={() => changeStep(2)}>Voltar</button>
          <button type="submit" className="btn btn--primary" disabled={pending}>{pending ? "Criando ordem…" : "Confirmar e criar OS"}</button>
        </div>
      </form>}
    </section>
  );
}
