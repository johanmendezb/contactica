import type { Metadata } from 'next';
import Link from 'next/link';
import { listArticles } from '@/lib/content';
import { toPlainText } from '@/lib/sanitize';
import { buildMetadata } from '@/lib/seo';

export function generateMetadata(): Metadata {
  return buildMetadata(null, '/blog', { title: 'Blog de seguros', description: 'Guías para elegir y entender tus seguros.' });
}

export default async function BlogIndex() {
  const articles = await listArticles();
  return (
    <>
      <h1>Blog</h1>
      <ul className="cards">
        {articles.map((a) => (
          <li key={a.slug} className="card">
            <h2><Link href={`/blog/${a.slug}`}>{a.title}</Link></h2>
            {a.excerpt ? <p>{toPlainText(a.excerpt)}</p> : null}
          </li>
        ))}
      </ul>
    </>
  );
}
