"use client";

import { useId, useRef, useState } from "react";

export function TrackingPinOutput({ pin }: { pin: string }) {
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(pin);
      setCopied(true);
    } catch {
      field.current?.focus();
      field.current?.select();
    }
  }

  return <div className="tracking-code">
    <label htmlFor={id}>PIN de acesso desta ordem</label>
    <input id={id} ref={field} value={pin} readOnly autoComplete="off" />
    <button className="btn btn--secondary btn--sm" type="button" onClick={copy}>Copiar PIN</button>
    <p>Compartilhe o PIN separadamente do link, com o cliente. Ele aparece somente nesta emissão.</p>
    {copied && <p role="status">PIN copiado.</p>}
  </div>;
}
