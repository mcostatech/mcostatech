import Link from "next/link";

export default function NotFound() {
  return (
    <main className="container section">
      <h1>Página não encontrada</h1>
      <p>Confira o endereço ou volte para a página inicial da MCosta Tech.</p>
      <div className="hero__actions"><Link className="btn btn--primary" href="/">Voltar ao início</Link></div>
    </main>
  );
}
