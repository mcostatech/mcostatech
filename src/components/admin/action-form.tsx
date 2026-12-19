"use client";

import { useActionState, useId, useState, type ReactNode } from "react";
import type { ActionState } from "../../lib/forms";
import { orderShareMessage, orderWhatsApp } from "../../lib/contact";
import { TrackingPinOutput } from "./tracking-pin-output";

type Props = {
  action: (previous: ActionState, data: FormData) => Promise<ActionState>;
  label: string;
  children?: ReactNode;
  confirm?: string;
};

export function ActionForm({ action, label, children, confirm }: Props) {
  const [state, submit, pending] = useActionState(action, {});
  const codeField = useId();
  const [copied, setCopied] = useState<{ code: string; message: string }>();
  const [shareOrigin, setShareOrigin] = useState("");
  const link = shareOrigin && state.code ? shareOrigin + "/rastreamento/acesso#" + state.code : "";
  const whatsapp = link && state.share ? orderWhatsApp(state.share.phone, orderShareMessage(state.share, link)) : null;

  async function copy(mode: "code" | "link" | "message") {
    const code = state.code;
    if (!code) return;
    const url = new URL("/rastreamento/acesso", window.location.origin);
    url.hash = code;
    const message = state.codePurpose === "decisao"
      ? `Código para confirmar sua decisão sobre o orçamento da MCosta Tech: ${code}. Use-o na página da sua ordem.`
      : state.share ? orderShareMessage(state.share, url.href) : `Acompanhe sua ordem da MCosta Tech: ${url.href}`;
    const value = mode === "code" ? code : mode === "link" ? url.href : message;
    try {
      await navigator.clipboard.writeText(value);
      setCopied({ code, message: mode === "message" ? "Mensagem copiada." : mode === "link" ? "Link copiado." : "Código copiado." });
    } catch {
      const field = document.getElementById(codeField);
      if (field instanceof HTMLInputElement) field.select();
    }
  }

  return (
    <form className="operational-form" action={submit} onSubmit={(event) => {
      if (confirm && !window.confirm(confirm)) event.preventDefault();
      setShareOrigin(window.location.origin);
    }}>
      <fieldset disabled={pending}>
        {children}
        <button className="btn btn--primary" type="submit" disabled={pending}>
          {pending ? "Aguarde…" : label}
        </button>
      </fieldset>
      {state.message && <p role={state.ok ? "status" : "alert"}>{state.message}</p>}
      {state.trackingPin && <TrackingPinOutput key={state.trackingPin} pin={state.trackingPin} />}
      {state.code && (
        <div className="tracking-code">
          <label htmlFor={codeField}>{state.codePurpose === "decisao" ? "Código de decisão" : "Código de rastreamento"}</label>
          <input id={codeField} value={state.code} readOnly />
          <button className="btn btn--secondary btn--sm" type="button" onClick={() => copy("code")}>Copiar código</button>
          {state.codePurpose === "consulta" && <button className="btn btn--secondary btn--sm" type="button" onClick={() => copy("link")}>Copiar link individual</button>}
          <button className="btn btn--secondary btn--sm" type="button" onClick={() => copy("message")}>Copiar mensagem para WhatsApp</button>
          {whatsapp && <a className="btn btn--primary btn--sm" href={whatsapp} target="_blank" rel="noreferrer">Compartilhar acompanhamento</a>}
          <p role="status">{copied?.code === state.code ? copied.message : "Copie agora para compartilhar com o cliente."}</p>
        </div>
      )}
    </form>
  );
}
