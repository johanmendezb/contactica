#!/usr/bin/env node
// One-off authoring tool: creates the 24 content collections in a RUNNING Directus through the REST API
// (docs/50-data/content-model.md). It is how schema/snapshot.yaml was first produced. After that the
// snapshot is the source of truth: change the model in Directus (or here), run `pnpm cms:snapshot`,
// commit the snapshot, and promote with apply-schema.mjs. Safe to re-run: existing collections are skipped.
import { connect, waitForDirectus } from './lib.mjs';

// ---- tiny field DSL -------------------------------------------------------------------------
const f = (field, type, meta = {}, schema = {}) => ({ field, type, meta, schema });
const str = (n, o = {}) =>
  f(n, 'string', { interface: 'input', required: !!o.req, note: o.note, width: o.width }, { is_nullable: !o.req, is_unique: !!o.unique, default_value: o.def });
const txt = (n, o = {}) => f(n, 'text', { interface: 'input-multiline', required: !!o.req, note: o.note }, { is_nullable: !o.req });
const rich = (n, o = {}) => f(n, 'text', { interface: 'input-rich-text-html', required: !!o.req, note: o.note ?? 'Sanitized on render (BR-07)' }, { is_nullable: !o.req });
const int = (n, o = {}) => f(n, 'integer', { interface: 'input', required: !!o.req, note: o.note }, { is_nullable: !o.req, default_value: o.def });
const bool = (n, o = {}) => f(n, 'boolean', { interface: 'boolean', required: !!o.req, note: o.note, special: ['cast-boolean'] }, { is_nullable: false, default_value: o.def ?? false });
const dt = (n, o = {}) => f(n, 'timestamp', { interface: 'datetime', required: !!o.req, note: o.note }, { is_nullable: !o.req });
const date = (n, o = {}) => f(n, 'date', { interface: 'datetime', required: !!o.req, note: o.note }, { is_nullable: !o.req });
const json = (n, o = {}) => f(n, 'json', { interface: 'input-code', options: { language: 'json' }, special: ['cast-json'], required: !!o.req, note: o.note }, { is_nullable: !o.req });
const choice = (n, values, o = {}) =>
  f(n, 'string', { interface: 'select-dropdown', options: { choices: values.map((v) => ({ text: v, value: v })) }, required: !!o.req, note: o.note }, { is_nullable: !o.req, default_value: o.def });

const relations = [];
/** M2O to another collection: FK column (uuid) plus a relation. */
function m2o(n, related, o = {}) {
  relations.push({ collection: o.owner, field: n, related_collection: related, meta: { one_field: o.one ?? null, sort_field: o.sortField ?? null }, schema: { on_delete: o.req ? 'RESTRICT' : 'SET NULL' } });
  return f(n, 'uuid', { interface: 'select-dropdown-m2o', special: ['m2o'], required: !!o.req, note: o.note }, { is_nullable: !o.req });
}

const STATUS = ['draft', 'in_review', 'published', 'archived'];
/** Common fields of routable collections (content-model.md "Common fields"). */
function common(owner, { withSeo = true } = {}) {
  return [
    choice('status', STATUS, { req: true, def: 'draft' }),
    dt('publish_at', { note: 'Scheduled publication (BR-03)' }),
    m2o('site', 'sites', { owner, req: true }),
    str('locale', { def: 'es' }),
    str('slug', { req: true, note: 'Unique per (site, locale); enforced by the web build check' }),
    ...(withSeo ? [m2o('seo', 'seo_metadata', { owner })] : []),
    str('source_id', { note: 'WordPress origin id for idempotent migration load' }),
    f('date_created', 'timestamp', { special: ['date-created'], interface: 'datetime', readonly: true, hidden: true }, {}),
    f('date_updated', 'timestamp', { special: ['date-updated'], interface: 'datetime', readonly: true, hidden: true }, {}),
    (() => { const x = m2o('user_created', 'directus_users', { owner }); x.meta.special = ['user-created', 'm2o']; x.meta.readonly = true; x.meta.hidden = true; return x; })(),
    (() => { const x = m2o('user_updated', 'directus_users', { owner }); x.meta.special = ['user-updated', 'm2o']; x.meta.readonly = true; x.meta.hidden = true; return x; })(),
  ];
}
const fileField = (owner, n) => m2o(n, 'directus_files', { owner });

// ---- the model ------------------------------------------------------------------------------
const collections = [];
const add = (name, note, fields, pk = 'uuid') => collections.push({ name, note, fields, pk });

add('sites', 'Core: one row per site (portal and microsites)', [
  str('key', { req: true, unique: true }), str('name', { req: true }), str('hostname', { req: true }),
  str('default_locale', { req: true, def: 'es' }), choice('status', ['active', 'inactive'], { req: true, def: 'active' }),
]);
add('site_settings', 'Core: one row per site', [
  m2o('site', 'sites', { owner: 'site_settings', req: true }), str('brand_name', { req: true }),
  m2o('default_seo', 'seo_metadata', { owner: 'site_settings' }), fileField('site_settings', 'logo'),
  json('contact_fallback', { note: 'Phone and WhatsApp for the static fallback' }),
  json('consent_config', { note: 'Tag categories; scripts live in code (BR-07)' }),
]);
add('pages', 'Pages: routable pages built from blocks', [
  ...common('pages'), str('title', { req: true }), m2o('parent', 'pages', { owner: 'pages' }),
  str('path', { note: 'Public path, e.g. "/" or "/ayuda" (computed by the build in the full model)' }),
]);
add('pages_blocks', 'Pages: M2A junction (ordered blocks)', [
  f('pages_id', 'uuid', { interface: 'select-dropdown-m2o', hidden: true }, {}),
  f('collection', 'string', { hidden: true }, { is_nullable: false }),
  f('item', 'string', { hidden: true }, { is_nullable: false }), int('sort'),
], 'integer');
add('block_hero', 'Block', [str('internal_label'), str('headline', { req: true }), txt('subheadline'), fileField('block_hero', 'image'), str('cta_label'), str('cta_target')]);
add('block_rich_text', 'Block', [str('internal_label'), rich('body', { req: true })]);
add('block_cta', 'Block', [str('internal_label'), str('label', { req: true }), str('target', { req: true }), choice('variant', ['primary', 'secondary'], { def: 'primary' }), txt('supporting_text')]);
add('block_card_grid', 'Block', [str('internal_label'), str('heading'), json('cards', { note: 'title, text, image id, link' }), int('columns', { def: 3 })]);
add('block_faq', 'Block', [str('internal_label'), str('heading'), json('items', { note: 'question, answer' }), bool('emit_json_ld', { def: true })]);
add('block_product_highlight', 'Block', [str('internal_label'), m2o('product', 'financial_products', { owner: 'block_product_highlight', req: true }), choice('variant', ['card', 'banner'], { def: 'card' })]);
add('block_form', 'Block', [str('internal_label'), m2o('form', 'forms', { owner: 'block_form', req: true }), str('heading'), txt('success_message')]);
add('financial_products', 'Products: financial products', [
  ...common('financial_products'), str('name', { req: true }), m2o('category', 'product_categories', { owner: 'financial_products', req: true }),
  txt('summary', { req: true }), rich('body'), rich('eligibility', { note: 'Reviewed by Legal' }),
  date('effective_from', { note: 'Required to publish (BR-03)' }), date('effective_to'),
  m2o('primary_form', 'forms', { owner: 'financial_products' }), m2o('legal_approved_by', 'directus_users', { owner: 'financial_products' }),
]);
add('product_categories', 'Products', [str('name', { req: true }), str('slug', { req: true }), txt('description'), int('sort'), m2o('site', 'sites', { owner: 'product_categories', note: 'null means global' })]);
add('disclaimers', 'Products: versioned legal copy (BR-01)', [str('code', { req: true }), int('version', { req: true, def: 1 }), rich('body', { req: true }), choice('status', STATUS, { req: true, def: 'draft' }), date('effective_from', { req: true }), date('effective_to')]);
add('financial_products_disclaimers', 'Products: M2M junction', [
  f('financial_products_id', 'uuid', { hidden: true }, {}), f('disclaimers_id', 'uuid', { hidden: true }, {}), int('sort'),
], 'integer');
add('articles', 'Editorial: blog articles', [
  ...common('articles'), str('title', { req: true }), txt('excerpt'), rich('body', { req: true }), fileField('articles', 'cover'),
  m2o('author', 'authors', { owner: 'articles' }), m2o('category', 'article_categories', { owner: 'articles' }),
  f('tags', 'json', { interface: 'tags', special: ['cast-json'], note: 'Free labels, no tag pages' }, {}), dt('published_at'),
]);
add('article_categories', 'Editorial', [str('name', { req: true }), str('slug', { req: true }), m2o('site', 'sites', { owner: 'article_categories', note: 'null = global' })]);
add('authors', 'Editorial', [str('name', { req: true }), str('slug', { req: true }), txt('bio'), fileField('authors', 'photo'), str('role_title')]);
add('forms', 'Forms: lead capture forms', [
  ...common('forms', { withSeo: false }), str('key', { req: true, note: 'Stable id used by the lead pipeline' }), str('name', { req: true }),
  m2o('consent_text', 'consent_texts', { owner: 'forms', req: true }), str('crm_campaign', { note: 'Mapping key, no secrets' }),
  txt('success_message'), int('version', { req: true, def: 1, note: 'Stored with each lead as form_version' }),
]);
add('form_fields', 'Forms', [
  m2o('form', 'forms', { owner: 'form_fields', req: true, one: 'fields', sortField: 'sort' }), str('name', { req: true, note: 'Machine name' }), str('label', { req: true }),
  choice('type', ['text', 'email', 'phone', 'select', 'textarea', 'checkbox'], { req: true }), bool('required'),
  json('validation', { note: 'Declarative: min, max' }), json('options', { note: 'For select' }), str('crm_field'), int('sort', { req: true, def: 0 }),
]);
add('consent_texts', 'Forms: immutable once published (BR-02)', [str('code', { req: true }), int('version', { req: true, def: 1 }), rich('body', { req: true }), choice('status', STATUS, { req: true, def: 'draft' }), dt('published_at')]);
add('seo_metadata', 'Shared: reusable SEO block', [
  str('title'), txt('description'), str('canonical', { note: 'null = self' }), fileField('seo_metadata', 'og_image'),
  choice('robots', ['index_follow', 'noindex_follow', 'noindex_nofollow'], { def: 'index_follow' }),
  choice('json_ld_type', ['none', 'WebPage', 'Article', 'FAQPage', 'FinancialProduct', 'Organization'], { def: 'none' }),
]);
add('navigation', 'Shared: items as a JSON tree', [
  m2o('site', 'sites', { owner: 'navigation', req: true }), choice('key', ['header', 'footer', 'breadcrumb_root'], { req: true }), json('items', { note: 'label, target, children, order' }),
]);
add('redirects', 'Shared', [
  m2o('site', 'sites', { owner: 'redirects', req: true }), str('from_path', { req: true }), str('to_path', { req: true }),
  choice('status_code', ['301', '308'], { req: true, def: '301' }), choice('source', ['migration', 'editor'], { req: true, def: 'editor' }), str('note'),
]);

// Relations that are not plain M2O
const o2mAliases = [['forms', f('fields', 'alias', { interface: 'list-o2m', special: ['o2m'], note: 'Ordered form fields' }, {})]];
const blocks = ['block_hero', 'block_rich_text', 'block_cta', 'block_card_grid', 'block_faq', 'block_product_highlight', 'block_form'];
const alias2 = [
  ['pages', f('blocks', 'alias', { interface: 'list-m2a', special: ['m2a'], note: 'Ordered blocks' }, {})],
  ['financial_products', f('disclaimers', 'alias', { interface: 'list-m2m', special: ['m2m'] }, {})],
];

// ---- apply ----------------------------------------------------------------------------------
const d = await connect();
await waitForDirectus(d.base, 5);
const existing = new Set((await d.get('/collections')).map((c) => c.collection));

for (const c of collections) {
  if (existing.has(c.name)) { console.log(`skip collection ${c.name}`); continue; }
  const pkField = c.pk === 'uuid'
    ? { field: 'id', type: 'uuid', meta: { special: ['uuid'], interface: 'input', readonly: true, hidden: true }, schema: { is_primary_key: true, has_auto_increment: false } }
    : { field: 'id', type: 'integer', meta: { hidden: true }, schema: { is_primary_key: true, has_auto_increment: true } };
  const fields = [pkField, ...c.fields.map(({ field, type, meta, schema }) => ({ field, type, meta: { ...meta }, schema: { ...schema } }))];
  await d.post('/collections', { collection: c.name, meta: { note: c.note, icon: 'article', hidden: false }, schema: {}, fields });
  console.log(`created ${c.name}`);
}
const have = new Set();
for (const [coll] of [...o2mAliases, ...alias2]) have.add(coll);
const existingRel = new Set((await d.get('/relations')).map((r) => `${r.collection}.${r.field}`));
const addField = async (coll, fld) => {
  const cur = (await d.get(`/fields/${coll}`)).map((x) => x.field);
  if (!cur.includes(fld.field)) await d.post(`/fields/${coll}`, fld);
};
for (const [coll, fld] of [...o2mAliases, ...alias2]) await addField(coll, fld);

for (const r of relations) {
  if (existingRel.has(`${r.collection}.${r.field}`)) continue;
  await d.post('/relations', r);
}
const rel = async (r) => { if (!existingRel.has(`${r.collection}.${r.field}`)) await d.post('/relations', r); };
// M2A
await rel({ collection: 'pages_blocks', field: 'item', related_collection: null, meta: { one_allowed_collections: blocks, one_collection_field: 'collection', junction_field: 'pages_id' } });
await rel({ collection: 'pages_blocks', field: 'pages_id', related_collection: 'pages', meta: { one_field: 'blocks', junction_field: 'item', sort_field: 'sort' }, schema: { on_delete: 'CASCADE' } });
// M2M
await rel({ collection: 'financial_products_disclaimers', field: 'financial_products_id', related_collection: 'financial_products', meta: { one_field: 'disclaimers', junction_field: 'disclaimers_id', sort_field: 'sort' }, schema: { on_delete: 'CASCADE' } });
await rel({ collection: 'financial_products_disclaimers', field: 'disclaimers_id', related_collection: 'disclaimers', meta: { one_field: null, junction_field: 'financial_products_id' }, schema: { on_delete: 'CASCADE' } });

const count = (await d.get('/collections')).filter((c) => !c.collection.startsWith('directus_') && c.schema).length;
console.log(`custom collections: ${count} (cap 25)`);
