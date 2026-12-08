#!/usr/bin/env node
// Seed content for local development and CI (Spanish copy: it is the client's site).
// Idempotent: every item is looked up by its natural key (slug, key, code+version) and created only
// when missing. Brand and product copy are fictional placeholders, not client facts.
import { connect, findOne, waitForDirectus } from './lib.mjs';

const d = await connect();
await waitForDirectus(d.base);

async function ensure(collection, filter, data) {
  const found = await findOne(d, collection, filter);
  if (found) return found;
  const created = await d.post(`/items/${collection}`, data);
  console.log(`  + ${collection} ${JSON.stringify(filter)}`);
  return created;
}
const eq = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { _eq: v }]));

// ---- site and settings ----------------------------------------------------------------------
const site = await ensure('sites', eq({ key: 'main' }), {
  key: 'main', name: 'Sitio principal', hostname: 'localhost:3000', default_locale: 'es', status: 'active',
});
const seoHome = await ensure('seo_metadata', eq({ title: 'Seguros para ti y tu familia' }), {
  title: 'Seguros para ti y tu familia',
  description: 'Compara y contrata seguros de auto, vida y hogar con asesoría personalizada.',
  robots: 'index_follow', json_ld_type: 'WebPage',
});
const seoProduct = await ensure('seo_metadata', eq({ title: 'Seguro de Auto | Cobertura completa' }), {
  title: 'Seguro de Auto | Cobertura completa',
  description: 'Protege tu vehículo con cobertura contra daños, robo y responsabilidad civil.',
  robots: 'index_follow', json_ld_type: 'FinancialProduct',
});
const seoArticle = await ensure('seo_metadata', eq({ title: 'Cómo elegir tu seguro de auto' }), {
  title: 'Cómo elegir tu seguro de auto',
  description: 'Cinco criterios para comparar coberturas, deducibles y exclusiones.',
  robots: 'index_follow', json_ld_type: 'Article',
});
const seoVida = await ensure('seo_metadata', eq({ title: 'Seguro de Vida | Respaldo para tu familia' }), {
  title: 'Seguro de Vida | Respaldo para tu familia',
  description: 'Define capital asegurado y beneficiarios con coberturas por invalidez y enfermedades graves.',
  robots: 'index_follow', json_ld_type: 'FinancialProduct',
});
const seoHogar = await ensure('seo_metadata', eq({ title: 'Seguro de Hogar | Protege tu vivienda' }), {
  title: 'Seguro de Hogar | Protege tu vivienda',
  description: 'Cobertura contra incendio, robo y daños por agua con asistencia domiciliaria.',
  robots: 'index_follow', json_ld_type: 'FinancialProduct',
});
const seoHogarArticle = await ensure('seo_metadata', eq({ title: 'Qué cubre un seguro de hogar' }), {
  title: 'Qué cubre un seguro de hogar',
  description: 'Coberturas habituales, exclusiones y cómo definir el valor asegurado de tu vivienda.',
  robots: 'index_follow', json_ld_type: 'Article',
});
const seoNosotros = await ensure('seo_metadata', eq({ title: 'Nosotros | Quiénes somos' }), {
  title: 'Nosotros | Quiénes somos',
  description: 'Conoce a nuestro equipo y cómo acompañamos a las familias en la elección de su seguro.',
  robots: 'index_follow', json_ld_type: 'WebPage',
});
await ensure('site_settings', eq({ site: site.id }), {
  site: site.id, brand_name: 'Marca Ejemplo', default_seo: seoHome.id,
  contact_fallback: { phone: '+57 601 000 0000', whatsapp: '+57 300 000 0000' },
  consent_config: { categories: ['necessary', 'analytics', 'marketing'] },
});

// ---- navigation -----------------------------------------------------------------------------
await ensure('navigation', eq({ site: site.id, key: 'header' }), {
  site: site.id, key: 'header',
  items: [
    { label: 'Inicio', target: { type: 'path', value: '/' }, order: 1 },
    { label: 'Productos', target: { type: 'path', value: '/productos/seguro-auto' }, order: 2,
      children: [{ label: 'Seguro de Auto', target: { type: 'path', value: '/productos/seguro-auto' }, order: 1 }] },
    { label: 'Blog', target: { type: 'path', value: '/blog/como-elegir-seguro-auto' }, order: 3 },
  ],
});
await ensure('navigation', eq({ site: site.id, key: 'footer' }), {
  site: site.id, key: 'footer',
  items: [
    { label: 'Contacto', target: { type: 'path', value: '/' }, order: 1 },
    { label: 'Aviso de privacidad', target: { type: 'path', value: '/privacidad' }, order: 2 },
  ],
});

// ---- legal copy, form ------------------------------------------------------------------------
const consent = await ensure('consent_texts', eq({ code: 'contact-consent', version: 1 }), {
  code: 'contact-consent', version: 1, status: 'published', published_at: new Date().toISOString(),
  body: '<p>Autorizo el tratamiento de mis datos personales para que un asesor me contacte sobre los productos que consulte, conforme a la política de privacidad.</p>',
});
const disclaimer = await ensure('disclaimers', eq({ code: 'risk-warning', version: 1 }), {
  code: 'risk-warning', version: 1, status: 'published', effective_from: '2026-01-01',
  body: '<p>Las condiciones, coberturas y exclusiones completas constan en la póliza. Esta información es de carácter general y no constituye una oferta vinculante.</p>',
});
const form = await ensure('forms', eq({ key: 'contact', site: site.id }), {
  site: site.id, key: 'contact', name: 'Contacto', slug: 'contacto', locale: 'es', status: 'published', version: 1,
  consent_text: consent.id, crm_campaign: 'web-contact',
  success_message: 'Gracias, recibimos tus datos. Un asesor te contactará pronto.',
});
const fieldDefs = [
  { name: 'full_name', label: 'Nombre completo', type: 'text', required: true, validation: { min: 2, max: 120 }, crm_field: 'FullName', sort: 1 },
  { name: 'email', label: 'Correo electrónico', type: 'email', required: true, crm_field: 'Email', sort: 2 },
  { name: 'phone', label: 'Teléfono', type: 'phone', required: false, crm_field: 'Phone', sort: 3 },
  { name: 'product_interest', label: 'Producto de interés', type: 'select', required: true, crm_field: 'ProductInterest', sort: 4,
    options: [{ value: 'seguro-auto', label: 'Seguro de Auto' }, { value: 'seguro-vida', label: 'Seguro de Vida' }, { value: 'seguro-hogar', label: 'Seguro de Hogar' }] },
];
for (const fd of fieldDefs) await ensure('form_fields', eq({ form: form.id, name: fd.name }), { form: form.id, ...fd });

// ---- products --------------------------------------------------------------------------------
const category = await ensure('product_categories', eq({ slug: 'seguros' }), { name: 'Seguros', slug: 'seguros', sort: 1, site: site.id });
const productDefs = [
  {
    slug: 'seguro-auto', name: 'Seguro de Auto', seo: seoProduct,
    summary: 'Cobertura integral para tu vehículo: daños propios, robo, responsabilidad civil y asistencia en carretera.',
    body: '<h2>Tu auto protegido en todo momento</h2><p>Elige entre cobertura básica y cobertura completa, con asistencia en carretera las 24 horas y red de talleres aliados.</p><ul><li>Daños propios y a terceros</li><li>Pérdida por robo</li><li>Asistencia en carretera</li></ul>',
    eligibility: '<p>Vehículos de hasta 15 años de antigüedad, matriculados y con revisión técnica al dia.</p>',
  },
  {
    slug: 'seguro-vida', name: 'Seguro de Vida', seo: seoVida,
    summary: 'Respaldo económico para tu familia ante fallecimiento o invalidez, con coberturas adicionales opcionales.',
    body: '<h2>Tranquilidad para quienes más quieres</h2><p>Define el capital asegurado y los beneficiarios, y agrega coberturas por enfermedades graves o invalidez.</p><ul><li>Capital asegurado a tu medida</li><li>Cobertura por invalidez</li><li>Beneficiarios designados</li></ul>',
    eligibility: '<p>Personas de 18 a 65 años, sujeto a declaración de salud.</p>',
  },
  {
    slug: 'seguro-hogar', name: 'Seguro de Hogar', seo: seoHogar,
    summary: 'Protege tu vivienda y su contenido frente a incendio, robo, daños por agua y responsabilidad civil.',
    body: '<h2>Tu casa, protegida</h2><p>Cubre la estructura y los bienes del hogar, con asistencia domiciliaria para urgencias de plomería, electricidad y cerrajería.</p><ul><li>Incendio y daños por agua</li><li>Robo de contenido</li><li>Asistencia domiciliaria</li></ul>',
    eligibility: '<p>Viviendas urbanas habitadas, propias o arrendadas.</p>',
  },
];
for (const def of productDefs) {
  const created = await ensure('financial_products', eq({ slug: def.slug, site: site.id }), {
    site: site.id, slug: def.slug, locale: 'es', status: 'published', name: def.name, category: category.id,
    summary: def.summary, body: def.body, eligibility: def.eligibility,
    effective_from: '2026-01-01', seo: def.seo.id, primary_form: form.id,
  });
  if (!(await findOne(d, 'financial_products_disclaimers', eq({ financial_products_id: created.id, disclaimers_id: disclaimer.id })))) {
    await d.post('/items/financial_products_disclaimers', { financial_products_id: created.id, disclaimers_id: disclaimer.id, sort: 1 });
  }
}

// ---- article ---------------------------------------------------------------------------------
const author = await ensure('authors', eq({ slug: 'equipo-editorial' }), { name: 'Equipo editorial', slug: 'equipo-editorial', role_title: 'Redacción', bio: 'Contenido educativo sobre seguros.' });
const aCat = await ensure('article_categories', eq({ slug: 'guias' }), { name: 'Guías', slug: 'guias', site: site.id });
await ensure('articles', eq({ slug: 'como-elegir-seguro-auto', site: site.id }), {
  site: site.id, slug: 'como-elegir-seguro-auto', locale: 'es', status: 'published', title: 'Cómo elegir tu seguro de auto',
  excerpt: 'Cinco criterios para comparar coberturas, deducibles y exclusiones antes de contratar.',
  body: '<p>Elegir un seguro de auto no es solo comparar precios. Revisa la cobertura, el deducible, las exclusiones, la red de talleres y la rapidez de atención de siniestros.</p><h2>1. Cobertura</h2><p>Confirma que incluya daños a terceros y pérdida total.</p><h2>2. Deducible</h2><p>Un deducible bajo sube la prima: encuentra tu equilibrio.</p>',
  author: author.id, category: aCat.id, tags: ['auto', 'guia', 'coberturas'], published_at: new Date().toISOString(), seo: seoArticle.id,
});

await ensure('articles', eq({ slug: 'que-cubre-un-seguro-de-hogar', site: site.id }), {
  site: site.id, slug: 'que-cubre-un-seguro-de-hogar', locale: 'es', status: 'published', title: 'Qué cubre un seguro de hogar',
  excerpt: 'Coberturas habituales, exclusiones y cómo definir el valor asegurado de tu vivienda.',
  body: '<p>Un seguro de hogar protege la estructura y el contenido de tu vivienda. Antes de contratar, revisa qué eventos cubre y cuáles excluye.</p><h2>Eventos habituales</h2><p>Incendio, daños por agua, robo y responsabilidad civil frente a terceros.</p><h2>Valor asegurado</h2><p>Declara el valor de reposición, no el de compra, para evitar infraseguro.</p>',
  author: author.id, category: aCat.id, tags: ['hogar', 'guia', 'coberturas'], published_at: new Date().toISOString(), seo: seoHogarArticle.id,
});

// ---- home page with blocks --------------------------------------------------------------------
const home = await ensure('pages', eq({ slug: 'home', site: site.id }), {
  site: site.id, slug: 'home', locale: 'es', status: 'published', title: 'Inicio', path: '/', seo: seoHome.id,
});
const hasBlocks = (await d.get(`/items/pages_blocks?filter=${encodeURIComponent(JSON.stringify({ pages_id: { _eq: home.id } }))}&limit=1`)).length > 0;
if (!hasBlocks) {
  const hero = await d.post('/items/block_hero', {
    internal_label: 'Home hero', headline: 'Seguros claros para ti y tu familia',
    subheadline: 'Compara coberturas, contrata en minutos y recibe asesoría personalizada.', cta_label: 'Ver Seguro de Auto', cta_target: '/productos/seguro-auto',
  });
  const text = await d.post('/items/block_rich_text', {
    internal_label: 'Home intro',
    body: '<h2>Por qué elegirnos</h2><p>Acompañamos cada etapa: desde la cotización hasta la atención de siniestros, con transparencia en coberturas y exclusiones.</p>',
  });
  const cta = await d.post('/items/block_cta', {
    internal_label: 'Home CTA', label: 'Hablar con un asesor', target: '#contacto', variant: 'primary', supporting_text: 'Sin compromiso. Te respondemos el mismo día hábil.',
  });
  const formBlock = await d.post('/items/block_form', {
    internal_label: 'Home contact form', form: form.id, heading: 'Quiero que me contacten', success_message: form.success_message,
  });
  const order = [['block_hero', hero], ['block_rich_text', text], ['block_cta', cta], ['block_form', formBlock]];
  for (const [i, [collection, item]] of order.entries()) {
    await d.post('/items/pages_blocks', { pages_id: home.id, collection, item: String(item.id), sort: i + 1 });
  }
  console.log('  + home blocks (hero, rich text, cta, form)');
}

// ---- "nosotros" page (target of a legacy redirect) ---------------------------------------------
const nosotros = await ensure('pages', eq({ slug: 'nosotros', site: site.id }), {
  site: site.id, slug: 'nosotros', locale: 'es', status: 'published', title: 'Nosotros', path: '/nosotros', seo: seoNosotros.id,
});
const nosotrosBlocks = (await d.get(`/items/pages_blocks?filter=${encodeURIComponent(JSON.stringify({ pages_id: { _eq: nosotros.id } }))}&limit=1`)).length > 0;
if (!nosotrosBlocks) {
  const text = await d.post('/items/block_rich_text', {
    internal_label: 'Nosotros intro',
    body: '<h2>Quiénes somos</h2><p>Somos un equipo de asesores que ayuda a las familias a comparar y contratar seguros con transparencia en coberturas y exclusiones.</p>',
  });
  await d.post('/items/pages_blocks', { pages_id: nosotros.id, collection: 'block_rich_text', item: String(text.id), sort: 1 });
  console.log('  + nosotros blocks');
}

// ---- a sample legacy redirect ----------------------------------------------------------------
await ensure('redirects', eq({ site: site.id, from_path: '/seguros/auto.html' }), {
  site: site.id, from_path: '/seguros/auto.html', to_path: '/productos/seguro-auto', status_code: '301', source: 'migration', note: 'Sample legacy URL',
});

console.log('seed: done');
