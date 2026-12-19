"use client";

import { useRef, useState } from "react";

export function QuoteItems() {
  const [rows, setRows] = useState([0]);
  const next = useRef(1);
  return (
    <div className="quote-items">
      {rows.map((id, index) => (
        <fieldset className="card" key={id}>
          <legend>Item {index + 1}</legend>
          <label>Tipo<select name="item_kind"><option value="servico">Serviço</option><option value="peca">Peça</option></select></label>
          <label>Descrição<input name="item_description" required maxLength={250} /></label>
          <label>Quantidade<input name="item_quantity" type="number" min={1} max={10000} step={1} defaultValue={1} required /></label>
          <label>Valor unitário em reais<input name="item_amount" inputMode="decimal" placeholder="0,00" maxLength={10} required /></label>
          {rows.length > 1 && (
            <button className="btn btn--secondary btn--sm" type="button"
              onClick={() => setRows((previous) => previous.filter((row) => row !== id))}
            >Remover item {index + 1}</button>
          )}
        </fieldset>
      ))}
      {rows.length < 100 && (
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => {
          const nextId = next.current++;
          setRows((previous) => [...previous, nextId]);
        }}>Adicionar item</button>
      )}
    </div>
  );
}
