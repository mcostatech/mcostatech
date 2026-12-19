import type { Notice } from "../../types/database";

export function TrackingNotices({ items }: { items: Notice[] }) {
  if (!items.length) return null;
  return (
    <section className="order-notices" aria-label="Comunicados">
      {items.map((item, index) => (
        <article className="order-card order-notice" key={`${item.title}-${index}`} data-priority={item.priority}>
          <h2>{item.title}</h2>
          <p>{item.description}</p>
        </article>
      ))}
    </section>
  );
}
