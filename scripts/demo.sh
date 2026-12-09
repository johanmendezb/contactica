#!/usr/bin/env bash
# Demo rehearsal: the whole lead story in one run (page, lead, CRM down, recovery, CRM delivery flag off/on, idempotency, delivery package).
# Prerequisite: `pnpm demo:up` (stack + application containers). Usage: `pnpm demo` or `bash scripts/demo.sh`.
# Headings are in Spanish because the script is shown live to a Spanish-speaking audience.
set -euo pipefail

cd "$(dirname "$0")/.."

# Local defaults come from .env (ports and the CRM key); nothing here is a secret.
if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env
  set +a
fi
WEB="http://localhost:${WEB_HOST_PORT:-3000}"
CRM="http://localhost:${CRM_HOST_PORT:-4010}"
KEY="${CRM_API_KEY:-local-crm-api-key}"
START=$(date +%s)

bold() { printf '\n\033[1m== %s ==\033[0m\n' "$*"; }
# Read-only query on the leads database through the running container (demo convenience).
sql() { docker compose exec -T postgres psql -U postgres -d leads -P pager=off -c "$1"; }
sql_value() { docker compose exec -T postgres psql -U postgres -d leads -tA -c "$1" | tr -d '[:space:]'; }
crm_mode() {
  curl -fsS -X POST "$CRM/__admin/mode" -H "authorization: Bearer $KEY" -H 'content-type: application/json' -d "{\"mode\":\"$1\"}"
  echo
}
# Number of CRM records whose payload mentions the given submission id.
crm_count() {
  curl -fsS "$CRM/leads" -H "authorization: Bearer $KEY" |
    node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const j=JSON.parse(s);console.log(j.leads.filter(l=>JSON.stringify(l).includes(process.argv[1])).length)})' "$1"
}
# Submit a lead with an Idempotency-Key; prints "<http status> <body>".
submit_lead() {
  local idem="$1" name="$2"
  curl -sS -w ' (HTTP %{http_code})' -X POST "$WEB/api/leads" \
    -H 'content-type: application/json' -H "Idempotency-Key: $idem" \
    -d "{\"siteId\":\"main\",\"formKey\":\"contact\",\"formVersion\":1,\"fields\":{\"full_name\":\"$name\",\"email\":\"demo@example.invalid\",\"phone\":\"\",\"product_interest\":\"seguro-auto\"},\"consent\":{\"textVersion\":1,\"accepted\":true},\"honeypot\":\"\"}"
}
id_of() { sed -E 's/.*"submissionId":"([^"]+)".*/\1/' <<<"$1"; }
# Wait (max 60 s) until the submission reaches the given status.
wait_status() {
  local id="$1" want="$2" i
  for i in $(seq 1 60); do
    [ "$(sql_value "SELECT status FROM lead_submission WHERE id = '$id'")" = "$want" ] && return 0
    sleep 1
  done
  echo "timeout waiting for $want" >&2
  return 1
}
show_outbox() {
  sql "SELECT left(s.id::text, 8) AS lead, s.status AS lead_state, o.status AS outbox, o.attempts, o.last_error FROM lead_submission s JOIN lead_outbox o ON o.submission_id = s.id WHERE s.id = '$1'"
}

crm_mode none >/dev/null
node scripts/flags.mjs set lead-crm-delivery default >/dev/null

bold "1. La pagina se renderiza desde el CMS (Directus)"
curl -fsS "$WEB/" | grep -o '<title>[^<]*</title>'

bold "2. Un visitante envia el formulario: respuesta 202 inmediata"
KEY1=$(uuidgen)
R1=$(submit_lead "$KEY1" "Ana Demo")
echo "$R1"
ID1=$(id_of "$R1")

bold "3. El worker entrega el lead al CRM (outbox: delivered)"
wait_status "$ID1" delivered
show_outbox "$ID1"
echo "Leads en el CRM con este id: $(crm_count "$ID1")"

bold "4. El CRM se cae: el visitante igual recibe 202, el outbox reintenta"
crm_mode down
KEY2=$(uuidgen)
R2=$(submit_lead "$KEY2" "Beto Demo")
echo "$R2"
ID2=$(id_of "$R2")
wait_status "$ID2" failed_retrying
show_outbox "$ID2"
echo "Leads en el CRM con este id: $(crm_count "$ID2")"

bold "5. El CRM vuelve: el worker drena la cola, entregado y sin duplicados"
crm_mode none
wait_status "$ID2" delivered
show_outbox "$ID2"
sql "SELECT attempt_no, outcome, error_class, crm_response_code FROM lead_delivery_attempt WHERE submission_id = '$ID2' ORDER BY attempt_no"
echo "Leads en el CRM con este id: $(crm_count "$ID2")"

bold "5b. Apagar la entrega al CRM sin desplegar (feature flag lead-crm-delivery)"
node scripts/flags.mjs set lead-crm-delivery off
sleep 2 # el worker relee el flag en cada ciclo (cache de 1 s)
KEY4=$(uuidgen)
R4=$(submit_lead "$KEY4" "Carla Demo")
echo "$R4"
ID4=$(id_of "$R4")
sleep 3
echo "Con el flag apagado el lead sigue aceptado y espera en el outbox:"
show_outbox "$ID4"
echo "Leads en el CRM con este id: $(crm_count "$ID4")"
[ "$(sql_value "SELECT status FROM lead_submission WHERE id = '$ID4'")" = "pending_delivery" ] && echo "pending_delivery: OK (nada se pierde)"
node scripts/flags.mjs set lead-crm-delivery on
wait_status "$ID4" delivered
show_outbox "$ID4"
echo "Flag encendido: el backlog se drena solo. Leads en el CRM con este id: $(crm_count "$ID4")"

bold "6. Reenvio con la misma Idempotency-Key: mismo id, sigue habiendo un solo registro"
R3=$(submit_lead "$KEY2" "Beto Demo")
echo "$R3"
[ "$(id_of "$R3")" = "$ID2" ] && echo "Mismo submissionId: OK"
sleep 3
echo "Leads en el CRM con este id: $(crm_count "$ID2")"

bold "7. Paquete de entrega para el proveedor (digests de ejemplo)"
FAKE=$(printf 'a%.0s' $(seq 1 64))
node scripts/delivery-package.mjs --release 2026.12.11-1 \
  --web-digest "sha256:$FAKE" --cms-digest "sha256:$FAKE" --worker-digest "sha256:$FAKE" \
  --out dist/demo-delivery | tail -3
(cd dist/demo-delivery && find 2026.12.11-1 -maxdepth 2 | sort)

printf '\nDemo completa en %s s\n' "$(( $(date +%s) - START ))"
