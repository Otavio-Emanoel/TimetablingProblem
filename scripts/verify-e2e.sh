#!/usr/bin/env bash
set -euo pipefail

API_URL="${1:-${API_BASE:-http://localhost:8080}}"
API_URL="${API_URL%/}"

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

log() {
    echo "[E2E] $1"
}

fail() {
    echo "[E2E][FAIL] $1" >&2
    exit 1
}

json_check() {
    local file="$1"
    local expr="$2"
    if command -v python3 >/dev/null 2>&1; then
        python3 -c "import json,sys; data=json.load(open(sys.argv[1])); assert ($expr), f'Assertion failed: $expr'" "$file"
    elif command -v node >/dev/null 2>&1; then
        node -e "const fs=require('fs'); const data=JSON.parse(fs.readFileSync(process.argv[1],'utf8')); if(!($expr)) process.exit(1);" "$file"
    else
        fail "python3 ou node é obrigatório para validar payloads JSON"
    fi
}

log "1. Verificando saúde em ${API_URL}/api/health..."
curl -fsS "${API_URL}/api/health" > "${TMP_DIR}/health.json"
json_check "${TMP_DIR}/health.json" "data.get('database') == 'UP' if hasattr(data, 'get') else data.database === 'UP'"

log "2. Verificando presets de seed..."
curl -fsS "${API_URL}/api/seed/presets" > "${TMP_DIR}/presets.json"
json_check "${TMP_DIR}/presets.json" "any(p.get('id') == 'etec-oficial' for p in data) if isinstance(data, list) else data.some(p => p.id === 'etec-oficial')"

log "3. Aplicando preset etec-oficial (?reset=true)..."
curl -fsS -X POST "${API_URL}/api/seed/etec-oficial?reset=true" > "${TMP_DIR}/seed.json"
json_check "${TMP_DIR}/seed.json" "(data.get('classGroupsTotal', 0) if hasattr(data, 'get') else data.classGroupsTotal) == 12"

log "4. Executando diagnóstico pré-solver..."
curl -fsS "${API_URL}/api/solver/diagnostico" > "${TMP_DIR}/diag.json"
json_check "${TMP_DIR}/diag.json" "bool(data.get('feasible')) if hasattr(data, 'get') else Boolean(data.feasible)"

log "5. Iniciando solver com opções configuráveis..."
curl -fsS -X POST "${API_URL}/api/solver/iniciar" \
    -H "Content-Type: application/json" \
    -d '{"maxAttempts":25,"seed":42,"preserveLocked":true,"optimizeWindows":true}' \
    > "${TMP_DIR}/start.json"

STATUS=""
for _ in $(seq 1 60); do
    curl -fsS "${API_URL}/api/solver/status" > "${TMP_DIR}/status.json"
    if command -v python3 >/dev/null 2>&1; then
        STATUS="$(python3 -c "import json; print(json.load(open('${TMP_DIR}/status.json')).get('status',''))")"
    else
        STATUS="$(node -e "console.log(JSON.parse(require('fs').readFileSync('${TMP_DIR}/status.json','utf8')).status || '')")"
    fi
    if [ "$STATUS" = "COMPLETED" ]; then
        break
    fi
    if [ "$STATUS" = "ERROR" ] || [ "$STATUS" = "CANCELLED" ]; then
        cat "${TMP_DIR}/status.json" >&2
        fail "Solver terminou com status inesperado: $STATUS"
    fi
    sleep 0.5
done

[ "$STATUS" = "COMPLETED" ] || fail "Timeout aguardando COMPLETED (último status: $STATUS)"

log "6. Verificando auditoria da grade gerada..."
curl -fsS "${API_URL}/api/grade/auditoria" > "${TMP_DIR}/audit.json"
json_check "${TMP_DIR}/audit.json" "len(data['professorConflicts']) == 0 and len(data['unavailabilityViolations']) == 0 and len(data['missingDemands']) == 0 if hasattr(data, 'get') else data.professorConflicts.length === 0 && data.unavailabilityViolations.length === 0 && data.missingDemands.length === 0"

log "7. Verificando analytics..."
curl -fsS "${API_URL}/api/analytics/overview" > "${TMP_DIR}/overview.json"
json_check "${TMP_DIR}/overview.json" "(data.get('totalAllocatedLessons', 0) if hasattr(data, 'get') else data.totalAllocatedLessons) > 0"

log "8. Verificando exportações PDF e CSV..."
curl -fsS "${API_URL}/api/export/pdf/todas" -o "${TMP_DIR}/todas.pdf"
curl -fsS "${API_URL}/api/export/pdf/professores" -o "${TMP_DIR}/profs.pdf"
curl -fsS "${API_URL}/api/export/csv/todas" -o "${TMP_DIR}/todas.csv"
head -c 5 "${TMP_DIR}/todas.pdf" | grep -q "^%PDF-" || fail "PDF de turmas inválido"
head -c 5 "${TMP_DIR}/profs.pdf" | grep -q "^%PDF-" || fail "PDF de professores inválido"
[ -s "${TMP_DIR}/todas.csv" ] || fail "CSV vazio"

log "9. Verificando roundtrip de backup JSON..."
curl -fsS "${API_URL}/api/backup" > "${TMP_DIR}/backup.json"
curl -fsS -X POST "${API_URL}/api/backup" \
    -H "Content-Type: application/json" \
    -d @"${TMP_DIR}/backup.json" > "${TMP_DIR}/restore.json"
json_check "${TMP_DIR}/restore.json" "(data.get('scheduleEntries', 0) if hasattr(data, 'get') else data.scheduleEntries) > 0"

log "Fluxo End-to-End verificado com sucesso em ${API_URL}!"
