"use client";

export default function AdminError({ reset }: { reset: () => void }) {
  return (
    <section className="container section">
      <h1>Consulta indisponível</h1>
      <p>Tente novamente em instantes.</p>
      <button className="btn btn--secondary" type="button" onClick={reset}>Tentar de novo</button>
    </section>
  );
}
