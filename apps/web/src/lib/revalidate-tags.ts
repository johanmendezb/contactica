const COLLECTION_TAGS = new Set([
  'pages', 'financial_products', 'articles', 'forms', 'form_fields', 'consent_texts', 'disclaimers',
  'navigation', 'site_settings', 'seo_metadata', 'product_categories', 'article_categories', 'authors', 'redirects',
  'home', 'nav', 'flags',
]);
const ITEM_TAG = /^(page|product|article|form|listing|landing|flag):[A-Za-z0-9_\-/]{1,120}$/;

/** Allowlist of tag patterns the revalidate endpoint accepts (security.md: unknown tags are rejected). */
export const isAllowedTag = (tag: string): boolean => COLLECTION_TAGS.has(tag) || ITEM_TAG.test(tag);
