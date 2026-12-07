"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Download,
  FileSpreadsheet,
  Loader,
  Printer,
  Search,
  ShieldAlert,
  Star,
  UserCheck,
} from "lucide-react";
import type {
  Professor,
  ProfessorGradeData,
  ProfessorGradeEntry,
  ProfessorPreference,
  Timeslot,
  Unavailability,
} from "@/types";
import { getLegendCategories, getSubjectTheme } from "@/utils/gradeColors";
import { EmptyState } from "@/components/ui/EmptyState";

interface ProfessorGradeTabProps {
  professors: Professor[];
  selectedProfessorId: number | null;
  onSelectProfessor: (id: number | null) => void;
  timeslots: Timeslot[];
  profGradeEntries: ProfessorGradeEntry[];
  profGradeLoading: boolean;
  allProfGradesData: Record<string, ProfessorGradeData>;
  allProfGradesLoading: boolean;
  onLoadAllProfGrades: () => void;
  unavailability: Unavailability[];
  preferences: ProfessorPreference[];
  exportingKey: string | null;
  onExport: (subPath: string, filename: string, successMsg: string) => void;
}

const DAY_LABELS: Record<number, string> = {
  1: "Segunda",
  2: "Terça",
  3: "Quarta",
  4: "Quinta",
  5: "Sexta",
  6: "Sábado",
  7: "Domingo",
};

const normalizeTime = (time: string | null) => (time ? time.split(":").slice(0, 2).join(":") : "");

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function isLunchBreak(startMin: number, endMin: number): boolean {
  return startMin >= 12 * 60 + 30 && endMin <= 13 * 60 + 30;
}

export function ProfessorGradeTab({
  professors,
  selectedProfessorId,
  onSelectProfessor,
  timeslots,
  profGradeEntries,
  profGradeLoading,
  allProfGradesData,
  allProfGradesLoading,
  onLoadAllProfGrades,
  unavailability,
  preferences,
  exportingKey,
  onExport,
}: ProfessorGradeTabProps) {
  const [viewMode, setViewMode] = useState<"single" | "all">("single");
  const [allSearch, setAllSearch] = useState("");

  const selectedProfessor = professors.find((p) => p.id === selectedProfessorId) ?? null;

  const activeDays = useMemo(() => {
    const days = new Set<number>([1, 2, 3, 4, 5]);
    timeslots.forEach((s) => days.add(s.dayOfWeek));
    profGradeEntries.forEach((e) => days.add(e.dayOfWeek));
    return Array.from(days).sort((a, b) => a - b);
  }, [timeslots, profGradeEntries]);

  const allUniqueTimeRows = useMemo(
    () =>
      Array.from(
        new Map(
          [...timeslots]
            .sort((a, b) => a.startTime.localeCompare(b.startTime))
            .map((slot) => {
              const key = `${normalizeTime(slot.startTime)}-${normalizeTime(slot.endTime)}`;
              return [
                key,
                {
                  startTime: normalizeTime(slot.startTime),
                  endTime: normalizeTime(slot.endTime),
                },
              ];
            })
        ).values()
      ),
    [timeslots]
  );

  const profGradeMap = useMemo(() => {
    const map = new Map<string, ProfessorGradeEntry[]>();
    profGradeEntries.forEach((entry) => {
      const key = `${entry.dayOfWeek}-${normalizeTime(entry.startTime)}-${normalizeTime(entry.endTime)}`;
      const list = map.get(key) ?? [];
      list.push(entry);
      map.set(key, list);
    });
    return map;
  }, [profGradeEntries]);

  const dayActiveBounds = useMemo(() => {
    const bounds = new Map<number, { minStart: number; maxEnd: number }>();
    profGradeEntries.forEach((e) => {
      const s = toMinutes(normalizeTime(e.startTime));
      const end = toMinutes(normalizeTime(e.endTime));
      const current = bounds.get(e.dayOfWeek);
      if (!current) {
        bounds.set(e.dayOfWeek, { minStart: s, maxEnd: end });
      } else {
        bounds.set(e.dayOfWeek, {
          minStart: Math.min(current.minStart, s),
          maxEnd: Math.max(current.maxEnd, end),
        });
      }
    });
    return bounds;
  }, [profGradeEntries]);

  const profUnavailabilities = useMemo(
    () => unavailability.filter((u) => u.professorId === selectedProfessorId),
    [unavailability, selectedProfessorId]
  );

  const profPreferences = useMemo(
    () => preferences.filter((p) => p.professorId === selectedProfessorId),
    [preferences, selectedProfessorId]
  );

  const slotOverlay = (day: number, startTime: string, endTime: string) => {
    const startMin = toMinutes(startTime);
    const endMin = toMinutes(endTime);

    const isUnavailable = profUnavailabilities.some((u) => {
      const dayMatch = u.dayOfWeek === 0 || u.dayOfWeek === day;
      if (!dayMatch) return false;
      const uStart = toMinutes(normalizeTime(u.startTime));
      const uEnd = toMinutes(normalizeTime(u.endTime));
      return uStart < endMin && uEnd > startMin;
    });

    const matchedPref = profPreferences.find((p) => {
      const dayMatch = p.dayOfWeek === 0 || p.dayOfWeek === day;
      if (!dayMatch) return false;
      if (!p.startTime || !p.endTime) return true;
      const pStart = toMinutes(normalizeTime(p.startTime));
      const pEnd = toMinutes(normalizeTime(p.endTime));
      return pStart < endMin && pEnd > startMin;
    });

    const bounds = dayActiveBounds.get(day);
    const isWindow =
      !isLunchBreak(startMin, endMin) &&
      bounds !== undefined &&
      startMin >= bounds.minStart &&
      endMin <= bounds.maxEnd;

    return { isUnavailable, matchedPref, isWindow };
  };

  const filteredAllProfessors = useMemo(() => {
    return Object.values(allProfGradesData).filter((p) =>
      p.name.toLowerCase().includes(allSearch.toLowerCase())
    );
  }, [allProfGradesData, allSearch]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Grade por Professor</h2>
          <p className="text-sm text-slate-500">
            Visualize a agenda docente com alertas de conflitos, restrições, preferências e janelas ociosas.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => setViewMode("single")}
              className={`px-3 py-1.5 rounded-md transition-colors ${
                viewMode === "single" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              Individual
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode("all");
                onLoadAllProfGrades();
              }}
              className={`px-3 py-1.5 rounded-md transition-colors ${
                viewMode === "all" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              Todos os Professores
            </button>
          </div>

          {viewMode === "single" && (
            <select
              aria-label="Selecionar professor"
              value={selectedProfessorId ?? ""}
              onChange={(e) => onSelectProfessor(e.target.value ? Number(e.target.value) : null)}
              className="px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-700 shadow-sm focus:outline-none focus:border-indigo-500"
            >
              {professors.length === 0 ? (
                <option value="">Sem professores</option>
              ) : (
                professors.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))
              )}
            </select>
          )}

          {viewMode === "single" && selectedProfessor && (
            <>
              <button
                type="button"
                disabled={Boolean(exportingKey)}
                onClick={() =>
                  onExport(
                    `pdf/professor/${selectedProfessor.id}`,
                    `grade-prof-${selectedProfessor.name.toLowerCase().replace(/\s+/g, "-")}.pdf`,
                    "PDF do professor exportado com sucesso!"
                  )
                }
                className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium shadow-sm disabled:opacity-50"
              >
                {exportingKey === `pdf/professor/${selectedProfessor.id}` ? (
                  <Loader size={15} className="animate-spin" />
                ) : (
                  <Download size={15} />
                )}
                PDF
              </button>
              <button
                type="button"
                disabled={Boolean(exportingKey)}
                onClick={() =>
                  onExport(
                    `csv/professor/${selectedProfessor.id}`,
                    `grade-prof-${selectedProfessor.name.toLowerCase().replace(/\s+/g, "-")}.csv`,
                    "CSV do professor exportado com sucesso!"
                  )
                }
                className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium shadow-sm disabled:opacity-50"
              >
                <FileSpreadsheet size={15} /> CSV
              </button>
            </>
          )}

          {professors.length > 0 && (
            <button
              type="button"
              disabled={Boolean(exportingKey)}
              onClick={() =>
                onExport(
                  "pdf/professores",
                  "grade-etec-todos-professores.pdf",
                  "PDF consolidado de todos os professores exportado!"
                )
              }
              className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-sm font-medium shadow-sm disabled:opacity-50"
            >
              {exportingKey === "pdf/professores" ? (
                <Loader size={15} className="animate-spin" />
              ) : (
                <Download size={15} />
              )}
              PDF Todos
            </button>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-sm font-medium"
          >
            <Printer size={15} /> Imprimir
          </button>
        </div>
      </div>

      {viewMode === "all" ? (
        <div className="space-y-4">
          <div className="no-print relative max-w-sm">
            <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              aria-label="Filtrar professor"
              placeholder="Filtrar professor..."
              value={allSearch}
              onChange={(e) => setAllSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
            />
          </div>

          {allProfGradesLoading ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-400 flex flex-col items-center gap-2">
              <Loader size={24} className="animate-spin text-indigo-600" />
              <span>Carregando agendas de todos os professores...</span>
            </div>
          ) : filteredAllProfessors.length === 0 ? (
            <EmptyState icon={UserCheck} title="Nenhum professor encontrado" />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredAllProfessors.map((profData) => {
                const distinctClasses = Array.from(new Set(profData.entries.map((e) => e.classGroup)));
                return (
                  <div
                    key={profData.id}
                    className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                      <div>
                        <h3 className="font-bold text-slate-800 text-sm">{profData.name}</h3>
                        <p className="text-xs text-slate-500">
                          {profData.entries.length} aulas • {distinctClasses.length} turmas
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectProfessor(profData.id);
                          setViewMode("single");
                        }}
                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg"
                      >
                        Abrir grade
                      </button>
                    </div>
                    {profData.entries.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">Nenhuma aula alocada.</p>
                    ) : (
                      <div className="space-y-1.5 max-h-56 overflow-y-auto">
                        {profData.entries.map((entry, idx) => (
                          <div
                            key={`${entry.dayOfWeek}-${entry.startTime}-${entry.classGroup}-${idx}`}
                            className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-100"
                          >
                            <span className="font-mono text-slate-500">
                              {DAY_LABELS[entry.dayOfWeek]?.slice(0, 3)} {normalizeTime(entry.startTime)}
                            </span>
                            <span className="font-semibold text-slate-800 truncate mx-2 flex-1">
                              {entry.subject}
                            </span>
                            <span className="text-[11px] font-medium text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded">
                              {entry.classGroup}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <>
          {selectedProfessor && allUniqueTimeRows.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 bg-white px-4 py-2 rounded-xl border border-slate-200 text-[11px]">
              <span className="font-bold text-slate-500 uppercase tracking-wider mr-1">Áreas:</span>
              {getLegendCategories().map((cat) => (
                <span
                  key={cat.name}
                  className={`px-2 py-0.5 rounded-full font-semibold flex items-center gap-1.5 border ${cat.theme.bgClass} ${cat.theme.borderClass} ${cat.theme.textClass}`}
                >
                  <span
                    className="w-2 h-2 rounded-full inline-block"
                    style={{ backgroundColor: `rgb(${cat.theme.pdfFill.join(",")})` }}
                  />
                  {cat.name}
                </span>
              ))}
              <span className="ml-auto flex items-center gap-3 text-slate-500 font-medium">
                <span className="inline-flex items-center gap-1 text-red-600">
                  <ShieldAlert size={12} /> Restrição
                </span>
                <span className="inline-flex items-center gap-1 text-amber-600">
                  <AlertTriangle size={12} /> Janela ociosa
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-600">
                  <Star size={12} /> Preferido
                </span>
              </span>
            </div>
          )}

          {!selectedProfessor ? (
            <EmptyState icon={UserCheck} title="Nenhum professor selecionado" />
          ) : allUniqueTimeRows.length === 0 ? (
            <EmptyState icon={UserCheck} title="Nenhum horário cadastrado" />
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              {profGradeLoading ? (
                <div className="p-12 text-center text-slate-400 flex flex-col items-center gap-2">
                  <Loader size={24} className="animate-spin text-indigo-600" />
                  <span>Carregando grade do professor...</span>
                </div>
              ) : (
                <div className="table-wrapper">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-900 text-white">
                      <tr>
                        <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider w-28 bg-slate-900">
                          Horário
                        </th>
                        {activeDays.map((day) => (
                          <th
                            key={day}
                            className="px-3 py-3 text-xs font-semibold uppercase tracking-wider bg-slate-900"
                          >
                            {DAY_LABELS[day] ?? `Dia ${day}`}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {allUniqueTimeRows.map((row) => (
                        <tr key={`${row.startTime}-${row.endTime}`} className="hover:bg-slate-50/50">
                          <td className="px-4 py-3 text-xs font-mono text-slate-600 bg-slate-50 border-r border-slate-100">
                            {row.startTime} - {row.endTime}
                          </td>
                          {activeDays.map((day) => {
                            const key = `${day}-${row.startTime}-${row.endTime}`;
                            const entries = profGradeMap.get(key) ?? [];
                            const hasConflict = entries.length > 1;
                            const overlay = slotOverlay(day, row.startTime, row.endTime);

                            return (
                              <td key={day} className="px-2 py-2 align-top">
                                {entries.length > 0 ? (
                                  <div className="space-y-1.5">
                                    {hasConflict && (
                                      <div className="text-[10px] font-bold text-red-700 bg-red-100 border border-red-300 rounded px-2 py-0.5 flex items-center gap-1">
                                        <AlertTriangle size={11} /> Conflito simultâneo ({entries.length})
                                      </div>
                                    )}
                                    {entries.map((entry, idx) => {
                                      const theme = getSubjectTheme(entry.subject);
                                      return (
                                        <div
                                          key={`${entry.classGroup}-${entry.subject}-${idx}`}
                                          className={`rounded-lg p-2.5 border shadow-xs ${
                                            hasConflict || overlay.isUnavailable
                                              ? "bg-red-50 border-red-300 text-red-900"
                                              : `${theme.bgClass} ${theme.borderClass}`
                                          }`}
                                        >
                                          <div
                                            className={`text-xs font-bold leading-snug ${
                                              hasConflict || overlay.isUnavailable
                                                ? "text-red-900"
                                                : theme.textClass
                                            }`}
                                          >
                                            {entry.subject}
                                          </div>
                                          <div
                                            className={`text-[11px] mt-1 font-semibold flex items-center justify-between gap-1 ${
                                              hasConflict || overlay.isUnavailable
                                                ? "text-red-700"
                                                : theme.subtextClass
                                            }`}
                                          >
                                            <span>
                                              Turma {entry.classGroup} ({entry.shiftType})
                                            </span>
                                            {overlay.matchedPref && (
                                              <span
                                                title={`Preferência: ${overlay.matchedPref.type}`}
                                                className={`text-[10px] px-1 rounded ${
                                                  overlay.matchedPref.type === "PREFERRED"
                                                    ? "bg-emerald-200 text-emerald-900"
                                                    : "bg-amber-200 text-amber-900"
                                                }`}
                                              >
                                                {overlay.matchedPref.type === "PREFERRED" ? "★" : "⚠"}
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <div
                                    className={`rounded-lg border border-dashed text-center py-3 text-[11px] ${
                                      overlay.isUnavailable
                                        ? "bg-red-50/70 border-red-200 text-red-600 font-semibold"
                                        : overlay.isWindow
                                        ? "bg-amber-50/80 border-amber-300 text-amber-700 font-semibold"
                                        : overlay.matchedPref?.type === "PREFERRED"
                                        ? "bg-emerald-50/50 border-emerald-200 text-emerald-700"
                                        : "bg-slate-50/60 border-slate-200 text-slate-400"
                                    }`}
                                  >
                                    {overlay.isUnavailable
                                      ? "Indisponível"
                                      : overlay.isWindow
                                      ? "Janela ociosa"
                                      : overlay.matchedPref?.type === "PREFERRED"
                                      ? "★ Preferido"
                                      : "Livre"}
                                  </div>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
