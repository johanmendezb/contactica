// Writes diagrams/<name>.<lang>.mmd and renders assets/<name>.<lang>.{svg,png} with mermaid-cli (2x).
import { writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const CLASSES = `
classDef std fill:#E6F0F4,stroke:#0B5A73,stroke-width:2px,color:#12303D;
classDef main fill:#0B5A73,stroke:#0B5A73,color:#FFFFFF;
classDef legacy fill:#F1F3F5,stroke:#8795A1,stroke-width:2px,color:#33414B;
classDef warn fill:#FDEBDD,stroke:#C2410C,stroke-width:2px,color:#7A2A06;
classDef human fill:#FFF4D6,stroke:#B7791F,stroke-width:3px,color:#5C3D06;
`;


const L = {
  es: { v: "Visitante", prov: "Opera el proveedor", eng: "Entrega ingeniería", wp: "WordPress<br/>heredado", blob: "Respaldo<br/>estático", pkg: "Paquete de entrega<br/>versionado", apply: "lo aplica el proveedor", retry: "reintentos", fb: "respaldo", pgc: "PostgreSQL content<br/>(Directus)", pgl: "PostgreSQL leads<br/>(Flyway)", has: "tiene", comp: "compone", uses: "usa", pub: "publica", emb: "incluye", def: "define", same: "misma<br/>transacción", rec: "registra" },
  en: { v: "Visitor", prov: "Provider operates", eng: "Engineering delivers", wp: "WordPress<br/>legacy", blob: "Static<br/>fallback", pkg: "Versioned delivery<br/>package", apply: "provider applies it", retry: "retries", fb: "fallback", pgc: "PostgreSQL content<br/>(Directus)", pgl: "PostgreSQL leads<br/>(Flyway)", has: "has", comp: "composes", uses: "uses", pub: "publishes", emb: "embeds", def: "defines", same: "same<br/>transaction", rec: "records" },
};
const arch = (l) => `flowchart LR
V([${l.v}]):::std --> FD[Front Door + WAF]:::main
PKG[["${l.eng}<br/>${l.pkg}"]]:::human
subgraph PROV["${l.prov}"]
FD --> WEB[Next.js web]:::main
FD -.->|${l.fb}| BLOB[${l.blob}]:::legacy
FD --> WP[${l.wp}]:::legacy
WEB --> CMS[Directus CMS]:::std
WEB --> PGL[("${l.pgl}")]:::std
CMS --> PGC[("${l.pgc}")]:::std
WRK[Lead worker]:::std --> PGL
CMS --> RD[(Redis)]:::std
end
WRK -->|${l.retry}| CRM[CRM]:::legacy
PKG ==>|${l.apply}| PROV
${CLASSES}`;
const erdC = (l) => `flowchart LR
S[sites]:::main --> P[pages]:::std
P --> PB[pages_blocks]:::std
PB --> F[forms]:::std
F --> FF[form_fields]:::std
S --> FP[financial_products]:::std
S --> A[articles]:::std
P --> SEO[seo_metadata]:::std
FP --> SEO
A --> SEO
${CLASSES}`;
const erdL = (l) => `flowchart TB
LS[lead_submission]:::main ==>|${l.same}| LO[lead_outbox]:::main
LO -->|${l.rec}| LA[lead_delivery_attempt]:::std
${CLASSES}`;

const T = {
  es: {
    architecture: arch(L.es), erdContent: erdC(L.es), erdLeads: erdL(L.es),
    routing: `flowchart LR
V([Visitante]):::std --> FD[Front Door + WAF<br/>tabla de rutas]:::main
FD -->|"/seguros/auto/*<br/>/blog/*"| NX[Next.js en AKS<br/>rutas migradas]:::main
FD -->|"/*  todo lo demás"| WP[WordPress<br/>heredado]:::legacy
NX -.->|si falla| ST[Respaldo estático]:::legacy
NX -.->|"retroceso: la ruta vuelve a WordPress (minutos)"| WP
${CLASSES}`,
    pipeline: `flowchart LR
F([Formulario]):::std --> TX["Una transacción<br/>solicitud + cola"]:::main
TX -->|"202 aceptado<br/>tras el commit"| OK([Visitante]):::std
TX --> OB[(lead_outbox)]:::std
OB --> W[Worker]:::main
W -->|"idempotency key = id"| CRM[CRM]:::legacy
W -->|"CRM caído:<br/>espera y reintenta"| RT[failed_retrying]:::warn
RT --> W
RT -->|"agotados"| DL[dead_letter<br/>alerta y revisión]:::warn
${CLASSES}`,
    cicd: `flowchart LR
A["1 Pull request<br/>puertas bloqueantes:<br/>pruebas, esquema, a11y,<br/>Lighthouse, 301, secretos"]:::std --> B["2 Construir una vez<br/>escanear y firmar<br/>(digest)"]:::std
B --> C["3 Ensayo en staging<br/>con reversión"]:::std
C --> D[["4 Paquete de entrega<br/>manifiestos, migraciones,<br/>evidencia, runbooks"]]:::main
D --> E{"5 Aprobación<br/>humana"}:::human
E --> F["6 El proveedor aplica<br/>pruebas de humo<br/>y chequeos externos"]:::legacy
${CLASSES}`,
    agentsDev: `flowchart LR
T([Tarea]):::std --> O[Orquestador]:::main
O --> B[Constructor]:::std
B --> R[Revisor]:::std
${CLASSES}`,
    agentsGate: `flowchart LR
CI[Puertas de CI]:::main --> PR[Pull request]:::std
PR --> H1{{"Aprobación humana<br/>merge"}}:::human
H1 --> PK[Paquete de entrega]:::std
PK --> H2{{"Aprobación humana<br/>release"}}:::human
H2 --> PV[El proveedor aplica]:::legacy
${CLASSES}`,
  },
  en: {
    architecture: arch(L.en), erdContent: erdC(L.en), erdLeads: erdL(L.en),
    routing: `flowchart LR
V([Visitor]):::std --> FD[Front Door + WAF<br/>route table]:::main
FD -->|"/seguros/auto/*<br/>/blog/*"| NX[Next.js on AKS<br/>migrated routes]:::main
FD -->|"/*  everything else"| WP[WordPress<br/>legacy]:::legacy
NX -.->|on failure| ST[Static fallback]:::legacy
NX -.->|"rollback: route back to WordPress (minutes)"| WP
${CLASSES}`,
    pipeline: `flowchart LR
F([Form]):::std --> TX["One transaction<br/>submission + outbox"]:::main
TX -->|"202 accepted<br/>after commit"| OK([Visitor]):::std
TX --> OB[(lead_outbox)]:::std
OB --> W[Worker]:::main
W -->|"idempotency key = id"| CRM[CRM]:::legacy
W -->|"CRM down:<br/>wait and retry"| RT[failed_retrying]:::warn
RT --> W
RT -->|"exhausted"| DL[dead_letter<br/>alert and review]:::warn
${CLASSES}`,
    cicd: `flowchart LR
A["1 Pull request<br/>blocking gates:<br/>tests, schema, a11y,<br/>Lighthouse, 301, secrets"]:::std --> B["2 Build once<br/>scan and sign<br/>(digest)"]:::std
B --> C["3 Staging rehearsal<br/>with rollback"]:::std
C --> D[["4 Delivery package<br/>manifests, migrations,<br/>evidence, runbooks"]]:::main
D --> E{"5 Human<br/>approval"}:::human
E --> F["6 Provider applies<br/>smoke tests and<br/>external checks"]:::legacy
${CLASSES}`,
    agentsDev: `flowchart LR
T([Task]):::std --> O[Orchestrator]:::main
O --> B[Builder]:::std
B --> R[Reviewer]:::std
${CLASSES}`,
    agentsGate: `flowchart LR
CI[CI gates]:::main --> PR[Pull request]:::std
PR --> H1{{"Human approval<br/>merge"}}:::human
H1 --> PK[Delivery package]:::std
PK --> H2{{"Human approval<br/>release"}}:::human
H2 --> PV[Provider applies]:::legacy
${CLASSES}`,
  },
};

export function renderDiagrams() {
  mkdirSync(join(root, "diagrams"), { recursive: true });
  mkdirSync(join(root, "assets"), { recursive: true });
  for (const lang of Object.keys(T)) {
    for (const [name, src] of Object.entries(T[lang])) {
      const mmd = join(root, "diagrams", `${name}.${lang}.mmd`);
      writeFileSync(mmd, src);
      for (const ext of ["svg", "png"]) {
        execFileSync("npx", ["-y", "@mermaid-js/mermaid-cli@11", "-q", "-i", mmd, "-o", join(root, "assets", `${name}.${lang}.${ext}`), "-s", "2", "-b", "transparent", "-c", join(root, "build", "mermaid-config.json")], { stdio: "inherit" });
      }
    }
  }
}
if (import.meta.url === `file://${process.argv[1]}`) renderDiagrams();
