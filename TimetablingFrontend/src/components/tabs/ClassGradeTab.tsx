"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Calendar,
  Download,
  FileSpreadsheet,
  Loader,
  Lock,
  Plus,
  Printer,
  Trash2,
  Unlock,
} from "lucide-react";
import * as Actions from "@/app/server-actions";
import type {
  ClassGroup,
  Demand,
  GradeEntry,
  ManualGradeEntryInput,
  MoveValidationResponse,
  Professor,
  Subject,
  Timeslot,
} from "@/types";
import { getLegendCategories, getSubjectTheme } from "@/utils/gradeColors";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ManualEntryModal } from "@/components/modals/ManualEntryModal";

interface ClassGradeTabProps {
  classGroups: ClassGroup[];
  selectedClassGroupId: number | null;
  onSelectClassGroup: (id: number | null) => void;
  timeslots: Timeslot[];
  subjects: Subject[];
  demands: Demand[];
  professors: Professor[];
  gradeEntries: GradeEntry[];
  gradeLoading: boolean;
  isPending: boolean;
  exportingKey: string | null;
  onExport: (subPath: string, filename: string, successMsg: string) => void;
  onMoveOrSwap: (params: {
    classGroupId: number;
    fromDay: number;
    fromStartTime: string;
    toDay: number;
    toStartTime: string;
    force: boolean;
  }) => Promise<void>;
  onCreateManual: (input: ManualGradeEntryInput) => Promise<void>;
  onToggleLock: (entryId: number, locked: boolean) => Promise<void>;
  onDeleteEntry: (entryId: number) => Promise<void>;
  onClearClass: (classGroupId: number) => Promise<void>;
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

const normalizeTime = (time: string) => (time ? time.split(":").slice(0, 2).join(":") : "");

export function ClassGradeTab({
  classGroups,
  selectedClassGroupId,
  onSelectClassGroup,
  timeslots,
  subjects,
  demands,
  professors,
  gradeEntries,
  gradeLoading,
  isPending,
  exportingKey,
  onExport,
  onMoveOrSwap,
  onCreateManual,
  onToggleLock,
  onDeleteEntry,
  onClearClass,
}: ClassGradeTabProps) {
  const [movingSlot, setMovingSlot] = useState<{
    dayOfWeek: number;
    startTime: string;
    subject: string;
  } | null>(null);
  const [forceMove, setForceMove] = useState(false);
  const [previewMap, setPreviewMap] = useState<Record<string, MoveValidationResponse>>({});
  const [hoveredTargetKey, setHoveredTargetKey] = useState<string | null>(null);
  const previewReqRef = useRef(0);

  const [manualSlot, setManualSlot] = useState<{
    dayOfWeek: number;
    startTime: string;
    endTime: string;
  } | null>(null);
  const [confirmDeleteEntry, setConfirmDeleteEntry] = useState<GradeEntry | null>(null);
  const [confirmClearClassOpen, setConfirmClearClassOpen] = useState(false);

  const selectedClassGroup = classGroups.find((g) => g.id === selectedClassGroupId) ?? null;
  const shiftType = selectedClassGroup?.shiftType ?? "REGULAR";

  const [prevClassGroupId, setPrevClassGroupId] = useState(selectedClassGroupId);
  if (prevClassGroupId !== selectedClassGroupId) {
    setPrevClassGroupId(selectedClassGroupId);
    setMovingSlot(null);
    setPreviewMap({});
    setHoveredTargetKey(null);
  }

  useEffect(() => {
    if (!movingSlot) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMovingSlot(null);
        setPreviewMap({});
        setHoveredTargetKey(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [movingSlot]);

  const timeslotsForShift = useMemo(
    () =>
      timeslots
        .filter((slot) => slot.shiftType === shiftType)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [timeslots, shiftType]
  );

  const activeDays = useMemo(() => {
    const days = new Set<number>([1, 2, 3, 4, 5]);
    timeslotsForShift.forEach((s) => days.add(s.dayOfWeek));
    gradeEntries.forEach((e) => days.add(e.dayOfWeek));
    return Array.from(days).sort((a, b) => a - b);
  }, [timeslotsForShift, gradeEntries]);

  const timeRows = useMemo(
    () =>
      Array.from(
        new Map(
          timeslotsForShift.map((slot) => {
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
    [timeslotsForShift]
  );

  const gradeMap = useMemo(() => {
    const map = new Map<string, GradeEntry>();
    gradeEntries.forEach((entry) => {
      const key = `${entry.dayOfWeek}-${normalizeTime(entry.startTime)}-${normalizeTime(entry.endTime)}`;
      map.set(key, entry);
    });
    return map;
  }, [gradeEntries]);

  const previewTarget = useCallback(
    async (targetDay: number, targetStartTime: string, targetEndTime: string) => {
      if (!movingSlot || !selectedClassGroupId) return;
      if (movingSlot.dayOfWeek === targetDay && movingSlot.startTime === targetStartTime) return;

      const cellKey = `${targetDay}-${targetStartTime}-${targetEndTime}`;
      setHoveredTargetKey(cellKey);
      const cacheKey = `${movingSlot.dayOfWeek}-${movingSlot.startTime}->${cellKey}-${forceMove}`;
      if (previewMap[cacheKey]) return;

      const reqId = ++previewReqRef.current;
      try {
        const res = await Actions.validateMoveGradeEntry({
          classGroupId: selectedClassGroupId,
          fromDay: movingSlot.dayOfWeek,
          fromStartTime: movingSlot.startTime,
          toDay: targetDay,
          toStartTime: targetStartTime,
          force: forceMove,
        });
        if (reqId === previewReqRef.current) {
          setPreviewMap((prev) => ({ ...prev, [cacheKey]: res }));
        }
      } catch {
        // ignore transient hover preview error
      }
    },
    [movingSlot, selectedClassGroupId, forceMove, previewMap]
  );

  const handleCommitMove = (targetDay: number, targetStartTime: string) => {
    if (!movingSlot || !selectedClassGroupId) return;
    if (movingSlot.dayOfWeek === targetDay && movingSlot.startTime === targetStartTime) {
      setMovingSlot(null);
      return;
    }
    const source = movingSlot;
    void onMoveOrSwap({
      classGroupId: selectedClassGroupId,
      fromDay: source.dayOfWeek,
      fromStartTime: source.startTime,
      toDay: targetDay,
      toStartTime: targetStartTime,
      force: forceMove,
    }).then(() => {
      setMovingSlot(null);
      setPreviewMap({});
    });
  };

  const activePreview =
    movingSlot && hoveredTargetKey
      ? previewMap[`${movingSlot.dayOfWeek}-${movingSlot.startTime}->${hoveredTargetKey}-${forceMove}`]
      : undefined;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Grade Horária por Turma</h2>
          <p className="text-sm text-slate-500">
            Arraste aulas ou clique em <span className="font-semibold">⇄</span> para mover/trocar, trave aulas fixas ou clique em células vagas para alocar manualmente.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <select
            aria-label="Selecionar turma"
            value={selectedClassGroupId ?? ""}
            onChange={(e) => onSelectClassGroup(e.target.value ? Number(e.target.value) : null)}
            className="px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-700 shadow-sm focus:outline-none focus:border-indigo-500"
          >
            {classGroups.length === 0 ? (
              <option value="">Sem turmas cadastradas</option>
            ) : (
              classGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ({g.shiftType})
                </option>
              ))
            )}
          </select>

          {selectedClassGroup && (
            <>
              <button
                type="button"
                disabled={Boolean(exportingKey)}
                onClick={() =>
                  onExport(
                    `pdf/turma/${selectedClassGroup.id}`,
                    `grade-${selectedClassGroup.name.toLowerCase()}.pdf`,
                    "PDF da turma exportado com sucesso!"
                  )
                }
                className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium shadow-sm disabled:opacity-50"
              >
                {exportingKey === `pdf/turma/${selectedClassGroup.id}` ? (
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
                    `csv/turma/${selectedClassGroup.id}`,
                    `grade-${selectedClassGroup.name.toLowerCase()}.csv`,
                    "CSV da turma exportado com sucesso!"
                  )
                }
                className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium shadow-sm disabled:opacity-50"
              >
                <FileSpreadsheet size={15} /> CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-sm font-medium"
                title="Imprimir grade"
              >
                <Printer size={15} /> Imprimir
              </button>
              {gradeEntries.length > 0 && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setConfirmClearClassOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg text-sm font-medium disabled:opacity-50"
                >
                  <Trash2 size={15} /> Limpar Turma
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Barra de Modo Edição & Preview de Conflito */}
      {selectedClassGroup && (
        <div className="no-print bg-white rounded-xl border border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-slate-600">
            <ArrowLeftRight size={14} className="text-indigo-600 shrink-0" />
            {movingSlot ? (
              <span className="font-medium text-indigo-700">
                Movendo <strong>{movingSlot.subject}</strong> ({DAY_LABELS[movingSlot.dayOfWeek]}{" "}
                {movingSlot.startTime}) — clique ou solte no destino.{" "}
                <button
                  type="button"
                  onClick={() => setMovingSlot(null)}
                  className="underline text-red-600 ml-1"
                >
                  Cancelar (Esc)
                </button>
              </span>
            ) : (
              <span>
                Arraste um card ou clique em <span className="font-semibold text-indigo-600">⇄</span> para mover/trocar aulas.
              </span>
            )}
          </div>

          <label className="flex items-center gap-1.5 text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={forceMove}
              onChange={(e) => setForceMove(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600"
            />
            Forçar movimento (ignorar conflitos)
          </label>
        </div>
      )}

      {activePreview && (
        <div
          className={`no-print rounded-xl border px-4 py-2 text-xs font-medium flex items-center justify-between gap-2 ${
            activePreview.allowed
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          <span>
            {activePreview.allowed ? "✓ " : "⚠ "}
            {activePreview.message}
            {activePreview.conflicts.length > 1
              ? ` (+${activePreview.conflicts.length - 1} conflito(s))`
              : ""}
          </span>
          {!activePreview.allowed && (
            <span className="text-[11px] opacity-80">Marque &quot;Forçar movimento&quot; para ignorar</span>
          )}
        </div>
      )}

      {/* Legenda */}
      {selectedClassGroup && timeRows.length > 0 && (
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
        </div>
      )}

      {!selectedClassGroup ? (
        <EmptyState
          icon={Calendar}
          title="Nenhuma turma selecionada"
          description="Cadastre ao menos uma turma para visualizar ou montar sua grade horária."
        />
      ) : timeRows.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title={`Nenhum horário cadastrado para o turno ${shiftType}`}
          description="Vá para a aba Horários (Slots) e gere a Grade Padrão ETEC."
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          {gradeLoading ? (
            <div className="p-12 text-center text-slate-400 flex flex-col items-center gap-2">
              <Loader size={24} className="animate-spin text-indigo-600" />
              <span>Carregando grade...</span>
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
                  {timeRows.map((row) => (
                    <tr key={`${row.startTime}-${row.endTime}`} className="hover:bg-slate-50/50">
                      <td className="px-4 py-3 text-xs font-mono text-slate-600 bg-slate-50 border-r border-slate-100">
                        {row.startTime} - {row.endTime}
                      </td>
                      {activeDays.map((day) => {
                        const cellKey = `${day}-${row.startTime}-${row.endTime}`;
                        const entry = gradeMap.get(cellKey);
                        const theme = getSubjectTheme(entry?.subject);
                        const isMoveSource =
                          movingSlot?.dayOfWeek === day && movingSlot?.startTime === row.startTime;
                        const cellPreview =
                          movingSlot && !isMoveSource
                            ? previewMap[
                                `${movingSlot.dayOfWeek}-${movingSlot.startTime}->${cellKey}-${forceMove}`
                              ]
                            : undefined;

                        return (
                          <td
                            key={day}
                            onMouseEnter={() => {
                              if (movingSlot && !isMoveSource) {
                                void previewTarget(day, row.startTime, row.endTime);
                              }
                            }}
                            onDragOver={(e) => {
                              if (!movingSlot) return;
                              e.preventDefault();
                              void previewTarget(day, row.startTime, row.endTime);
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              if (movingSlot) {
                                handleCommitMove(day, row.startTime);
                              }
                            }}
                            onClick={() => {
                              if (movingSlot) {
                                handleCommitMove(day, row.startTime);
                              }
                            }}
                            className={`px-2 py-2 align-top transition-colors ${
                              movingSlot && !isMoveSource
                                ? cellPreview
                                  ? cellPreview.allowed
                                    ? "cursor-pointer bg-emerald-50/70 hover:bg-emerald-100/70"
                                    : "cursor-pointer bg-red-50/60 hover:bg-red-100/60"
                                  : "cursor-pointer hover:bg-indigo-50/70"
                                : ""
                            }`}
                          >
                            {entry ? (
                              <div
                                draggable={!isPending}
                                onDragStart={() => {
                                  setMovingSlot({
                                    dayOfWeek: day,
                                    startTime: row.startTime,
                                    subject: entry.subject,
                                  });
                                }}
                                className={`group relative rounded-lg p-2.5 border shadow-xs transition-all ${
                                  theme.bgClass
                                } ${theme.borderClass} ${
                                  isMoveSource
                                    ? "ring-2 ring-indigo-600 scale-[1.02]"
                                    : entry.locked
                                    ? "ring-1 ring-amber-400"
                                    : ""
                                }`}
                              >
                                <div className="flex items-start justify-between gap-1">
                                  <div className="min-w-0">
                                    <div className={`text-xs font-bold leading-snug ${theme.textClass}`}>
                                      {entry.subject}
                                    </div>
                                    <div className={`text-[11px] mt-1 font-medium ${theme.subtextClass}`}>
                                      {entry.professors.join(", ")}
                                    </div>
                                  </div>
                                  <div className="no-print flex items-center gap-0.5 shrink-0">
                                    {entry.id && (
                                      <button
                                        type="button"
                                        disabled={isPending}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          void onToggleLock(entry.id!, !entry.locked);
                                        }}
                                        aria-label={entry.locked ? "Destravar aula" : "Travar aula"}
                                        title={entry.locked ? "Aula travada (clique para destravar)" : "Travar aula"}
                                        className={`p-1 rounded transition-opacity ${
                                          entry.locked
                                            ? "text-amber-600 bg-amber-100/80"
                                            : "text-slate-400 opacity-0 group-hover:opacity-100 hover:bg-white/70 hover:text-amber-600"
                                        }`}
                                      >
                                        {entry.locked ? <Lock size={12} /> : <Unlock size={12} />}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setMovingSlot(
                                          isMoveSource
                                            ? null
                                            : {
                                                dayOfWeek: day,
                                                startTime: row.startTime,
                                                subject: entry.subject,
                                              }
                                        );
                                      }}
                                      aria-label={`Mover ou trocar aula ${entry.subject}`}
                                      title="Mover ou trocar esta aula"
                                      className={`p-1 rounded transition-opacity ${
                                        isMoveSource
                                          ? "opacity-100 bg-indigo-600 text-white"
                                          : "opacity-0 group-hover:opacity-100 bg-white/80 text-slate-600 hover:text-indigo-700"
                                      }`}
                                    >
                                      <ArrowLeftRight size={12} />
                                    </button>
                                    {entry.id && (
                                      <button
                                        type="button"
                                        disabled={isPending}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setConfirmDeleteEntry(entry);
                                        }}
                                        aria-label={`Remover aula ${entry.subject}`}
                                        title="Remover aula deste horário"
                                        className="p-1 rounded opacity-0 group-hover:opacity-100 bg-white/80 text-slate-400 hover:text-red-600 transition-opacity"
                                      >
                                        <Trash2 size={12} />
                                      </button>
                                    )}
                                  </div>
                                </div>
                                {entry.professors.length > 1 && (
                                  <span className="mt-1 inline-block text-[9px] font-bold px-1.5 py-0.5 rounded bg-white/70 text-indigo-700">
                                    Co-teaching ({entry.professors.length})
                                  </span>
                                )}
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  if (movingSlot) return;
                                  e.stopPropagation();
                                  setManualSlot({
                                    dayOfWeek: day,
                                    startTime: row.startTime,
                                    endTime: row.endTime,
                                  });
                                }}
                                className={`w-full rounded-lg border border-dashed text-center py-3 text-xs transition-colors ${
                                  movingSlot
                                    ? cellPreview?.allowed === false
                                      ? "border-red-300 bg-red-50/40 text-red-700 font-semibold"
                                      : "border-indigo-300 bg-indigo-50/40 text-indigo-600 font-semibold"
                                    : "border-slate-200 bg-slate-50/60 text-slate-400 hover:border-indigo-300 hover:text-indigo-600 hover:bg-indigo-50/30"
                                }`}
                              >
                                {movingSlot ? (
                                  "Mover p/ cá"
                                ) : (
                                  <span className="inline-flex items-center gap-1">
                                    <Plus size={12} className="no-print" /> Vago
                                  </span>
                                )}
                              </button>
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

      <ManualEntryModal
        isOpen={manualSlot !== null}
        onClose={() => setManualSlot(null)}
        classGroup={selectedClassGroup}
        slot={manualSlot}
        subjects={subjects}
        demands={demands}
        professors={professors}
        isPending={isPending}
        onSubmit={async (input) => {
          await onCreateManual(input);
          setManualSlot(null);
        }}
      />

      <ConfirmDialog
        isOpen={confirmDeleteEntry !== null}
        onClose={() => setConfirmDeleteEntry(null)}
        title="Remover Aula da Grade"
        description={`Deseja remover a aula de "${confirmDeleteEntry?.subject ?? ""}" deste horário?`}
        confirmLabel="Remover Aula"
        variant="danger"
        loading={isPending}
        onConfirm={() => {
          if (!confirmDeleteEntry?.id) return;
          const id = confirmDeleteEntry.id;
          void onDeleteEntry(id).finally(() => setConfirmDeleteEntry(null));
        }}
      />

      <ConfirmDialog
        isOpen={confirmClearClassOpen}
        onClose={() => setConfirmClearClassOpen(false)}
        title="Limpar Grade da Turma"
        description={`Deseja remover todas as aulas alocadas para a turma "${selectedClassGroup?.name ?? ""}"?`}
        confirmLabel="Limpar Turma"
        variant="warning"
        loading={isPending}
        onConfirm={() => {
          if (!selectedClassGroup) return;
          const id = selectedClassGroup.id;
          void onClearClass(id).finally(() => setConfirmClearClassOpen(false));
        }}
      />
    </div>
  );
}
