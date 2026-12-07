"use client";

import { useRef, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Calendar,
  Database,
  Download,
  GraduationCap,
  Play,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import type {
  BackupPayload,
  ClassGroup,
  Demand,
  SummaryResponse,
} from "@/types";
import { StatCard } from "@/components/ui/StatCard";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { SeedPresetModal } from "@/components/modals/SeedPresetModal";

interface OverviewTabProps {
  summary: SummaryResponse;
  classGroups: ClassGroup[];
  demands: Demand[];
  backendOnline: boolean;
  isPending: boolean;
  solverRunning: boolean;
  onRetryConnection: () => void;
  onOpenSolver: () => void;
  onClearGrades: () => Promise<void>;
  onResetAll: () => Promise<void>;
  onApplySeed: (presetId: string, reset: boolean) => Promise<void>;
  onExportBackup: () => void;
  onImportBackup: (payload: BackupPayload) => Promise<void>;
  onOpenClassGrade: (classGroupId: number) => void;
  onShowError: (msg: string) => void;
}

export function OverviewTab({
  summary,
  classGroups,
  demands,
  backendOnline,
  isPending,
  solverRunning,
  onRetryConnection,
  onOpenSolver,
  onClearGrades,
  onResetAll,
  onApplySeed,
  onExportBackup,
  onImportBackup,
  onOpenClassGrade,
  onShowError,
}: OverviewTabProps) {
  const backupInputRef = useRef<HTMLInputElement>(null);
  const [seedModalOpen, setSeedModalOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [pendingBackup, setPendingBackup] = useState<BackupPayload | null>(null);

  const totalDemandedLessons = demands.reduce((acc, d) => acc + d.quantityPerWeek, 0);
  const allocatedCount = summary.scheduleEntries ?? 0;
  const allocationRate =
    totalDemandedLessons > 0
      ? Math.min(100, Math.round((allocatedCount / totalDemandedLessons) * 100))
      : 0;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as BackupPayload;
        if (!parsed || typeof parsed !== "object") {
          onShowError("Arquivo de backup JSON inválido.");
          return;
        }
        setPendingBackup(parsed);
      } catch {
        onShowError("Arquivo JSON inválido.");
      } finally {
        e.target.value = "";
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      {!backendOnline && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-red-800"
        >
          <div className="flex items-center gap-3">
            <AlertCircle size={20} className="shrink-0 text-red-600" />
            <div>
              <p className="text-sm font-semibold">Backend indisponível no momento</p>
              <p className="text-xs text-red-700">
                Não foi possível conectar à API Spring Boot. Verifique se o servidor está em execução.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRetryConnection}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold"
          >
            <RefreshCw size={14} /> Tentar Reconectar
          </button>
        </div>
      )}

      <div>
        <h2 className="text-2xl font-bold text-slate-800">Painel de Controle</h2>
        <p className="text-slate-500 text-sm">
          Resumo em tempo real da escola e estado atual das alocações
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Professores"
          value={summary.professors}
          subtitle={`${summary.unavailabilities ?? 0} restrições • ${summary.preferences ?? 0} preferências`}
          icon={Users}
          color="bg-blue-600"
        />
        <StatCard
          title="Turmas"
          value={summary.classGroups}
          subtitle={`${summary.timeslots} slots cadastrados`}
          icon={GraduationCap}
          color="bg-emerald-600"
        />
        <StatCard
          title="Demandas Semanais"
          value={totalDemandedLessons}
          subtitle={`${demands.length} atribuições • ${summary.subjects} matérias`}
          icon={BookOpen}
          color="bg-purple-600"
        />
        <StatCard
          title="Horários Alocados"
          value={allocatedCount}
          subtitle={totalDemandedLessons > 0 ? `${allocationRate}% de cobertura` : "Nenhuma grade gerada"}
          icon={Calendar}
          color="bg-amber-600"
        />
      </div>

      {/* Hero Solver & Ferramentas */}
      <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-2xl p-6 sm:p-8 text-white shadow-xl flex flex-col xl:flex-row items-start xl:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <span className="text-xs font-semibold px-2.5 py-1 bg-indigo-500/20 text-indigo-300 rounded-full border border-indigo-500/30">
            Motor de Otimização Inteligente
          </span>
          <h3 className="text-2xl font-bold">Pronto para gerar a grade horária?</h3>
          <p className="text-slate-300 text-sm leading-relaxed">
            O algoritmo multi-tentativa com busca local minimiza janelas docentes, respeita travas manuais,
            aulas duplas geminadas, co-teaching, restrições de horário e preferências ponderadas.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenSolver}
            disabled={solverRunning || !backendOnline}
            className="px-5 py-3 bg-indigo-500 hover:bg-indigo-400 text-white font-semibold rounded-xl shadow-lg flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
          >
            <Play size={18} />
            {solverRunning ? "Solver Rodando..." : "Rodar Solver"}
          </button>

          <button
            type="button"
            onClick={() => setSeedModalOpen(true)}
            disabled={isPending || solverRunning || !backendOnline}
            className="px-4 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded-xl flex items-center gap-2 transition-all disabled:opacity-50"
          >
            <Database size={16} /> Carregar Base ETEC
          </button>

          {allocatedCount > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              disabled={isPending || solverRunning}
              className="px-4 py-3 bg-slate-700 hover:bg-red-600 text-slate-200 hover:text-white font-medium rounded-xl flex items-center gap-2 transition-all disabled:opacity-50"
            >
              <RotateCcw size={16} /> Limpar Grade
            </button>
          )}

          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            disabled={isPending || solverRunning || !backendOnline}
            className="px-4 py-3 bg-slate-800 hover:bg-red-700 border border-slate-600 text-slate-200 hover:text-white font-medium rounded-xl flex items-center gap-2 transition-all disabled:opacity-50"
          >
            <Trash2 size={16} /> Resetar Banco
          </button>
        </div>
      </div>

      {/* Portabilidade / Backup JSON */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div>
          <h4 className="font-semibold text-slate-800 text-sm">Backup e Restauração (JSON)</h4>
          <p className="text-xs text-slate-500 mt-0.5">
            Exporte toda a base (professores, turmas, matrizes, restrições, travas e grade) ou restaure de um arquivo JSON validado.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onExportBackup}
            disabled={isPending || !backendOnline}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-medium disabled:opacity-50"
          >
            <Download size={14} /> Exportar Backup
          </button>
          <input
            ref={backupInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            disabled={isPending || solverRunning || !backendOnline}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-medium disabled:opacity-50"
          >
            <Upload size={14} /> Restaurar Backup
          </button>
        </div>
      </div>

      {/* Resumo de Turmas */}
      {classGroups.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-slate-800 text-sm">
              Ocupação por Turma (clique para abrir a grade)
            </h4>
            <span className="text-xs text-slate-400">{classGroups.length} turmas</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {classGroups.map((cg) => {
              const classDemands = demands.filter((d) => d.subject?.classGroup?.id === cg.id);
              const classLessons = classDemands.reduce((acc, d) => acc + d.quantityPerWeek, 0);
              const maxSlots = cg.shiftType === "INTEGRAL" ? 40 : 30;
              const pct = Math.min(100, Math.round((classLessons / maxSlots) * 100));
              return (
                <button
                  key={cg.id}
                  type="button"
                  onClick={() => onOpenClassGrade(cg.id)}
                  className="text-left p-3.5 rounded-xl border border-slate-100 bg-slate-50/70 hover:bg-indigo-50/60 hover:border-indigo-200 transition-colors"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-semibold text-slate-800 text-sm">{cg.name}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        cg.shiftType === "INTEGRAL"
                          ? "bg-purple-100 text-purple-700"
                          : "bg-emerald-100 text-emerald-700"
                      }`}
                    >
                      {cg.shiftType}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                    <span>{classDemands.length} disciplinas</span>
                    <span>
                      {classLessons}/{maxSlots} aulas ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        pct > 100 ? "bg-red-500" : pct >= 90 ? "bg-emerald-500" : "bg-indigo-500"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Modals de Confirmação e Seed */}
      <SeedPresetModal
        isOpen={seedModalOpen}
        onClose={() => setSeedModalOpen(false)}
        isPending={isPending}
        onApply={async (presetId, reset) => {
          await onApplySeed(presetId, reset);
          setSeedModalOpen(false);
        }}
      />

      <ConfirmDialog
        isOpen={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        title="Limpar Grade Horária"
        description="Tem certeza que deseja apagar todas as aulas alocadas na grade? Os cadastros de professores, turmas, matérias, demandas e restrições serão mantidos."
        confirmLabel="Sim, Limpar Grade"
        variant="warning"
        loading={isPending}
        onConfirm={() => {
          void onClearGrades().finally(() => setConfirmClearOpen(false));
        }}
      />

      <ConfirmDialog
        isOpen={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        title="Resetar Todo o Banco de Dados"
        description="Esta ação apaga permanentemente TODOS os registros do sistema (professores, turmas, matérias, demandas, horários, restrições, preferências e grades)."
        details={["Exporte um backup JSON antes se desejar preservar os dados atuais."]}
        confirmLabel="Apagar Tudo"
        variant="danger"
        loading={isPending}
        onConfirm={() => {
          void onResetAll().finally(() => setConfirmResetOpen(false));
        }}
      />

      <ConfirmDialog
        isOpen={pendingBackup !== null}
        onClose={() => setPendingBackup(null)}
        title="Restaurar Backup JSON"
        description="A restauração substituirá toda a base de dados atual pelo conteúdo deste arquivo:"
        details={
          pendingBackup
            ? [
                `Professores: ${pendingBackup.professors?.length ?? 0}`,
                `Turmas: ${pendingBackup.classGroups?.length ?? 0}`,
                `Matérias: ${pendingBackup.subjects?.length ?? 0}`,
                `Demandas: ${pendingBackup.demands?.length ?? 0}`,
                `Aulas na Grade: ${pendingBackup.scheduleEntries?.length ?? 0}`,
              ]
            : undefined
        }
        confirmLabel="Confirmar Restauração"
        variant="warning"
        loading={isPending}
        onConfirm={() => {
          if (!pendingBackup) return;
          const payload = pendingBackup;
          void onImportBackup(payload).finally(() => setPendingBackup(null));
        }}
      />
    </div>
  );
}
