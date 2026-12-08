export interface SeoMetadata {
  title: string | null;
  description: string | null;
  canonical: string | null;
  robots: 'index_follow' | 'noindex_follow' | 'noindex_nofollow' | null;
  json_ld_type: 'none' | 'WebPage' | 'Article' | 'FAQPage' | 'FinancialProduct' | 'Organization' | null;
}

export interface Block<C extends string = string, I = Record<string, unknown>> {
  id: number;
  collection: C;
  sort: number;
  item: I | null;
}

export interface HeroItem { headline: string; subheadline?: string | null; cta_label?: string | null; cta_target?: string | null }
export interface RichTextItem { body: string }
export interface CtaItem { label: string; target: string; variant?: 'primary' | 'secondary' | null; supporting_text?: string | null }
export interface CardGridItem { heading?: string | null; cards?: { title: string; text?: string; link?: string }[] | null; columns?: number | null }
export interface FaqItem { heading?: string | null; items?: { question: string; answer: string }[] | null; emit_json_ld?: boolean | null }
export interface ProductHighlightItem { product: string | null; variant?: 'card' | 'banner' | null }
export interface FormBlockItem { form: string | null; heading?: string | null; success_message?: string | null }

export interface Page {
  id: string;
  slug: string;
  title: string;
  path: string | null;
  seo: SeoMetadata | null;
  blocks: Block[];
  date_updated?: string | null;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  summary: string;
  body: string | null;
  eligibility: string | null;
  seo: SeoMetadata | null;
  category: { name: string; slug: string } | null;
  primary_form: string | null;
  disclaimers: { disclaimers_id: { body: string } | null }[] | null;
  date_updated?: string | null;
}

export interface Article {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  body: string;
  tags: string[] | null;
  published_at: string | null;
  date_updated?: string | null;
  seo: SeoMetadata | null;
  author: { name: string } | null;
  category: { name: string; slug: string } | null;
}

export interface NavItem { label: string; target: { type: string; value: string }; order?: number; children?: NavItem[] }
export interface SiteSettings { brand_name: string; contact_fallback?: { phone?: string; whatsapp?: string } | null }
