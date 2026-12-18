"use client";

import { useActionState } from "react";
import { decideInPortal } from "../../app/rastreamento/actions";

export function PrintOrder() {
  return <button type="button" className="btn btn--secondary btn--sm print-hidden" onClick={() => window.print()}>
    Imprimir ou salvar PDF
  </button>;
}

export function PortalDecision({ version, termsVersion }: { version: number; termsVersion: number }) {
  const [state, decide, pending] = useActionState(decideInPortal, {});
  return (
    <form className="operational-form" action={decide}>
      <fieldset disabled={pending}>
        <input type="hidden" name="version" value={version} />
        <input type="hidden" name="termsVersion" value={termsVersion} />
        <label>Código de decisão
          <input name="approvalCode" type="password" required maxLength={64} autoComplete="off" />
        </label>
        <label className="decision-confirm">
          <input type="checkbox" name="confirmed" required />
          <span>Conferi a versão {version} do orçamento e a versão {termsVersion} dos termos de serviço.</span>
        </label>
        <div className="order-actions">
          <button type="submit" name="decision" value="aprovado" className="btn btn--primary">Aprovar orçamento</button>
          <button type="submit" name="decision" value="recusado" className="btn btn--secondary">Recusar orçamento</button>
        </div>
      </fieldset>
      {state.message && <p role="alert">{state.message}</p>}
    </form>
  );
}
