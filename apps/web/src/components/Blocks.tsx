import type { ComponentType } from 'react';
import { log } from '@/lib/log';
import type { Block } from '@/lib/types';
import { FormBlock, ProductHighlight } from './blocks/async';
import { CardGrid, Cta, Faq, Hero, RichText } from './blocks/simple';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type BlockComponent = ComponentType<{ item: any }> | ((props: { item: any }) => Promise<React.ReactNode>);

/** Directus block collection to component. Anything not listed renders nothing (and warns). */
export const blockComponents: Record<string, BlockComponent> = {
  block_hero: Hero,
  block_rich_text: RichText,
  block_cta: Cta,
  block_card_grid: CardGrid,
  block_faq: Faq,
  block_product_highlight: ProductHighlight,
  block_form: FormBlock,
};

export function BlockRenderer({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b) => {
        const Component = blockComponents[b.collection];
        if (!Component) {
          log('warn', 'unknown_block_type', { collection: b.collection, blockId: b.id });
          return null;
        }
        if (!b.item) return null;
        return <Component key={`${b.collection}:${b.id}`} item={b.item} />;
      })}
    </>
  );
}
