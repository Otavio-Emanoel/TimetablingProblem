"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Loader,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";
import type { AnalyticsBundle } from "@/hooks/useGradeData";
import type { DiagnosticReport, GradeAuditResponse } from "@/types";

interface AuditAndAnalyticsTabProps {
  auditData: GradeAuditResponse | null;
  auditLoading: boolean;
  auditError: string | null;
  diagnosticsData: DiagnosticReport | null;
  diagnosticsLoading: boolean;
  diagnosticsError: string | null;
  analyticsData: AnalyticsBundle | null;
  analyticsLoading: boolean;
  analyticsError: string | null;
  onRefreshAudit: () => void;
  onRefreshDiagnostics: () => void;
  onRefreshAnalytics: () => void;
  onJumpToClassByName: (className: string) => void;
}

type SubTab = "audit" | "diagnostics" | "analytics";

export function AuditAndAnalyticsTab({
  auditData,
  auditLoading,
  auditError,
  diagnosticsData,
  diagnosticsLoading,
  diagnosticsError,
  analyticsData,
  analyticsLoading,
  analyticsError,
  onRefreshAudit,
  onRefreshDiagnostics,
  onRefreshAnalytics,
  onJumpToClassByName,
}: AuditAndAnalyticsTabProps) {
  const [subTab, setSubTab] = useState<SubTab>("audit");
  const [profSearch, setProfSearch] = useState("");
  const [profSort, setProfSort] = useState<"windowsDesc" | "lessonsDesc" | "name">("windowsDesc");

  const sortedAuditProfs = useMemo(() => {
    if (!auditData) return [];
    const q = profSearch.toLowerCase();
    const list = auditData.professorStats.filter((p) =>
      p.professorName.toLowerCase().includes(q)
    );
    return [...list].sort((a, b) => {
      if (profSort === "windowsDesc") {
        const diff = b.windowCount - a.windowCount;
        if (diff !== 0) return diff;
      } else if (profSort === "lessonsDesc") {
        const diff = b.totalLessons - a.totalLessons;
        if (diff !== 0) return diff;
      }
      return a.professorName.localeCompare(b.professorName, "pt-BR");
    });
  }, [auditData, profSearch, profSort]);

  const handleRefreshActive = () => {
    if (subTab === "audit") onRefreshAudit();
    else if (subTab === "diagnostics") onRefreshDiagnostics();
    else onRefreshAnalytics();
  };

  const isCurrentLoading =
    (subTab === "audit" && auditLoading) ||
    (subTab === "diagnostics" && diagnosticsLoading) ||
    (subTab === "analytics" && analyticsLoading);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Auditoria, Diagnóstico & Analytics</h2>
          <p className="text-sm text-slate-500">
            Qualidade da grade gerada, viabilidade pré-solver e indicadores de carga escolar
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setSubTab("audit")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
                subTab === "audit" ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <ShieldCheck size={14} /> Auditoria
            </button>
            <button
              type="button"
              onClick={() => setSubTab("diagnostics")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
                subTab === "diagnostics" ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Activity size={14} /> Diagnóstico Pré-Solver
            </button>
            <button
              type="button"
              onClick={() => setSubTab("analytics")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
                subTab === "analytics" ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <BarChart3 size={14} /> Analytics
            </button>
          </div>

          <button
            type="button"
            disabled={isCurrentLoading}
            onClick={handleRefreshActive}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-medium disabled:opacity-50"
          >
            <RefreshCw size={14} className={isCurrentLoading ? "animate-spin" : undefined} /> Atualizar
          </button>
        </div>
      </div>

      {/* ================= SUB-TAB: AUDITORIA ================= */}
      {subTab === "audit" && (
        <>
          {auditError ? (
            <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center space-y-3">
              <p className="text-sm font-medium text-red-700">{auditError}</p>
              <button
                type="button"
                onClick={onRefreshAudit}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold"
              >
                Tentar Novamente
              </button>
            </div>
          ) : auditLoading || !auditData ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-400 flex flex-col items-center gap-2">
              <Loader size={24} className="animate-spin text-indigo-600" />
              <span>Analisando qualidade da grade...</span>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Índice de Qualidade
                  </p>
                  <p
                    className={`text-3xl font-bold mt-1 ${
                      auditData.qualityScore >= 90
                        ? "text-emerald-600"
                        : auditData.qualityScore >= 70
                        ? "text-amber-600"
                        : "text-red-600"
                    }`}
                  >
                    {auditData.qualityScore}/100
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {auditData.totalScheduledLessons} de {auditData.totalDemandedLessons} aulas
                  </p>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Janelas Ociosas
                  </p>
                  <p className="text-3xl font-bold text-slate-800 mt-1">{auditData.totalWindows}</p>
                  <p className="text-xs text-slate-500 mt-1">Almoço e recreio desconsiderados</p>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Conflitos Rígidos
                  </p>
                  <p
                    className={`text-3xl font-bold mt-1 ${
                      auditData.professorConflicts.length === 0 ? "text-emerald-600" : "text-red-600"
                    }`}
                  >
                    {auditData.professorConflicts.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">Choques de professor/turma</p>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Violações de Restrição
                  </p>
                  <p
                    className={`text-3xl font-bold mt-1 ${
                      auditData.unavailabilityViolations.length === 0 ? "text-emerald-600" : "text-red-600"
                    }`}
                  >
                    {auditData.unavailabilityViolations.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">Aulas em bloqueio docente</p>
                </div>
              </div>

              {(auditData.professorConflicts.length > 0 ||
                auditData.unavailabilityViolations.length > 0) && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-5 space-y-2">
                  <h3 className="font-bold text-red-800 text-sm flex items-center gap-2">
                    <AlertCircle size={16} /> Violações Detectadas na Grade Atual
                  </h3>
                  <ul className="list-disc pl-5 text-xs text-red-700 space-y-1">
                    {auditData.professorConflicts.map((c, idx) => (
                      <li key={`conf-${idx}`}>{c}</li>
                    ))}
                    {auditData.unavailabilityViolations.map((v, idx) => (
                      <li key={`viol-${idx}`}>{v}</li>
                    ))}
                  </ul>
                </div>
              )}

              {auditData.missingDemands.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 space-y-3">
                  <h3 className="font-bold text-amber-800 text-sm">
                    Demandas Parcialmente Alocadas ({auditData.missingDemands.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                    {auditData.missingDemands.map((m, idx) => (
                      <button
                        key={`${m.classGroup}-${m.subject}-${idx}`}
                        type="button"
                        onClick={() => onJumpToClassByName(m.classGroup)}
                        className="text-left bg-white border border-amber-200 hover:border-amber-400 rounded-lg px-3 py-2 text-xs flex items-center justify-between transition-colors"
                      >
                        <div>
                          <span className="font-semibold text-slate-800">{m.subject}</span>
                          <span className="text-slate-500 ml-1">({m.classGroup})</span>
                        </div>
                        <span className="font-bold text-amber-700">
                          {m.scheduled}/{m.demanded} (-{m.missing})
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <h3 className="font-semibold text-slate-800 text-sm">
                      Estatísticas e Métricas por Professor
                    </h3>
                    <span className="text-xs text-slate-400">
                      {sortedAuditProfs.length} docentes
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search size={14} className="absolute left-2.5 top-2 text-slate-400" />
                      <input
                        type="text"
                        aria-label="Filtrar professor na auditoria"
                        placeholder="Filtrar professor..."
                        value={profSearch}
                        onChange={(e) => setProfSearch(e.target.value)}
                        className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <select
                      aria-label="Ordenar estatísticas de professores"
                      value={profSort}
                      onChange={(e) =>
                        setProfSort(e.target.value as "windowsDesc" | "lessonsDesc" | "name")
                      }
                      className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
                    >
                      <option value="windowsDesc">Mais janelas primeiro</option>
                      <option value="lessonsDesc">Mais aulas primeiro</option>
                      <option value="name">Nome (A–Z)</option>
                    </select>
                  </div>
                </div>
                <div className="table-wrapper max-h-[55vh]">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200">
                      <tr>
                        <th className="px-6 py-3 text-xs font-semibold text-slate-500 uppercase bg-slate-50">
                          Professor
                        </th>
                        <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase bg-slate-50">
                          Aulas
                        </th>
                        <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase bg-slate-50">
                          Turmas
                        </th>
                        <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase bg-slate-50">
                          Dias Ativos
                        </th>
                        <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase bg-slate-50">
                          Janelas
                        </th>
                        <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase bg-slate-50">
                          Preferências
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {sortedAuditProfs.map((ps) => (
                        <tr key={ps.professorId} className="hover:bg-slate-50">
                          <td className="px-6 py-3 font-medium text-slate-800">{ps.professorName}</td>
                          <td className="px-4 py-3 font-semibold text-slate-700">{ps.totalLessons}</td>
                          <td className="px-4 py-3 text-slate-600">{ps.classGroupsCount}</td>
                          <td className="px-4 py-3 text-slate-600">{ps.activeDays}d</td>
                          <td className="px-4 py-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                                ps.windowCount === 0
                                  ? "bg-emerald-50 text-emerald-700"
                                  : ps.windowCount <= 2
                                  ? "bg-amber-50 text-amber-700"
                                  : "bg-red-50 text-red-700"
                              }`}
                            >
                              {ps.windowCount}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            {ps.preferencesTotal > 0
                              ? `${ps.preferencesMatched}/${ps.preferencesTotal}`
                              : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ================= SUB-TAB: DIAGNÓSTICO PRÉ-SOLVER ================= */}
      {subTab === "diagnostics" && (
        <>
          {diagnosticsError ? (
            <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center space-y-3">
              <p className="text-sm font-medium text-red-700">{diagnosticsError}</p>
              <button
                type="button"
                onClick={onRefreshDiagnostics}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold"
              >
                Tentar Novamente
              </button>
            </div>
          ) : diagnosticsLoading || !diagnosticsData ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-400 flex flex-col items-center gap-2">
              <Loader size={24} className="animate-spin text-indigo-600" />
              <span>Executando diagnóstico de viabilidade...</span>
            </div>
          ) : (
            <div className="space-y-4">
              <div
                className={`rounded-xl border p-5 flex flex-wrap items-center justify-between gap-4 ${
                  diagnosticsData.feasible
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-red-50 border-red-200 text-red-900"
                }`}
              >
                <div className="flex items-center gap-3">
                  {diagnosticsData.feasible ? (
                    <CheckCircle2 size={24} className="text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle size={24} className="text-red-600 shrink-0" />
                  )}
                  <div>
                    <h3 className="font-bold text-base">
                      {diagnosticsData.feasible
                        ? "Base Viável para Execução do Solver"
                        : "Problemas Críticos Impedem Alocação Completa"}
                    </h3>
                    <p className="text-xs opacity-80">
                      {diagnosticsData.totalLessons} aulas demandadas • {diagnosticsData.totalSlots} slots cadastrados
                    </p>
                  </div>
                </div>
                <div className="flex gap-2 text-xs font-bold">
                  <span className="px-3 py-1 rounded-full bg-white/80 text-red-700 border border-red-200">
                    {diagnosticsData.criticalErrorsCount} erro(s)
                  </span>
                  <span className="px-3 py-1 rounded-full bg-white/80 text-amber-700 border border-amber-200">
                    {diagnosticsData.warningsCount} aviso(s)
                  </span>
                </div>
              </div>

              {diagnosticsData.issues.length === 0 ? (
                <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-emerald-700 font-medium">
                  Nenhum gargalo de capacidade, sobrecarga docente ou conflito de co-teaching encontrado.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {diagnosticsData.issues.map((issue, idx) => (
                    <div
                      key={`${issue.category}-${issue.entityName}-${idx}`}
                      className={`rounded-xl border p-4 flex items-start gap-3 ${
                        issue.severity === "ERROR"
                          ? "bg-red-50/70 border-red-200 text-red-900"
                          : "bg-amber-50/70 border-amber-200 text-amber-900"
                      }`}
                    >
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase shrink-0 mt-0.5 ${
                          issue.severity === "ERROR"
                            ? "bg-red-600 text-white"
                            : "bg-amber-500 text-white"
                        }`}
                      >
                        {issue.severity}
                      </span>
                      <div className="text-xs space-y-0.5">
                        <p className="font-bold">
                          {issue.category} • {issue.entityName}
                        </p>
                        <p>{issue.message}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* ================= SUB-TAB: ANALYTICS ================= */}
      {subTab === "analytics" && (
        <>
          {analyticsError ? (
            <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center space-y-3">
              <p className="text-sm font-medium text-red-700">{analyticsError}</p>
              <button
                type="button"
                onClick={onRefreshAnalytics}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold"
              >
                Tentar Novamente
              </button>
            </div>
          ) : analyticsLoading || !analyticsData ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-400 flex flex-col items-center gap-2">
              <Loader size={24} className="animate-spin text-indigo-600" />
              <span>Calculando indicadores analíticos da escola...</span>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <p className="text-xs font-semibold uppercase text-slate-400">Cobertura da Grade</p>
                  <p className="text-2xl font-bold text-indigo-600 mt-1">
                    {analyticsData.overview.coveragePercent}%
                  </p>
                  <p className="text-xs text-slate-500">
                    {analyticsData.overview.totalAllocatedLessons}/{analyticsData.overview.totalDemandedLessons} aulas
                  </p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <p className="text-xs font-semibold uppercase text-slate-400">Ocupação da Capacidade</p>
                  <p className="text-2xl font-bold text-slate-800 mt-1">
                    {analyticsData.overview.capacityUtilizationPercent}%
                  </p>
                  <p className="text-xs text-slate-500">
                    {analyticsData.overview.totalWeeklySlotCapacity} slots semanais totais
                  </p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <p className="text-xs font-semibold uppercase text-slate-400">Co-Teaching & Duplas</p>
                  <p className="text-2xl font-bold text-emerald-600 mt-1">
                    {analyticsData.overview.coTeachingDemandsCount} / {analyticsData.overview.doubleLessonDemandsCount}
                  </p>
                  <p className="text-xs text-slate-500">Demandas conjuntas / geminadas</p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <p className="text-xs font-semibold uppercase text-slate-400">Carga Alta (≥25 aulas)</p>
                  <p className="text-2xl font-bold text-amber-600 mt-1">
                    {analyticsData.overview.highWorkloadProfessorsCount}
                  </p>
                  <p className="text-xs text-slate-500">Professores com alta demanda</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Distribuição por Área */}
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                  <h3 className="font-semibold text-slate-800 text-sm">
                    Distribuição Curricular por Área
                  </h3>
                  <div className="space-y-2.5">
                    {analyticsData.themes.map((item) => (
                      <div key={item.themeKey} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-slate-700">{item.category}</span>
                          <span className="text-slate-500">
                            {item.weeklyLessons} aulas ({item.sharePercent}%) • {item.subjectsCount} mat.
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-indigo-600 rounded-full"
                            style={{ width: `${Math.min(100, item.sharePercent)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Matriz Semanal */}
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                  <h3 className="font-semibold text-slate-800 text-sm">
                    Matriz Semanal de Slots & Bloqueios
                  </h3>
                  <div className="table-wrapper">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200">
                        <tr>
                          <th className="py-2 px-3 font-semibold text-slate-500">Dia</th>
                          <th className="py-2 px-3 font-semibold text-slate-500">Regular</th>
                          <th className="py-2 px-3 font-semibold text-slate-500">Integral</th>
                          <th className="py-2 px-3 font-semibold text-slate-500">Alocadas</th>
                          <th className="py-2 px-3 font-semibold text-slate-500">Bloqueios</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {analyticsData.matrix.map((row) => (
                          <tr key={row.dayOfWeek} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3 font-semibold text-slate-800">{row.dayName}</td>
                            <td className="py-2.5 px-3 text-slate-600">{row.regularSlotsCount}</td>
                            <td className="py-2.5 px-3 text-slate-600">{row.integralSlotsCount}</td>
                            <td className="py-2.5 px-3 font-bold text-indigo-700">
                              {row.scheduledEntriesCount}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-2 py-0.5 rounded-full font-semibold ${
                                  row.professorBlocksCount > 0
                                    ? "bg-red-50 text-red-700"
                                    : "bg-slate-100 text-slate-500"
                                }`}
                              >
                                {row.professorBlocksCount}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Carga Docente Detalhada */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100">
                  <h3 className="font-semibold text-slate-800 text-sm">
                    Carga Horária Docente (Solo vs Co-Teaching)
                  </h3>
                </div>
                <div className="table-wrapper max-h-[55vh]">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs">
                      <tr>
                        <th className="px-6 py-3 font-semibold text-slate-500 bg-slate-50">Professor</th>
                        <th className="px-4 py-3 font-semibold text-slate-500 bg-slate-50">Demandadas</th>
                        <th className="px-4 py-3 font-semibold text-slate-500 bg-slate-50">Solo</th>
                        <th className="px-4 py-3 font-semibold text-slate-500 bg-slate-50">Co-Teaching</th>
                        <th className="px-4 py-3 font-semibold text-slate-500 bg-slate-50">Alocadas</th>
                        <th className="px-4 py-3 font-semibold text-slate-500 bg-slate-50">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {analyticsData.workloads.map((w) => (
                        <tr key={w.professorId} className="hover:bg-slate-50">
                          <td className="px-6 py-3 font-medium text-slate-800">{w.professorName}</td>
                          <td className="px-4 py-3 font-semibold">{w.demandedLessons}</td>
                          <td className="px-4 py-3 text-slate-600">{w.soleLessons}</td>
                          <td className="px-4 py-3 text-slate-600">{w.sharedLessons}</td>
                          <td className="px-4 py-3 text-indigo-700 font-semibold">{w.allocatedLessons}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                                w.loadStatus === "CRITICA"
                                  ? "bg-red-100 text-red-700"
                                  : w.loadStatus === "ALTA"
                                  ? "bg-amber-100 text-amber-800"
                                  : w.loadStatus === "MODERADA"
                                  ? "bg-blue-100 text-blue-700"
                                  : w.loadStatus === "LEVE"
                                  ? "bg-emerald-100 text-emerald-700"
                                  : "bg-slate-100 text-slate-500"
                              }`}
                            >
                              {w.loadStatus}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
