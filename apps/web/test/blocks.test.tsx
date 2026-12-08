import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BlockRenderer, blockComponents } from '@/components/Blocks';
import { faqJsonLd } from '@/lib/seo';
import type { Block } from '@/lib/types';

const block = (collection: string, item: Record<string, unknown>, id = 1): Block => ({ id, collection, sort: id, item });

afterEach(() => vi.restoreAllMocks());

describe('block renderer', () => {
  it('maps every block collection of the content model', () => {
    expect(Object.keys(blockComponents).sort()).toEqual(
      ['block_card_grid', 'block_cta', 'block_faq', 'block_form', 'block_hero', 'block_product_highlight', 'block_rich_text'],
    );
  });

  it('renders hero, cta, card grid and faq from Directus items', () => {
    const html = renderToStaticMarkup(
      <BlockRenderer
        blocks={[
          block('block_hero', { headline: 'Seguros claros', subheadline: 'Sub', cta_label: 'Ver', cta_target: '/productos/seguro-auto' }, 1),
          block('block_cta', { label: 'Hablar', target: '#contacto', variant: 'primary', supporting_text: 'Sin compromiso' }, 2),
          block('block_card_grid', { heading: 'Beneficios', cards: [{ title: 'Rápido', text: 'En minutos' }], columns: 2 }, 3),
          block('block_faq', { heading: 'Preguntas', items: [{ question: '¿Cubre robo?', answer: '<p>Sí</p>' }] }, 4),
        ]}
      />,
    );
    expect(html).toContain('<h1>Seguros claros</h1>');
    expect(html).toContain('href="/productos/seguro-auto"');
    expect(html).toContain('Sin compromiso');
    expect(html).toContain('<h3>Rápido</h3>');
    expect(html).toContain('¿Cubre robo?');
  });

  it('sanitizes rich text: scripts, handlers and javascript: links are removed', () => {
    const html = renderToStaticMarkup(
      <BlockRenderer
        blocks={[block('block_rich_text', { body: '<p onclick="x()">Hola</p><script>alert(1)</script><a href="javascript:alert(1)">mal</a><a href="https://example.com">ok</a>' })]}
      />,
    );
    expect(html).toContain('<p>Hola</p>');
    expect(html).not.toMatch(/script|onclick|javascript:/i);
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it('renders nothing for an unknown block type and logs a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const html = renderToStaticMarkup(<BlockRenderer blocks={[block('block_unknown', { x: 1 })]} />);
    expect(html).toBe('');
    expect(warn).toHaveBeenCalledOnce();
    expect(String(warn.mock.calls[0]?.[0])).toContain('unknown_block_type');
  });
});

describe('FAQPage JSON-LD', () => {
  it('is built from faq blocks and omitted when there are none or emit_json_ld is false', () => {
    const faq = block('block_faq', { items: [{ question: 'Q?', answer: '<p>A <b>1</b></p>' }] });
    expect(faqJsonLd([faq])).toMatchObject({ '@type': 'FAQPage', mainEntity: [{ name: 'Q?', acceptedAnswer: { text: 'A 1' } }] });
    expect(faqJsonLd([block('block_hero', { headline: 'x' })])).toBeNull();
    expect(faqJsonLd([block('block_faq', { items: [{ question: 'Q', answer: 'A' }], emit_json_ld: false })])).toBeNull();
  });
});
