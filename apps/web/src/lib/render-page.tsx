import { BlockRenderer } from '@/components/Blocks';
import { JsonLd } from '@/components/JsonLd';
import type { Page } from './types';
import { faqJsonLd } from './seo';

export function PageView({ page }: { page: Page }) {
  return (
    <>
      <BlockRenderer blocks={page.blocks} />
      <JsonLd data={faqJsonLd(page.blocks)} />
    </>
  );
}
