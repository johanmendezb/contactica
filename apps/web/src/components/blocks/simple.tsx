import Link from 'next/link';
import { sanitizeRichText } from '@/lib/sanitize';
import type { CardGridItem, CtaItem, FaqItem, HeroItem, RichTextItem } from '@/lib/types';

/** Internal targets use next/link; anchors and absolute URLs a plain anchor. */
function SmartLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return href.startsWith('/') ? (
    <Link href={href} className={className}>{children}</Link>
  ) : (
    <a href={href} className={className}>{children}</a>
  );
}

export function Hero({ item }: { item: HeroItem }) {
  return (
    <section className="hero">
      <h1>{item.headline}</h1>
      {item.subheadline ? <p className="lead">{item.subheadline}</p> : null}
      {item.cta_label && item.cta_target ? <SmartLink href={item.cta_target} className="btn">{item.cta_label}</SmartLink> : null}
    </section>
  );
}

export function RichText({ item }: { item: RichTextItem }) {
  return <section className="prose" dangerouslySetInnerHTML={{ __html: sanitizeRichText(item.body) }} />;
}

export function Cta({ item }: { item: CtaItem }) {
  return (
    <section className="cta">
      <SmartLink href={item.target} className={item.variant === 'secondary' ? 'btn btn-secondary' : 'btn'}>{item.label}</SmartLink>
      {item.supporting_text ? <p>{item.supporting_text}</p> : null}
    </section>
  );
}

export function CardGrid({ item }: { item: CardGridItem }) {
  const cards = item.cards ?? [];
  return (
    <section>
      {item.heading ? <h2>{item.heading}</h2> : null}
      <ul className="cards" style={{ gridTemplateColumns: `repeat(${Math.min(Math.max(item.columns ?? 3, 1), 4)}, minmax(0, 1fr))` }}>
        {cards.map((c) => (
          <li key={c.title} className="card">
            <h3>{c.link ? <SmartLink href={c.link}>{c.title}</SmartLink> : c.title}</h3>
            {c.text ? <p>{c.text}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Faq({ item }: { item: FaqItem }) {
  return (
    <section>
      {item.heading ? <h2>{item.heading}</h2> : null}
      {(item.items ?? []).map((q) => (
        <details key={q.question} className="faq">
          <summary>{q.question}</summary>
          <div className="prose" dangerouslySetInnerHTML={{ __html: sanitizeRichText(q.answer) }} />
        </details>
      ))}
    </section>
  );
}
