"use client";

import { useActionState, useEffect, useState } from "react";
import { lookupOrder } from "../../app/rastreamento/actions";

export function TrackingLookup({ code }: { code?: string }) {
  const [state, action, pending] = useActionState(lookupOrder, {});
  const [digits, setDigits] = useState("");
  const [expired, setExpired] = useState<number>();
  const blocked = state.retryAt !== undefined && expired !== state.retryAt;
  useEffect(() => {
    const retryAt = state.retryAt;
    if (retryAt === undefined) return;
    const timer = window.setTimeout(() => setExpired(retryAt), Math.max(0, retryAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [state.retryAt]);
  return (
    <form className="operational-form" action={action}>
      <fieldset disabled={pending}>
        {code ? <input type="hidden" name="code" value={code} /> : <label>Código de rastreamento
          <input name="code" required maxLength={64} autoComplete="off" autoCapitalize="none" spellCheck={false} />
        </label>}
        <div className="verification-instructions" id="verification-instructions">
          <strong>Informe apenas 6 dígitos</strong>
          <p>Digite os seis primeiros dígitos do CPF ou os seis últimos dígitos do WhatsApp cadastrado no atendimento.</p>
          <p>Se seu telefone termina em 038155, digite 038155.</p>
        </div>
        <label>Dígitos de verificação
          <input className="verification-digits" name="digits" type="text" inputMode="numeric" autoComplete="off"
            aria-describedby="verification-instructions" pattern="[0-9]{6}" required maxLength={6} value={digits}
            onChange={(event) => setDigits(event.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
            onPaste={(event) => {
              event.preventDefault();
              setDigits(event.clipboardData.getData("text").replace(/[^0-9]/g, "").slice(0, 6));
            }} />
        </label>
        <label className="check-field"><input type="checkbox" name="remember" /> Lembrar acesso neste dispositivo por até 30 dias</label>
        <button className="btn btn--primary verification-submit" type="submit" disabled={pending || blocked || digits.length !== 6}>
          {pending ? "Verificando…" : "Acessar minha OS"}
        </button>
      </fieldset>
      {state.message && (blocked || !state.retryAt) && <p className="form-feedback" role="alert">
        {state.message}
        {state.retryAt && blocked && <> Tente novamente às {new Date(state.retryAt).toLocaleTimeString("pt-BR", {
          hour: "2-digit", minute: "2-digit", second: "2-digit",
        })}.</>}
      </p>}
    </form>
  );
}
