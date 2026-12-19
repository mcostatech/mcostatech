"use client";

import { useActionState, useEffect, useState } from "react";
import { lookupOrder } from "../../app/rastreamento/actions";

export function TrackingLookup({ code }: { code?: string }) {
  const [state, action, pending] = useActionState(lookupOrder, {});
  const [pin, setPin] = useState("");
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
          <p>Informe os oito dígitos do PIN fornecido pela MCosta Tech para esta ordem.</p>
        </div>
        <label>PIN de acesso
          <input className="verification-digits" name="pin" type="password" inputMode="numeric" autoComplete="off"
            aria-describedby="verification-instructions" pattern="[0-9]{8}" required maxLength={8} value={pin}
            onChange={(event) => setPin(event.target.value.replace(/[^0-9]/g, "").slice(0, 8))}
            onPaste={(event) => {
              event.preventDefault();
              setPin(event.clipboardData.getData("text").replace(/[^0-9]/g, "").slice(0, 8));
            }} />
        </label>
        <label className="check-field"><input type="checkbox" name="remember" /> Lembrar acesso neste dispositivo por até 24 horas</label>
        <button className="btn btn--primary verification-submit" type="submit" disabled={pending || blocked || pin.length !== 8}>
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
