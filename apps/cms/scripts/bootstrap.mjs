#!/usr/bin/env node
// Roles, policies, permissions and the revalidation Flow. The schema snapshot does not carry these
// (docs/50-data/schema-ownership.md), so this script applies them through the API. Idempotent:
// every object is looked up by a stable key (name) and created or updated.
import { connect, waitForDirectus } from './lib.mjs';

const d = await connect();
await waitForDirectus(d.base);
const env = d.env;
const q = (o) => encodeURIComponent(JSON.stringify(o));

async function upsert(collection, key, value, body) {
  const rows = await d.get(`/${collection}?filter=${q({ [key]: { _eq: value } })}&limit=1`);
  if (rows[0]) return d.patch(`/${collection}/${rows[0].id}`, body);
  return d.post(`/${collection}`, body);
}

// ---- content collections grouped by how the web reads them ----------------------------------
const ROUTABLE = ['pages', 'financial_products', 'articles']; // status + site + slug
const WORKFLOW = [...ROUTABLE, 'forms', 'disclaimers', 'consent_texts']; // have a status field
const BLOCKS = ['block_hero', 'block_rich_text', 'block_cta', 'block_card_grid', 'block_faq', 'block_product_highlight', 'block_form'];
const REFERENCE = [
  'sites', 'site_settings', 'pages_blocks', 'financial_products_disclaimers', 'product_categories',
  'article_categories', 'authors', 'form_fields', 'seo_metadata', 'navigation', 'redirects',
];
const ALL = [...WORKFLOW, ...BLOCKS, ...REFERENCE];
const published = { status: { _eq: 'published' } };

// ---- policies -------------------------------------------------------------------------------
const policyDefs = {
  'web-reader': { icon: 'visibility', app_access: false, admin_access: false, description: 'Read-only on published content, used by the web app through a static token' },
  Editor: { icon: 'edit', app_access: true, admin_access: false, description: 'Writes drafts and sends them to review' },
  'Legal reviewer': { icon: 'gavel', app_access: true, admin_access: false, description: 'Approves legal copy (disclaimers, consent, eligibility)' },
  Publisher: { icon: 'publish', app_access: true, admin_access: false, description: 'Publishes content' },
};
const policies = {};
for (const [name, def] of Object.entries(policyDefs)) {
  policies[name] = await upsert('policies', 'name', name, { name, ...def });
}

// ---- permissions: replace the set for each policy (declarative, so removals apply too) ------
async function setPermissions(policyId, perms) {
  const existing = await d.get(`/permissions?filter=${q({ policy: { _eq: policyId } })}&limit=-1`);
  if (existing.length) await d.api('DELETE', '/permissions', existing.map((p) => p.id));
  for (const p of perms) {
    const body = { policy: policyId, fields: ['*'], permissions: {}, validation: null, presets: null, ...p };
    try {
      await d.post('/permissions', body);
    } catch (err) {
      // Directus 12 without a license key refuses row filters, field subsets and validation
      // (error category custom_permission_rules_enabled). Fall back to collection-level CRUD.
      if (!String(err.message).includes('custom_permission_rules_enabled')) throw err;
      restricted.add(`${p.collection}:${p.action}`);
      await d.post('/permissions', { ...body, fields: ['*'], permissions: {}, validation: null, presets: null });
    }
  }
}
const restricted = new Set();
const read = (collection, filter = {}) => ({ collection, action: 'read', permissions: filter });

// web-reader: published content only. Items of non-workflow collections are reference data.
const webReader = [
  ...[...ROUTABLE, 'forms', 'disclaimers', 'consent_texts'].map((c) => read(c, published)),
  ...BLOCKS.map((c) => read(c)),
  ...REFERENCE.map((c) => read(c)),
  read('directus_files'),
];

const NOT_PUBLISHED_YET = { status: { _neq: 'published' } }; // BR-02: published consent is immutable
const consentUpdate = (extra = {}) => ({ collection: 'consent_texts', action: 'update', permissions: NOT_PUBLISHED_YET, ...extra });

// Editor: create and update, but may only set draft or in_review. No delete.
const editorValidation = { status: { _in: ['draft', 'in_review'] } };
const editor = [
  ...ALL.map((c) => read(c)),
  read('directus_files'),
  { collection: 'directus_files', action: 'create' },
  ...[...ROUTABLE, 'forms'].flatMap((c) => [
    { collection: c, action: 'create', validation: editorValidation },
    { collection: c, action: 'update', permissions: { status: { _neq: 'published' } }, validation: editorValidation },
  ]),
  ...[...BLOCKS, 'pages_blocks', 'form_fields', 'seo_metadata', 'navigation', 'authors', 'article_categories', 'product_categories', 'financial_products_disclaimers'].flatMap((c) => [
    { collection: c, action: 'create' },
    { collection: c, action: 'update' },
  ]),
];

// Legal reviewer: reads everything, owns legal copy, and signs off products (BR-01, BR-02).
const legal = [
  ...ALL.map((c) => read(c)),
  read('directus_files'),
  ...['disclaimers', 'consent_texts'].map((c) => ({ collection: c, action: 'create', validation: { status: { _in: ['draft', 'in_review'] } } })),
  { collection: 'disclaimers', action: 'update', permissions: NOT_PUBLISHED_YET },
  consentUpdate(),
  { collection: 'financial_products', action: 'update', fields: ['legal_approved_by', 'eligibility', 'disclaimers'] },
];

// Publisher: everything an editor can do, plus publishing; consent stays immutable once published.
const publisher = [
  ...ALL.map((c) => read(c)),
  read('directus_files'),
  { collection: 'directus_files', action: 'create' },
  ...[...ROUTABLE, 'forms', 'disclaimers'].flatMap((c) => [
    { collection: c, action: 'create' },
    { collection: c, action: 'update' },
  ]),
  { collection: 'consent_texts', action: 'create' },
  consentUpdate(),
  ...[...BLOCKS, 'pages_blocks', 'form_fields', 'seo_metadata', 'navigation', 'authors', 'article_categories', 'product_categories', 'redirects', 'financial_products_disclaimers'].flatMap((c) => [
    { collection: c, action: 'create' },
    { collection: c, action: 'update' },
  ]),
  ...ROUTABLE.map((c) => ({ collection: c, action: 'delete' })),
];

await setPermissions(policies['web-reader'].id, webReader);
await setPermissions(policies['Editor'].id, editor);
await setPermissions(policies['Legal reviewer'].id, legal);
await setPermissions(policies['Publisher'].id, publisher);

// ---- roles (named after the policy) and attachment ------------------------------------------
const roles = {};
for (const name of ['web-reader', 'Editor', 'Legal reviewer', 'Publisher']) {
  roles[name] = await upsert('roles', 'name', name, { name });
  const access = await d.get(`/access?filter=${q({ role: { _eq: roles[name].id }, policy: { _eq: policies[name].id } })}&limit=1`);
  if (!access.length) await d.post('/access', { role: roles[name].id, policy: policies[name].id });
}

// ---- Public: no permissions at all ----------------------------------------------------------
const publicAccess = await d.get(`/access?filter=${q({ role: { _null: true }, user: { _null: true } })}&limit=-1`);
for (const a of publicAccess) {
  const perms = await d.get(`/permissions?filter=${q({ policy: { _eq: a.policy } })}&limit=-1`);
  if (perms.length) await d.api('DELETE', '/permissions', perms.map((p) => p.id));
}

// ---- web-reader service user with the static token ------------------------------------------
const token = env.DIRECTUS_TOKEN;
if (!token || token.length < 16) throw new Error('DIRECTUS_TOKEN must be set (>= 16 chars)');
await upsert('users', 'email', 'web-reader@example.com', {
  email: 'web-reader@example.com', first_name: 'web', last_name: 'reader', role: roles['web-reader'].id, token, status: 'active',
  provider: 'default',
});

// ---- Flow: ask the web app to revalidate the cache tag of the changed collection ------------
const FLOW_NAME = 'Revalidate web cache';
const webUrl = (env.WEB_URL ?? 'http://host.docker.internal:3000').replace(/\/$/, '');
const flowBody = {
  name: FLOW_NAME, icon: 'sync', status: 'active', trigger: 'event', accountability: null,
  description: 'On create or update of pages, financial_products and articles, POST the collection tag to the web app',
  options: { type: 'action', scope: ['items.create', 'items.update'], collections: ROUTABLE },
};
const flow = await upsert('flows', 'name', FLOW_NAME, flowBody);
const opKey = 'revalidate_request';
const opBody = {
  flow: flow.id, key: opKey, name: 'POST /api/revalidate', type: 'request', position_x: 19, position_y: 1,
  options: {
    method: 'POST',
    url: `${webUrl}/api/revalidate`,
    headers: [{ header: 'x-revalidate-secret', value: env.REVALIDATE_SECRET }, { header: 'content-type', value: 'application/json' }],
    body: '{"tag":"{{$trigger.collection}}"}',
  },
};
const ops = await d.get(`/operations?filter=${q({ flow: { _eq: flow.id }, key: { _eq: opKey } })}&limit=1`);
const op = ops[0] ? await d.patch(`/operations/${ops[0].id}`, opBody) : await d.post('/operations', opBody);
await d.patch(`/flows/${flow.id}`, { operation: op.id });

if (restricted.size) {
  console.warn(
    `bootstrap: WARNING ${restricted.size} permissions applied WITHOUT custom rules (no license key: row filters, ` +
      'field subsets and validation are restricted). Published-only reads and editor/publisher separation must be ' +
      'enforced by the web app until a license is in place. See apps/cms/README.md.',
  );
}
console.log('bootstrap: policies, roles, permissions, web-reader token and revalidation flow applied');
