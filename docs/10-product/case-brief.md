---
id: PROD-case-brief
type: product
title: Case Brief
status: current
confidence: verified-source
sources: [the case document provided by the client team]
verified_at: n/a
updated: 2026-12-07
related: [PROD-case-analysis, STATE-open-questions]
---

# Case Brief

Faithful English restatement of the case, section by section. Everything here is a **Case fact**. Our reading, assumptions and decisions live in [Case Analysis](case-analysis.md).

## Header

- Deliverable: executive/technical presentation (maximum 8 to 12 slides, in PPT, Google Slides or PDF) plus architecture and data diagrams.
- Proposal format: a 30 minute presentation to the technical team and management, followed by 30 minutes of Q&A.

## 1. Business context and current situation

A major corporate client (financial/insurance sector, with zero tolerance for production outages) runs a main portal and several microsites on traditional, monolithic WordPress. Current problems:

- **Restrictive infrastructure.** Servers run in an environment managed by an external infrastructure provider on Azure. Our development team has no direct access to the servers or to real-time logs. Every production release needs formal approvals and coordination with third parties.
- **Performance and SEO.** Plugins and analytics scripts (GTM, conversion pixels) are degrading Core Web Vitals and organic ranking.
- **Operational rigidity.** Any structural change, or integrating new lead-capture forms into the CRM, takes too much development and regression testing time.

## 2. The challenge (objective)

Client management approved a plan to modernize the platform during the next quarter. As technical reference of the project, we must design a comprehensive proposal covering three pillars.

### Pillar A: Migration architecture, data modeling and SEO (frontend and backend)

- **Architecture and coexistence.** Propose how to migrate gradually from monolithic WordPress to a decoupled architecture based on Next.js (frontend) and a headless CMS (for example Directus or Strapi), ensuring zero downtime during the transition.
- **Schema and database design.** Define the plan and structure for modeling tables/collections and relations in the headless CMS database, to support the key entities of the new portal (for example dynamic pages and reusable components, financial products, articles/blog, forms, global settings and metadata). Explain how to guarantee scalability and a clean migration of current content.
- **SEO and ranking protection.** Explicitly explain how this technology change affects current SEO and which technical plan will protect and improve ranking (for example URL mapping and 301 redirects, SSR/SSG/ISR rendering strategy per page type, dynamic metadata, sitemaps, structured data, and Core Web Vitals optimization against GTM scripts).

### Pillar B: Deployment and quality strategy (DevOps / CI-CD)

Given that an external provider controls production infrastructure, design a workflow and CI/CD pipeline that lets our team validate quality, schema integrity, security and performance before handing the package to the provider, minimizing blockers, dependencies and emergency rollbacks.

### Pillar C: Stress management in a critical outage, team and AI agent strategy

- **Crisis scenario (high stress).** Two hours after the first production release of the new architecture, an update by the infrastructure provider to the firewall/CDN causes a total outage of the main portal and blocks the lead-capture forms. The site is offline at peak hours, the client's VP of Marketing demands immediate answers, and management wants visibility every 15 minutes. Define the step-by-step action plan for the first 60 minutes: how to handle pressure and client communication, how to unblock coordination with the external provider, which technical protocol to run to restore service or trigger a rollback, and which post-mortem deliverable to produce afterwards.
- **Leadership and AI agent workflow architecture.**
  - Indicate how tasks would be distributed if leading 1 Mid-level developer and 1 Junior.
  - Full freedom to propose AI agents (in development flow, testing, QA, content migration, SEO audit, or inside the product itself). Explain which agents, how they would be implemented technically (tools, MCPs, contexts/rules, repository or CI/CD integration) and which human controls would guarantee quality and security.

## 3. Delivery and presentation guidelines

- **Architectural and strategic focus.** No working code is required. The focus is decision-making, clear diagrams (architecture, CI/CD flow, and entity-relationship model/schemas) and clarity of communication.
- **Mixed audience.** The presentation audience includes technical profiles as well as business leaders and other areas (Data, Analytics, Media), so business impact comes before technical detail.

## Deliverables requested

- [ ] Presentation of 8 to 12 slides (PPT, Google Slides or PDF)
- [ ] Architecture diagram
- [ ] CI/CD flow diagram
- [ ] ERD / schemas diagram
- [ ] 30 minute talk
- [ ] 30 minute Q&A
- [ ] Mixed audience: business impact first, then technical depth
- [ ] No functional code required (decisions, diagrams, communication)
