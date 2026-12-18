import { contactLinks } from "../lib/contact";

type GoogleReview = {
  author: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string;
  date?: string;
  source: string;
};

// Inclua somente avaliações reais com autorização de republicação.
const reviews: GoogleReview[] = [];

export function Reviews() {
  return (
    <section id="avaliacoes" className="section section--tight">
      <div className="container">
        <div className="section-head">
          <h2>Avaliações de clientes</h2>
          <p>Conheça as experiências compartilhadas no Perfil da Empresa no Google.</p>
        </div>
        {reviews.length > 0 && (
          <ul className="grid grid--2 review-list">
            {reviews.map(({ author, rating, comment, date, source }) => (
              <li className="card" key={source}>
                <blockquote><p>{comment}</p></blockquote>
                <p>{author} · {rating} de 5 {date && <time dateTime={date}>{date}</time>}</p>
                <a className="text-link" href={source}>Consultar avaliação no Google</a>
              </li>
            ))}
          </ul>
        )}
        <a className="btn btn--secondary" {...contactLinks.googleReviews}>Ver avaliações no Google</a>
      </div>
    </section>
  );
}
