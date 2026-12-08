---
id: DATA-erd
type: data
title: "Entity relationship diagrams"
status: draft
confidence: proposed
sources: [docs/50-data/content-model.md]
verified_at: n/a
updated: 2026-12-08
related: [DATA-content-model, DATA-leads-database]
---

# Entity relationship diagrams

Three diagrams: content overview, page builder detail, and the leads database. Field detail is in [content model](content-model.md) and [leads database](leads-database.md). The leads database has no foreign keys to the content database: the two are separate databases (see [schema ownership](schema-ownership.md)); `site` and `form_key` are copied values.

## Content database: overview

```mermaid
erDiagram
    sites ||--o| site_settings : has
    sites ||--o{ pages : owns
    sites ||--o{ financial_products : owns
    sites ||--o{ articles : owns
    sites ||--o{ forms : owns
    sites ||--o{ navigation : owns
    sites ||--o{ redirects : owns
    product_categories ||--o{ financial_products : groups
    financial_products }o--o{ disclaimers : "M2M via junction"
    financial_products }o--o| forms : primary_form
    authors ||--o{ articles : writes
    article_categories ||--o{ articles : groups
    forms ||--o{ form_fields : defines
    consent_texts ||--o{ forms : "pinned by"
    seo_metadata ||--o{ pages : describes
    seo_metadata ||--o{ financial_products : describes
    seo_metadata ||--o{ articles : describes
```

## Content database: page builder detail

```mermaid
erDiagram
    pages ||--o{ pages_blocks : contains
    pages_blocks }o--|| block_hero : "M2A"
    pages_blocks }o--|| block_rich_text : "M2A"
    pages_blocks }o--|| block_cta : "M2A"
    pages_blocks }o--|| block_card_grid : "M2A"
    pages_blocks }o--|| block_faq : "M2A"
    pages_blocks }o--|| block_product_highlight : "M2A"
    pages_blocks }o--|| block_form : "M2A"
    block_product_highlight }o--|| financial_products : shows
    block_form }o--|| forms : places
    pages {
        uuid id PK
        uuid site FK
        string locale
        string slug
        string status
    }
    pages_blocks {
        uuid id PK
        uuid pages_id FK
        string collection
        string item
        int sort
    }
```

An M2A row points to exactly one block row, in the collection named by `pages_blocks.collection`. The relation is polymorphic, so the database cannot enforce it with a foreign key; Directus resolves it.

## Leads database

```mermaid
erDiagram
    lead_submission ||--|| lead_outbox : "one outbox row"
    lead_submission ||--o{ lead_delivery_attempt : "many attempts"
    lead_submission {
        uuid id PK
        text site
        text form_key
        int form_version
        jsonb payload
        int consent_text_version
        timestamptz consent_given_at
        text idempotency_key UK
        text source_url
        jsonb utm
        timestamptz created_at
        text status
    }
    lead_outbox {
        uuid submission_id PK
        text status
        int attempts
        timestamptz next_attempt_at
        text last_error
        text locked_by
        timestamptz locked_at
    }
    lead_delivery_attempt {
        uuid submission_id FK
        int attempt_no
        timestamptz started_at
        timestamptz finished_at
        text outcome
        int crm_response_code
        text crm_external_id
        text error_class
    }
```
