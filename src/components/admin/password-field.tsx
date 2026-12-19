"use client";

import { useId, useState } from "react";

export function PasswordField({ reset = false }: { reset?: boolean }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return <div className="auth-password">
    <label htmlFor={id}>{reset ? "Nova senha" : "Senha"}</label>
    <div className="auth-password__input">
      <input id={id} name="password" type={visible ? "text" : "password"} required
        autoComplete={reset ? "new-password" : "current-password"}
        minLength={reset ? 12 : undefined} maxLength={reset ? 128 : 256} />
      <button type="button" className="text-link" aria-controls={id} onClick={() => setVisible(!visible)}>
        {visible ? "Ocultar senha" : "Mostrar senha"}
      </button>
    </div>
  </div>;
}
