# Modernización de la plataforma web, propuesta técnica

Presentación de 30 minutos (más 30 de preguntas) para el equipo técnico y la dirección del cliente. Presenta Johan Méndez.

Convenciones, las cifras de SLO son propuestas para discutir, no compromisos ni hechos del cliente. Todo lo que no viene del caso se marca como supuesto o decisión.

Tiempo total de 30 minutos (29 de contenido, incluida la demo de 4, más 1 de colchón).

---

## 1. Modernizar sin detener la operación

**On-slide text**
- Agenda (negocio, arquitectura, migración y SEO, datos y leads, CI/CD y demo, incidente P0, equipo y agentes de IA, hoja de ruta y medidas de éxito)

**Visual**
Portada limpia con título y una línea de agenda en seis hitos (negocio, arquitectura y migración, datos y leads, entrega con demo, incidente P0, equipo y agentes con hoja de ruta). Marcar con un icono el punto de la demo en vivo.

**Speaker notes**
Buenos días y gracias por el tiempo. Soy Johan Méndez y voy a presentarles cómo propongo modernizar el portal y los micrositios durante el próximo trimestre.

Voy a seguir un orden pensado para esta mesa. Empiezo por el negocio, qué problema resolvemos y cómo sabremos que lo logramos. Después paso a la arquitectura, a cómo migramos sin detener la operación, a cómo protegemos el posicionamiento orgánico y a cómo modelamos los datos y los leads. Hacia la mitad les muestro una demostración en vivo de unos cuatro minutos, un lead que sobrevive a una caída del CRM y el paquete de entrega que recibiría el proveedor. Luego trabajo el escenario crítico de los primeros sesenta minutos, cómo distribuyo el trabajo con un desarrollador Mid y un Junior, cómo usamos agentes de IA con controles humanos, y cierro con la hoja de ruta y cómo mediremos el éxito del trimestre.

Una advertencia de honestidad, donde el caso no da un dato, lo llamo supuesto, y los objetivos numéricos que veamos son propuestas para discutir, no promesas. Al final hay treinta minutos para sus preguntas y quiero que sean exigentes.

**Timing** 1 min

**Transition** Empecemos por lo que importa a la dirección, qué problema de negocio estamos resolviendo.

---

## 2. Un problema de negocio, con velocidad, posicionamiento y leads en juego

**On-slide text**
- Hoy. WordPress monolítico, plugins y etiquetas que frenan Core Web Vitals y SEO
- Cambiar un formulario hacia el CRM es lento y con mucha regresión
- Éxito (propuesta), rutas críticas 99,9 %, leads aceptados 99,95 %, LCP 2,5 s

**Visual**
Tres tarjetas "dolor, efecto en el negocio, medida de éxito", (1) CWV y SEO, menos tráfico orgánico, LCP/INP/CLS en el percentil 75; (2) rigidez operativa, campañas lentas, formularios como contenido; (3) producción ajena, riesgo de caídas, SLOs propuestos. Una banda inferior, "tolerancia cero se traduce en objetivos medibles".

**Speaker notes**
El caso describe tres dolores, y cada uno tiene un costo de negocio. Primero, los plugins y las etiquetas de analítica degradan los Core Web Vitals, y eso castiga el posicionamiento orgánico, que es adquisición de clientes sin pagar medios. Segundo, cualquier cambio estructural o formulario nuevo hacia el CRM tarda demasiado y exige muchas pruebas de regresión. Marketing espera semanas por algo que debería ser contenido. Tercero, producción la controla un proveedor externo, con aprobaciones formales y sin acceso a logs en tiempo real, así que cada despliegue es lento y cada incidente es opaco.

Hay una frase clave del caso, tolerancia cero a caídas. Yo la traduzco a medidas que podamos monitorear, porque prometer cero absoluto sería deshonesto cuando el borde de la red lo opera un tercero. Les propongo, para discutir, disponibilidad de rutas críticas de 99,9 % mensual, aceptación de leads de 99,95 %, y los umbrales de Google en el percentil 75, con LCP de 2,5 segundos. Son propuestas, no datos del cliente. En la primera semana medimos la línea base real.

**Timing** 2 min

**Transition** Con esas medidas en mente, veamos la arquitectura que las hace posibles.

---

## 3. Una arquitectura pequeña y desacoplada, con una frontera clara con el proveedor

**On-slide text**
- Front Door + WAF como única entrada
- Next.js, Directus y un worker de leads, tres cargas de trabajo en AKS
- PostgreSQL y Redis administrados; el CRM nunca está en la ruta del visitante

**Visual**
Versión simplificada (11 nodos máximo) de `docs/40-architecture/target-architecture.md`, diagrama de la sección inicial. Visitante, Front Door + WAF, WordPress (heredado), web Next.js, Directus (cms), lead-worker, PostgreSQL (bases content y leads), Redis, CRM, origen estático de respaldo (Blob), y una banda "Paquete de entrega (ingeniería) aplicado por el proveedor". Sin Key Vault, Monitor ni blue/green en este dibujo.

**Speaker notes**
Esta es la arquitectura objetivo, deliberadamente pequeña. Todo entra por Azure Front Door con WAF, que decide qué origen responde cada ruta. WordPress para lo que aún no migramos, y Next.js para lo migrado. Next.js corre sobre Kubernetes en Azure, AKS, junto a Directus como CMS y un worker que entrega los leads al CRM. Son tres cargas de trabajo, nada de microservicios ni malla de servicios, porque un equipo de tres personas no puede sostener esa complejidad. PostgreSQL y Redis son servicios administrados fuera del clúster.

Tres decisiones a destacar. Uno, las páginas se prerenderizan y se cachean, así que si Directus se cae, se detiene la edición pero no el sitio público. Dos, el CRM no está en el camino del visitante, el formulario escribe en nuestra base y un worker lo entrega después. Tres, la frontera con el proveedor es organizacional, nosotros entregamos un paquete versionado con imágenes inmutables, manifiestos y evidencia; el proveedor lo aplica con sus credenciales. Elegimos AKS por mérito técnico, porque permite verificar la versión nueva antes del tráfico y revertir en segundos, y dejamos Azure Container Apps como alternativa si el proveedor no opera Kubernetes.

**Timing** 2.5 min

**Transition** Y esta arquitectura se construye al lado de WordPress, no en su lugar de un día para otro. Veamos cómo.

---

## 4. Sin detener la operación, en cinco capas

**On-slide text**
- Migración por rutas, cada ruta vuelve a WordPress en minutos
- Blue/green en AKS, reversa en segundos
- Tres zonas de Azure, una falla de zona no tumba el sitio
- Respaldo estático, si el cluster no responde, Front Door sirve lo esencial
- Cola de leads, si el CRM cae, ningún lead aceptado se pierde

**Visual**
Cinco tarjetas uniformes, cada una con el nombre de la capa y una línea de lo que protege. Sin diagrama de rutas. El strangler fig, el DNS y la decisión multi-nube van solo en las notas. Fuente `docs/40-architecture/edge-routing-and-coexistence.md`.

**Speaker notes**
Esta es la respuesta a la pregunta de migración y convivencia con cero tiempo de inactividad. La técnica se llama strangler fig, higuera estranguladora, la plataforma nueva crece alrededor de la vieja y la reemplaza por partes. Front Door sigue siendo la única entrada pública y decide por ruta. Una sección entera, por ejemplo el blog o un producto, se mueve al nuevo origen con un cambio de configuración. WordPress sigue vivo para todo lo demás y no hay cambio de DNS ni día de corte total.

Cada migración tiene un ciclo, inventario de URLs, construcción, validación en una URL de previsualización comparando contra el original, el cambio de ruta como solicitud de cambio revisada, una ventana de observación y solo después retirar la ruta de WordPress. El retroceso es devolver la ruta a WordPress, y eso sale en minutos.

Precisión, cero tiempo de inactividad es una propiedad del mecanismo, no una promesa absoluta. Se construye en capas, migración por rutas, despliegues blue/green dentro de AKS (un solo cambio, verificado antes del tráfico, reversa en segundos), tres zonas de disponibilidad, un respaldo estático y la cola de leads. Descartamos multi-nube porque la base de datos compartida seguiría siendo un punto único de falla y sumaría un segundo proveedor que coordinar. Condición, el proveedor debe gestionar estas rutas como código versionado; es parte del acuerdo de gobierno de cambios del borde.

**Timing** 2.5 min

**Transition** Mover rutas sin perder posicionamiento es el verdadero riesgo. Veamos cómo lo protegemos.

---

## 5. Protegemos el SEO en cada migración

**On-slide text**
- Inventario de URLs (sitemaps, Search Console y analítica)
- Redirecciones 301 probadas en CI, sin cadenas ni 404
- La misma URL siempre que sea posible
- Metadatos, sitemaps y datos estructurados por página
- GTM fuera del camino crítico y Search Console vigilado tras cada migración

**Visual**
Tabla de tres filas "tipo de página, renderizado, razón" (home, producto y landing con SSG/ISR; artículos con ISR; buscadores y simuladores con SSR solo si hace falta). Debajo, cinco pasos numerados. La previsualización en modo borrador es editorial, no SEO, y queda fuera de la tabla. Fuente `docs/10-product/case-analysis.md`, posiciones P7 a P9.

**Speaker notes**
Hay que decirlo claro, una migración tecnológica es un evento de riesgo para el SEO. Nuestro objetivo es neutro primero y positivo después, gracias a la mejora en velocidad.

Los cinco pasos de la lámina se apoyan en estas piezas, y la tabla muestra cómo renderizamos cada tipo de página. La previsualización en modo borrador existe para el editor, no es un tema de SEO. Primero, un inventario completo de URLs a partir del rastreo de WordPress, los sitemaps, Search Console y las páginas más visitadas. Segundo, un mapa de redirecciones 301 en git, probado en cada cambio, toda URL antigua responde 200 o una sola redirección permanente, sin cadenas ni 404, y se mantiene al menos doce meses. Mantenemos las mismas URLs siempre que podamos. Tercero, el renderizado por tipo de página, home, productos y landings estáticos con regeneración incremental cuando se publica contenido; artículos con ISR; y SSR solo donde la página realmente depende de la petición. Cuarto, metadatos dinámicos con canonical, un sitemap por sitio y datos estructurados, organización, migas, preguntas frecuentes, artículo y producto financiero.

Quinta pieza, Core Web Vitals frente a GTM. Con Marketing, Datos y Medios hacemos un inventario de etiquetas con un dueño por cada una, quitamos las muertas, cargamos GTM fuera del camino crítico y con consentimiento, y fijamos un presupuesto de rendimiento en CI. Nunca quitamos una etiqueta sin la firma de su dueño, para no perder medición. El etiquetado del lado del servidor lo evaluamos después, con datos.

**Timing** 2.5 min

**Transition** Para que todo esto sea contenido y no código, necesitamos un modelo de datos bien pensado. Es el siguiente punto.

---

## 6. Dos bases con dueños distintos, el contenido en Directus y los leads con transacción y cola

**On-slide text**
- Contenido, páginas con bloques reutilizables, productos, artículos, formularios, ajustes y SEO
- Leads, solicitud, cola de salida e intentos, en base aparte con datos personales aislados
- Aceptado = guardado, el CRM caído no pierde leads

**Visual**
Dos paneles. Izquierdo, ERD simplificado de contenido (8 entidades, sites, pages, pages_blocks, financial_products, articles, forms, form_fields, seo_metadata), basado en `docs/50-data/erd.md`, secciones "Content database" y "page builder detail". Derecho, ERD de leads (3 tablas, lead_submission, lead_outbox, lead_delivery_attempt) con los estados pending_delivery, failed_retrying, delivered, dead_letter, basado en `docs/50-data/erd.md` ("Leads database") y `docs/20-domain/lead-lifecycle.md`. Total 11 nodos.

**Speaker notes**
Esta lámina responde la parte de esquemas y modelo de datos. Directus trabaja sobre PostgreSQL, así que nuestro diagrama es literalmente la base de datos. A la izquierda, el modelo de contenido, un sitio tiene páginas, y cada página se compone de bloques reutilizables, como héroe, texto, llamada a la acción o preguntas frecuentes. Además hay productos financieros con avisos legales versionados, artículos con autores y categorías, formularios definidos como contenido, ajustes por sitio y metadatos SEO reutilizables. Son 24 colecciones, dentro del límite de la capa gratuita para la demo; con licencia comercial ese límite se reevalúa.

Para migrar contenido de forma limpia, un script mapea la exportación de WordPress, hace una corrida de prueba y genera un informe de validación; una persona muestrea.

A la derecha, los leads, en otra base. La razón es doble, nadie más toca los datos personales y cada herramienta es dueña de lo suyo, Directus del contenido y Flyway, con migraciones solo hacia adelante, de los leads. La clave es que el formulario guarda la solicitud y una fila de cola en una sola transacción y responde "aceptado" solo después del commit. Un worker entrega al CRM con reintentos. Si el CRM cae, el lead espera, no se pierde. Es justo lo que vamos a ver en la demo.

**Timing** 2.5 min

**Transition** Todo esto llega a producción mediante un paquete que el proveedor aplica. Veamos cómo lo validamos antes de entregarlo.

---

## 7. Entregamos un paquete ensayado y reversible

**On-slide text**
- Desplegar no es liberar

**Visual**
Solo el diagrama del pipeline de CI/CD, seis nodos (puertas del pull request, construir una vez, ensayo en staging, paquete de entrega, aprobación humana, el proveedor aplica). Debajo, la tabla de clases de release con la etiqueta "Desplegar no es liberar" y la fila de alta incertidumbre resaltada (flag activa, 5/25/100 %, se apaga sin deploy). El orden de aplicación fijo va solo en las notas. Fuente `docs/70-operations/ci-cd-pipeline.md` y `docs/70-operations/release-process.md`, sección "Release classes".

**Speaker notes**
Esta es la respuesta al pilar de despliegue. Dado que el proveedor controla producción, nuestro trabajo es entregarle algo tan verificado que aplicarlo sea rutinario y no una apuesta.

Mientras muestro el diagrama y la fila de flags digo tres cosas. Validamos calidad, esquema, seguridad y rendimiento antes de la entrega. El proveedor aplica y nosotros nunca tenemos credenciales de producción. Y desplegar no es liberar, las feature flags se apagan sin deploy.

GitHub Actions valida todo de nuestro lado. En cada pull request, de forma bloqueante, tipos, pruebas unitarias y de integración con una base temporal, integridad del esquema con Directus y Flyway, pruebas de extremo a extremo de los recorridos críticos, accesibilidad, presupuestos de Lighthouse, el mapa de redirecciones y escaneos de secretos, dependencias y código. Al llegar a main se construye la imagen una sola vez, se escanea, se genera la lista de componentes y se firma. Luego se ensaya en staging exactamente esa imagen, incluyendo un ensayo de reversión.

El resultado es un paquete versionado e inmutable, manifiestos con digests, migraciones, instantánea del esquema, pruebas de humo que el proveedor corre sin acceso a nuestro repositorio, pasos de reversión y un directorio de evidencia. Evidencia en lugar de confianza. Así reducimos bloqueos, el proveedor sabe qué cambia y cómo deshacerlo. El orden de aplicación es fijo, migraciones aditivas, nuevo despliegue verde, pruebas de humo, un solo cambio de tráfico, aprobado una vez, observación; el verde ya se verificó antes del tráfico y la reversa tarda segundos. Si algo falla, se vuelve al digest anterior. Las bases de datos solo avanzan; la reversión es la versión N-1 de la aplicación, compatible con el esquema ampliado.

Una imagen, construida una vez, identificada por digest, lo que probamos es lo que corre.

La estrategia depende de la clase de release, declarada en el paquete y aprobada en la solicitud de cambio. Estándar, la predeterminada, blue/green con un solo cambio, verificado en un hostname de previsualización antes de cualquier tráfico de usuarios, reversa en segundos. Parche de bajo riesgo, como texto, estilos o un parche menor de dependencia, actualización gradual del color activo, más barata y rápida, con reversa en minutos; la integración continua rechaza la clase si el diff toca migraciones, flags, la instantánea del CMS o los contratos. Hotfix durante un P0 o P1, el mismo blue/green, exprés, con pruebas de humo solo en la previsualización y una ventana corta. Función de alta incertidumbre, como el simulador de cotización o una billetera, se despliega apagada y se expone a usuarios internos, 5 %, 25 % y 100 %; la reversa es apagar la flag, sin deploy ni paso del proveedor.

Eso es un canario a nivel de función, cada escalón de porcentaje es nuestro y queda auditado por función. Un canario de infraestructura, con reparto ponderado de tráfico, no se adopta en el primer trimestre, cada escalón sería un cambio y una aprobación del proveedor, y exige tráfico sostenido por ruta y análisis automático. Los cambios de esquema van como expandir y contraer en varias releases; los del borde siguen la gobernanza del borde.

Desplegar no es liberar. Lo nuevo o riesgoso sale detrás de una feature flag que apagamos en producción sin deploy ni ticket al proveedor, con un rol acotado acordado en el RACI y cada cambio auditado. Cada flag declara qué pasa al apagarse, un simulador de cotización o una billetera nueva necesitan manejo especial, y se diseñan para eso antes de salir. Blue/green revierte un despliegue; la flag apaga una sola función después.

**Timing** 3 min

**Transition** Mejor que describirlo, se los muestro funcionando.

---

## 8. En vivo, un lead sobrevive a la caída del CRM

**On-slide text**
- 1. Lead aceptado y entregado
- 2. CRM caído o flag apagada, el visitante recibe "aceptado", el lead espera
- 3. CRM de vuelta, entrega sin duplicados
- 4. El paquete de entrega, por dentro

**Visual**
Pantalla compartida, no diapositiva estática, terminal y página del CRM simulado lado a lado. La diapositiva muestra los siete pasos y el diagrama interno, sin banner de plan B (ver `presentation/agenda-and-run-of-show.md` para las marcas de tiempo y el plan de contingencia).

**Speaker notes**
Voy a cambiar a mi pantalla. Tengo a la izquierda una terminal y a la derecha la página de un CRM simulado que se refresca cada dos segundos.

Paso uno, envío un lead por el formulario. Recibo "aceptado" y en segundos aparece en el CRM. Paso dos, apago el CRM, que ahora responde error. Envío otro lead. El visitante recibe igualmente "aceptado", porque el lead ya está guardado de forma duradera. En la consulta a la base se ve el estado fallo con reintento y la siguiente hora de reintento. Variante, en vez de apagar el CRM, apago la entrega al CRM con una flag; el lead se acepta y espera, y al encenderla se entrega. Paso tres, enciendo el CRM. El worker reintenta, el lead pasa a entregado y en el CRM aparece una sola vez, con versión uno, sin duplicados, porque el identificador del lead viaja como clave idempotente. Paso cuatro, genero el paquete de entrega y les muestro su contenido, que incluye el archivo de versión con digests, las migraciones, los pasos de reversión y la evidencia de pruebas, seguridad y rendimiento. Es lo que recibiría el proveedor.

Dos aclaraciones honestas, el CRM es un simulador, el real lo definimos con ustedes; y este mecanismo protege los leads que llegan a nuestro origen. Lo que bloquee el firewall antes no llega, y por eso la siguiente sección trata de eso.

Plan B, solo para mí. Si la demo en vivo falla, muestro la salida grabada de docs/60-specs/demo-runbook.md y narro los mismos pasos.

**Timing** 4 min

**Transition** Esa última aclaración nos lleva directo al escenario más duro del caso, el firewall del proveedor tumba el portal.

---

## 9. Los primeros 60 minutos de un P0

**On-slide text**
- Agentes durante el incidente
- Analista de incidente, lee telemetría en solo lectura y propone hipótesis con evidencia
- Redactor de partes, borrador cada 15 minutos, una persona lo envía
- Asistente de post-mortem, ordena la línea de tiempo
- La IA propone, una persona decide y ejecuta

**Visual**
Línea de tiempo horizontal 0-60 con cinco tramos (0-5 declarar y roles; 5-15 acotar y primer parte; 15-30 retroceso y respaldo de leads; 30-45 verificar por el borde real; 45-60 estabilizar y parte de recuperación). Debajo, una fila compacta "Agentes durante el incidente" con tres agentes y la nota "La IA propone, una persona decide y ejecuta". Los cuatro roles y las tres ideas clave van solo en las notas. Fuente `docs/70-operations/runbooks/p0-incident-runbook.md`, sección "Minute by minute".

**Speaker notes**
Minuto 0 a 5, declaro el P0 sin esperar certeza, porque declarar y bajar de nivel es barato y declarar tarde no. Nombro roles, comandante, líder técnico, enlace con el proveedor, una sola voz de comunicaciones y un escriba. Abro un único puente y pido congelar cambios en el borde. Minuto 5 a 15, con nuestros monitores externos, que no dependen del proveedor, acoto qué rutas y regiones fallan, pido el registro de cambios y cruzo horarios. Sale el primer parte, con hechos y sin hora estimada inventada. Minuto 15 a 30, pido el retroceso, es decir redesplegar la última versión buena de la configuración del borde o pasar la regla del WAF a modo detección. Como la propagación puede tardar hasta unos veinte minutos, no canto victoria temprano. Activo la ruta alterna de contacto. Minuto 30 a 60, verifico por el borde real, pruebo un lead de extremo a extremo y envío el parte de recuperación.

Con el proveedor destrabo la coordinación con un acuerdo previo, runbook conjunto, calendario de cambios y pruebas de contrato tras cualquier cambio. Una verdad incómoda, los leads bloqueados por el WAF nunca llegaron a nosotros, y lo decimos y lo cuantificamos con sus registros. Un interruptor de apagado (kill switch) es otra opción de mitigación. Después, post-mortem sin culpas con línea de tiempo, impacto, causa y acciones con dueño.

Tres ideas clave para decir mientras muestro la línea de tiempo. Un puente, una voz, parte cada 15 minutos aunque no haya novedades. Pedir el retroceso del borde antes del minuto 15, con propagación de hasta unos 20 minutos. Post-mortem sin culpas en 48 a 72 horas, con acciones y dueños. Los cuatro roles son comandante, líder técnico, enlace con el proveedor y comunicaciones con una sola voz.

Durante el incidente me apoyo en tres agentes de IA. El analista de incidente lee telemetría en solo lectura y propone hipótesis con evidencia. El redactor de partes prepara un borrador cada 15 minutos y una persona lo envía. El asistente de post-mortem ordena la línea de tiempo. Los agentes usan acceso de solo lectura por MCP y nunca reciben credenciales de producción. La IA propone, una persona decide y ejecuta.

**Timing** 3.5 min

**Transition** Un incidente así se gestiona con un equipo pequeño. Veamos cómo lo organizo.

---

## 10. Cada persona es dueña de un resultado

**On-slide text**
- Líder, arquitectura, CI/CD, paquete, proveedor, pipeline de leads
- Mid, renderizado y migración, mapa 301, integración, E2E y regresión
- Junior, bloques, accesibilidad, SEO, fixtures; todos prueban su propio código

**Visual**
Tres columnas (Líder, Mid, Junior) con "dueño de", una fila "Pruebas" por persona y "decide solo". Una franja con "todos escriben pruebas unitarias de su propio código (Definition of Done)" y otra inferior con 4 ítems "se hace en pareja" (mapa 301 de cada migración, migraciones de esquema, formulario y adaptador al CRM, pruebas de contrato del borde). Fuente `docs/30-team-and-ai/team-ownership.md`.

**Speaker notes**
Esta lámina responde cómo distribuiría el trabajo con un desarrollador Mid y un Junior. El principio es delegar resultados, no tickets, cada persona es dueña de un flujo de trabajo, con límites claros sobre qué decide sola y qué decide con otros.

Yo, como líder, llevo la arquitectura y los registros de decisiones, el CI/CD y el paquete de entrega, la interfaz con el proveedor, y la ruta crítica de leads, porque ahí un error pierde dinero. El Mid es dueño de punta a punta del renderizado y la migración de contenido, la capa de datos de Directus a Next.js, los scripts de WordPress y el mapa de redirecciones, y es mi suplente en incidentes. El Junior construye la biblioteca de bloques, los metadatos y datos estructurados, las comprobaciones de accesibilidad y los informes de validación entre origen y destino; es un trabajo de alto valor y acotado.

Las pruebas también tienen dueño. Cada ingeniero escribe las pruebas unitarias de su propio código, es parte de la Definition of Done. El Mid es dueño de las pruebas de integración (capa de datos de Directus, la ruta de leads contra una base real, el worker contra un CRM simulado), de los recorridos críticos de extremo a extremo con Playwright y de la regresión por migración, paridad de URL y comparación de HTML y metadatos entre el sitio viejo y el nuevo. El Junior es dueño de las pruebas unitarias de la biblioteca de bloques, de accesibilidad (axe en CI más una pasada manual con teclado), de las comprobaciones de regresión SEO y de los datos de prueba, y empareja con el Mid en E2E. Yo llevo la estrategia de pruebas y las puertas de CI, las pruebas de contrato (adaptador al CRM y suite del borde con el proveedor) y la verificación de cada release.

Sincronía semanal con el proveedor (diaria en semanas de salida a producción). El motivo, los cambios del proveedor necesitan plazo por las aprobaciones formales, y un espacio fijo mantiene un calendario conjunto de cambios, que evita cambios descoordinados en el borde como el del escenario P0.

Para no convertirme en cuello de botella con el Junior, el emparejamiento es intencional y limitado, lo hago en la primera migración de cada área y en ocho cosas riesgosas, y el Mid es segundo revisor de sus pull requests. Los documentos y los ADR sacan el conocimiento de una sola cabeza. El riesgo real es la sobrecarga; por eso el alcance es estricto.

**Timing** 2 min

**Transition** Ese equipo rinde más con agentes de IA, siempre que los controlemos bien.

---

## 11. La IA trabaja en un sistema, con un hub que orquesta, especialistas acotados y puertas que deciden

**On-slide text**
- Los especialistas nunca se hablan, todo pasa por el hub
- CI decide y una persona aprueba; la IA nunca toca producción

**Visual**
Diagrama hub-and-spoke nativo, el hub (orquestador operado por la persona ingeniera) al centro; especialistas, planificador, constructor, revisor, verificador, guardián de documentos; a demanda, migración, SEO, incidente. Debajo, el ciclo 360 en siete chips con su comando (Planear /plan, Especificar /spec, Construir /build, Revisar /review, Verificar /verify, Documentar /docs-sync, Entregar /release-package) y las cinco capas del arnés, contexto, procedimiento, protecciones (hooks), verificación (puertas), aprobación humana. Fuente `docs/30-team-and-ai/agent-topology-and-harness.md`.

**Speaker notes**
El caso da libertad total para proponer agentes de IA, y propongo usarlos como un sistema, no como un chat. Hay un hub, una sesión orquestadora que opera una persona ingeniera. Reparte el trabajo a especialistas acotados, planificador, constructor, revisor, verificador y guardián de documentos, y a demanda migración de contenido, SEO e incidentes. Los especialistas nunca hablan entre sí, todo pasa por el hub, así hay una sola fuente de verdad y cada decisión queda auditada en un solo registro.

El ciclo tiene siete pasos, cada uno con un comando, planear, especificar, construir, revisar, verificar, documentar y entregar. Los comandos y las habilidades codifican cómo trabaja el equipo, así que un cambio de esquema o una migración se hacen igual con cualquier persona. Los hooks bloquean antes del daño, secretos, producción, force push y edición de migraciones ya aplicadas. Las puertas deterministas, las mismas de CI, deciden si pasa; una persona aprueba. La IA nunca toca producción.

Este repositorio se construyó así. Para el Mid y el Junior significa el mismo contexto, el mismo procedimiento y las mismas puertas que el Líder, entregan con calidad sin depender de cómo redacten un prompt.

**Timing** 2 min

**Transition** Cierro con el calendario del trimestre y con cómo mediremos el éxito.

---

## 12. En 12 semanas, la primera migración en producción

**On-slide text**
- Semanas 1-2 descubrimiento; 3-4 base; 5-7 primera migración; 8-9 salida controlada; 10-12 ampliar
- Cinco medidas, velocidad de las páginas migradas, tráfico orgánico, leads perdidos, tiempo para lanzar un formulario, releases con reversa probada

**Visual**
Barra de cinco fases (12 semanas) con una línea legible por fase, extraída de `docs/10-product/quarter-roadmap.md` (diagrama gantt y sección "Phases"). Debajo, cinco medidas con etiqueta simple y una línea oscura de meta, sin cifras inventadas.

**Speaker notes**
El trimestre tiene cinco fases. Semanas uno y dos, descubrimiento, decisiones, accesos y líneas base de rendimiento, tráfico y leads. Tres y cuatro, base, con el pipeline, un paquete de prueba ensayado en staging y el modelo de contenido. Cinco a siete, la primera migración, con formularios como contenido, la cola de leads, el mapa 301 y las pruebas de contrato del borde. Ocho y nueve, salida controlada, con congelamiento de cambios tras el despliegue y el runbook de P0 ensayado. Diez a doce, segunda migración y limpieza de etiquetas con firma de sus dueños. Es un plan ambicioso para tres personas, por eso empezamos por la ruta de leads y dejamos los micrositios para el final.

Así medimos el éxito del trimestre, siempre contra una línea base que fijamos en las dos primeras semanas, sin prometer cifras que hoy no tenemos. Uno, los Core Web Vitals en el percentil 75 de las rutas migradas, frente a esa línea base. Dos, el tráfico orgánico de esas rutas, estable o mejor. Tres, cero leads aceptados perdidos. Cuatro, el tiempo para crear un formulario nuevo como contenido, de semanas a días. Cinco, todos los releases con reversa ensayada antes de salir. Gracias; quedo atento a sus preguntas.

**Timing** 1.5 min

**Transition** Abrimos las preguntas.

---

## Resumen de tiempos

| # | Diapositiva | Min |
|---|---|---|
| 1 | Título y agenda | 1 |
| 2 | Negocio y éxito | 2 |
| 3 | Arquitectura objetivo | 2.5 |
| 4 | Migración y convivencia | 2.5 |
| 5 | Protección de SEO | 2.5 |
| 6 | Datos y leads | 2.5 |
| 7 | CI/CD y paquete de entrega | 3 |
| 8 | Demostración en vivo | 4 |
| 9 | P0, primeros 60 minutos | 3.5 |
| 10 | Equipo | 2 |
| 11 | Agentes de IA | 2 |
| 12 | Hoja de ruta y medidas de éxito | 1.5 |
| | Colchón | 1 |
| | **Total** | **30** |
