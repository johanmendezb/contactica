// Visual-side text per language (headlines, bullets and notes come from deck.<lang>.md).
export const S = {
  es: {
    footer: "Contactica | Modernización web",
    file: "contactica-modernizacion-es",
    cover: { kicker: "Propuesta técnica para el próximo trimestre", chain: ["Negocio", "Arquitectura y migración", "Datos y leads", "Entrega y demo", "Incidente P0", "Equipo, agentes y hoja de ruta"], live: "Demo en vivo", bullets: 2, presenter: "Johan Méndez" },
    s2: { cards: [
      { pain: "Core Web Vitals y SEO", effect: "Menos tráfico orgánico", big: "2,5 s", label: "LCP, percentil 75" },
      { pain: "Rigidez operativa", effect: "Campañas y formularios lentos", big: "99,95 %", label: "leads aceptados" },
      { pain: "Producción ajena", effect: "Riesgo de caídas, cambios opacos", big: "99,9 %", label: "rutas críticas" } ],
      painLbl: "Dolor", effLbl: "Efecto", measLbl: "Medida de éxito (propuesta)",
      band: "Tolerancia cero se traduce en objetivos medibles, propuestos para discutir" },
    s4: { layers: [
      ["Migración por rutas", "Cada ruta vuelve a WordPress en minutos"],
      ["Blue/green en AKS", "Reversa en segundos"],
      ["Tres zonas de Azure", "Una falla de zona no tumba el sitio"],
      ["Respaldo estático", "Si el cluster no responde, Front Door sirve lo esencial"],
      ["Cola de leads", "Si el CRM cae, ningún lead aceptado se pierde"] ] },
    s5: { head: ["Tipo de página", "Renderizado", "Razón"], rows: [
      ["Home, producto y landing", "SSG / ISR", "Revalidación al publicar"],
      ["Artículos", "ISR", "Regeneración incremental"],
      ["Buscadores y simuladores", "SSR, solo si hace falta", "Dependen de la petición"] ] },
    s6: { left: "Contenido en Directus, 8 entidades", right: "Leads en base aparte, 3 tablas", states: ["pending_delivery", "failed_retrying", "delivered", "dead_letter"], statesLbl: "Estados del lead" },
    s7: { flagsTitle: "Desplegar no es liberar",
      classHead: ["Clase", "Estrategia", "Reversa", "Pasos del proveedor"], classes: [
        ["Estándar (por defecto)", "Blue/green, un cambio", "Al azul, segundos", "1 cambio"],
        ["Parche de bajo riesgo", "Actualización gradual", "Deshacer, minutos", "1 cambio, más barato"],
        ["Hotfix", "Blue/green exprés", "Al azul, segundos", "1 cambio de emergencia"],
        ["Alta incertidumbre, flag", "Flag activa, 5 / 25 / 100 %", "Se apaga sin deploy", "0 para avanzar"] ] },
    s8: { steps: [
      ["Enviar un lead", "202 aceptado"], ["CRM caído o flag apagado", "el lead espera"], ["Enviar otro lead", "sigue aceptado"], ["Consultar la base", "failed_retrying"], ["CRM de vuelta", "el worker reintenta"], ["Entregado una sola vez", "sin duplicados"], ["Paquete de entrega", "release.json"] ],
      inside: "Lo que ocurre por dentro" },
    s9: { segs: [
      ["0-5 min", "Declarar y asignar roles", "Puente abierto"],
      ["5-15 min", "Acotar y primer parte", "Parte min 15"],
      ["15-30 min", "Retroceso del borde y respaldo de leads", "Parte min 30"],
      ["30-45 min", "Verificar por el borde real", "Parte min 45"],
      ["45-60 min", "Estabilizar y parte de recuperación", "Parte min 60"] ],
      agentsTitle: "Agentes durante el incidente", agents: [
        ["Analista de incidente", "Lee telemetría en solo lectura y propone hipótesis con evidencia"],
        ["Redactor de partes", "Borrador cada 15 minutos, una persona lo envía"],
        ["Asistente de post-mortem", "Ordena la línea de tiempo"] ],
      gate: "La IA propone, una persona decide y ejecuta" },
    s10: { cols: [
      { who: "Líder", owns: ["Arquitectura y ADR", "CI/CD y paquete de entrega", "Proveedor, sincronía semanal (diaria en salidas a producción)", "Pipeline de leads"], tests: "Estrategia y puertas de CI; contrato (adaptador CRM, suite del borde); verificación de release", decides: "Propuesta de go/no-go, disparador de retroceso" },
      { who: "Mid", owns: ["Renderizado y migración de contenido", "Mapa 301", "Suplente en incidentes"], tests: "Integración (Directus, leads con base real, worker con CRM simulado); E2E con Playwright; regresión por migración (paridad de URL, HTML y metadatos)", decides: "Modo de renderizado por tipo de página" },
      { who: "Junior", owns: ["Biblioteca de bloques", "Metadatos y datos estructurados", "Accesibilidad", "Informes de validación"], tests: "Unitarias de bloques; accesibilidad (axe y teclado); regresión SEO; fixtures; E2E en pareja con el Mid", decides: "Detalle interno de componentes" } ],
      ownsLbl: "Dueño de", testsLbl: "Pruebas", allTests: "Todos escriben las pruebas unitarias de su propio código (Definition of Done)", decLbl: "Decide solo", pairTitle: "Se hace en pareja",
      pairs: [["Mapa 301 de cada migración", "Mid + Líder"], ["Migraciones de esquema", "Líder + autor"], ["Formulario y adaptador al CRM", "Líder + autor"], ["Pruebas de contrato del borde", "Líder + enlace"]] },
    s11: { hubLbl: "Hub", hubSub: "Orquestador, lo opera la persona ingeniera", spokes: ["Planificador", "Constructor", "Revisor", "Verificador", "Guardián de documentos"], onDemand: "A demanda", onDemandSub: "Migración, SEO, incidente", lifeTitle: "Ciclo 360", life: [["Planear", "/plan"], ["Especificar", "/spec"], ["Construir", "/build"], ["Revisar", "/review"], ["Verificar", "/verify"], ["Documentar", "/docs-sync"], ["Entregar", "/release-package"]], layersTitle: "Arnés", layers: ["Contexto", "Procedimiento", "Protecciones (hooks)", "Verificación (puertas)", "Aprobación humana"] },
    s12: { phases: [
      ["Descubrimiento", "Sem. 1-2", 2, "Decisiones, accesos, líneas base"],
      ["Base", "Sem. 3-4", 2, "Pipeline, paquete ensayado, modelo de contenido"],
      ["Primera migración", "Sem. 5-7", 3, "Formularios como contenido, cola de leads, mapa 301"],
      ["Salida controlada", "Sem. 8-9", 2, "Runbook P0 ensayado, congelamiento tras despliegue"],
      ["Ampliar", "Sem. 10-12", 3, "Segunda migración, limpieza de etiquetas"] ],
      decTitle: "Cómo medimos el éxito del trimestre", decs: [
      ["Velocidad de las páginas migradas", "Mejor que hoy (Core Web Vitals)"], ["Tráfico orgánico", "Igual o mayor que hoy"], ["Leads perdidos", "Cero"], ["Tiempo para lanzar un formulario", "De semanas a días (el equipo de marketing lo crea en el CMS sin desplegar)"], ["Releases con reversa probada", "Todos"] ] },
  },
  en: {
    footer: "Contactica | Web modernization",
    file: "contactica-modernization-en",
    cover: { kicker: "Technical proposal for the next quarter", chain: ["Business", "Architecture and migration", "Data and leads", "Delivery and demo", "P0 incident", "Team, agents and roadmap"], live: "Live demo", bullets: 2, presenter: "Johan Méndez" },
    s2: { cards: [
      { pain: "Core Web Vitals and SEO", effect: "Less organic traffic", big: "2.5 s", label: "LCP, 75th percentile" },
      { pain: "Operational rigidity", effect: "Slow campaigns and forms", big: "99.95%", label: "leads accepted" },
      { pain: "Production owned by others", effect: "Outage risk, opaque changes", big: "99.9%", label: "critical routes" } ],
      painLbl: "Pain", effLbl: "Effect", measLbl: "Success measure (proposal)",
      band: "Zero tolerance becomes measurable targets, proposed for discussion" },
    s4: { layers: [
      ["Route-by-route migration", "Each route goes back to WordPress in minutes"],
      ["Blue/green on AKS", "Rollback in seconds"],
      ["Three Azure zones", "A zone failure does not take the site down"],
      ["Static fallback", "If the cluster does not respond, Front Door serves the essentials"],
      ["Lead queue", "If the CRM goes down, no accepted lead is lost"] ] },
    s5: { head: ["Page type", "Rendering", "Reason"], rows: [
      ["Home, product and landing", "SSG / ISR", "Revalidate on publish"],
      ["Articles", "ISR", "Incremental regeneration"],
      ["Finders and simulators", "SSR, only if needed", "Depend on the request"] ] },
    s6: { left: "Content in Directus, 8 entities", right: "Leads in a separate database, 3 tables", states: ["pending_delivery", "failed_retrying", "delivered", "dead_letter"], statesLbl: "Lead states" },
    s7: { flagsTitle: "Deploy is not release",
      classHead: ["Class", "Strategy", "Rollback", "Provider steps"], classes: [
        ["Standard (default)", "Blue/green, one switch", "To blue, seconds", "1 change"],
        ["Low-risk patch", "Rolling update", "Undo, minutes", "1 change, cheaper"],
        ["Hotfix", "Expedited blue/green", "To blue, seconds", "1 emergency change"],
        ["High uncertainty, flag", "Flag on, 5 / 25 / 100%", "Off without a deploy", "0 to progress"] ] },
    s8: { steps: [
      ["Submit a lead", "202 accepted"], ["CRM down or flag off", "the lead waits"], ["Submit another lead", "still accepted"], ["Query the database", "failed_retrying"], ["CRM back up", "the worker retries"], ["Delivered once", "no duplicates"], ["Delivery package", "release.json"] ],
      inside: "What happens inside" },
    s9: { segs: [
      ["0-5 min", "Declare and assign roles", "Bridge open"],
      ["5-15 min", "Scope and first update", "Update at min 15"],
      ["15-30 min", "Edge rollback and lead backup", "Update at min 30"],
      ["30-45 min", "Verify through the real edge", "Update at min 45"],
      ["45-60 min", "Stabilize and recovery update", "Update at min 60"] ],
      agentsTitle: "Agents during the incident", agents: [
        ["Incident analyst", "Reads telemetry read-only and proposes hypotheses with evidence"],
        ["Update writer", "A draft every 15 minutes, a person sends it"],
        ["Post-mortem assistant", "Orders the timeline"] ],
      gate: "AI proposes, a person decides and acts" },
    s10: { cols: [
      { who: "Lead", owns: ["Architecture and ADRs", "CI/CD and delivery package", "Provider, weekly sync (daily in go-live weeks)", "Lead pipeline"], tests: "Strategy and CI gates; contract tests (CRM adapter, edge suite); release verification", decides: "Go/no-go proposal, rollback trigger" },
      { who: "Mid", owns: ["Rendering and content migration", "301 map", "Incident deputy"], tests: "Integration (Directus, leads on a real database, worker on a mock CRM); Playwright E2E; per-migration regression (URL parity, HTML and metadata diff)", decides: "Rendering mode per page type" },
      { who: "Junior", owns: ["Block library", "Metadata and structured data", "Accessibility", "Validation reports"], tests: "Block unit tests; accessibility (axe and keyboard); SEO regression; fixtures; E2E paired with the Mid", decides: "Component internals" } ],
      ownsLbl: "Owns", testsLbl: "Tests", allTests: "Everyone writes unit tests for their own code (Definition of Done)", decLbl: "Decides alone", pairTitle: "Done in pairs",
      pairs: [["301 map of each migration", "Mid + Lead"], ["Schema migrations", "Lead + author"], ["Form and CRM adapter", "Lead + author"], ["Edge contract tests", "Lead + liaison"]] },
    s11: { hubLbl: "Hub", hubSub: "Orchestrator, run by the engineer", spokes: ["Planner", "Builder", "Reviewer", "Verifier", "Docs-keeper"], onDemand: "On demand", onDemandSub: "Migration, SEO, incident", lifeTitle: "360 lifecycle", life: [["Plan", "/plan"], ["Specify", "/spec"], ["Build", "/build"], ["Review", "/review"], ["Verify", "/verify"], ["Document", "/docs-sync"], ["Deliver", "/release-package"]], layersTitle: "Harness", layers: ["Context", "Procedure", "Guardrails (hooks)", "Verification (gates)", "Human approval"] },
    s12: { phases: [
      ["Discovery", "Wk 1-2", 2, "Decisions, access, baselines"],
      ["Foundation", "Wk 3-4", 2, "Pipeline, rehearsed package, content model"],
      ["First migration", "Wk 5-7", 3, "Forms as content, lead queue, 301 map"],
      ["Controlled rollout", "Wk 8-9", 2, "P0 runbook rehearsed, post-deploy freeze"],
      ["Expand", "Wk 10-12", 3, "Second migration, tag cleanup"] ],
      decTitle: "How we measure the quarter's success", decs: [
      ["Speed of migrated pages", "Better than today (Core Web Vitals)"], ["Organic traffic", "Equal or higher than today"], ["Lost leads", "Zero"], ["Time to launch a form", "From weeks to days (the marketing team creates it in the CMS without deploying)"], ["Releases with a proven rollback", "All"] ] },
  },
};
