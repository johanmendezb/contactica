import type { Metadata } from 'next';
import Link from 'next/link';
import { ConsentAndTags } from '@/components/ConsentAndTags';
import { JsonLd } from '@/components/JsonLd';
import { getNavigation, getSiteSettings } from '@/lib/content';
import { env } from '@/lib/env';
import { organizationJsonLd } from '@/lib/seo';
import type { NavItem } from '@/lib/types';
import './globals.css';

// Pages that were prerendered while the CMS was unreachable (image build) heal within this window.
export const revalidate = 300;

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl()),
  title: { default: 'Seguros', template: '%s' },
  description: 'Seguros de auto, vida y hogar.',
};

function NavList({ items }: { items: NavItem[] }) {
  return (
    <ul>
      {items.map((i) => (
        <li key={`${i.label}:${i.target.value}`}>
          <Link href={i.target.value}>{i.label}</Link>
          {i.children?.length ? <NavList items={i.children} /> : null}
        </li>
      ))}
    </ul>
  );
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [settings, header, footer] = await Promise.all([getSiteSettings(), getNavigation('header'), getNavigation('footer')]);
  return (
    <html lang="es">
      <body>
        <a className="skip" href="#main">Saltar al contenido</a>
        <header className="site-header">
          <Link href="/" className="brand">{settings.brand_name}</Link>
          <nav aria-label="Principal"><NavList items={header} /></nav>
        </header>
        <main id="main">{children}</main>
        <footer className="site-footer">
          <nav aria-label="Pie de página"><NavList items={footer} /></nav>
          <p>{settings.brand_name}</p>
        </footer>
        <JsonLd data={organizationJsonLd(settings.brand_name)} />
        <ConsentAndTags gtmId={process.env.NEXT_PUBLIC_GTM_ID ?? ''} />
      </body>
    </html>
  );
}
