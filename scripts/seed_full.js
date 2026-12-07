/**
 * CLI wrapper opcional que dispara o preset oficial completo no backend Java:
 * POST /api/seed/etec-oficial (12 turmas / 33 professores).
 * Passe `--reset` para limpar dados anteriores antes de aplicar.
 */
const API_BASE = process.env.API_BASE || process.env.API_BASE_URL || "http://localhost:8080";
const reset = process.argv.includes("--reset");

async function main() {
  console.log(`📡 Conectando ao backend em: ${API_BASE}`);
  const res = await fetch(`${API_BASE}/api/seed/etec-oficial?reset=${reset}`, { method: "POST" });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${await res.text()}`);
  }
  const r = await res.json();
  console.log(`✅ ${r.presetName} aplicada (${r.demandsTotal} demandas / ${r.totalWeeklyLessons} aulas).`);
}

main().catch((err) => {
  console.error("❌ Erro ao executar seed completo:", err.message);
  process.exit(1);
});
