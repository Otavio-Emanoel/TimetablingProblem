"use client";

import { useMemo, useState } from "react";
import { Edit3, Plus, Star, Trash2 } from "lucide-react";
import type { Professor, ProfessorPreference, Subject } from "@/types";
import { ActionButton } from "@/components/ui/ActionButton";
import { TableHeader } from "@/components/ui/TableHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

interface PreferencesTabProps {
  preferences: ProfessorPreference[];
  professors: Professor[];
  subjects: Subject[];
  isPending: boolean;
  onAdd: () => void;
  onEdit: (pref: ProfessorPreference) => void;
  onDelete: (id: number) => Promise<void>;
}

const DAY_LABELS: Record<number, string> = {
  0: "Todos os dias",
  1: "Segunda",
  2: "Terça",
  3: "Quarta",
  4: "Quinta",
  5: "Sexta",
  6: "Sábado",
  7: "Domingo",
};

const normalizeTime = (time: string | null) =>
  time ? time.split(":").slice(0, 2).join(":") : "";

export function PreferencesTab({
  preferences,
  professors,
  subjects,
  isPending,
  onAdd,
  onEdit,
  onDelete,
}: PreferencesTabProps) {
  const [profFilter, setProfFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [dayFilter, setDayFilter] = useState("");
  const [confirmTarget, setConfirmTarget] = useState<ProfessorPreference | null>(null);

  const subjectById = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const filtered = useMemo(() => {
    return preferences.filter((p) => {
      const matchesProf = !profFilter || String(p.professorId) === profFilter;
      const matchesType = !typeFilter || p.type === typeFilter;
      const matchesDay = !dayFilter || String(p.dayOfWeek) === dayFilter;
      return matchesProf && matchesType && matchesDay;
    });
  }, [preferences, profFilter, typeFilter, dayFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Preferências de Professores</h2>
          <p className="text-xs text-slate-500">
            Exibindo {filtered.length} de {preferences.length} preferências ponderadas
          </p>
        </div>
        <ActionButton onClick={onAdd} label="Nova Preferência" icon={Plus} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label="Filtrar preferências por professor"
          value={profFilter}
          onChange={(e) => setProfFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
        >
          <option value="">Todos os Professores</option>
          {professors.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filtrar preferências por tipo"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
        >
          <option value="">Todos os Tipos</option>
          <option value="PREFERRED">Preferido (Bônus)</option>
          <option value="AVOID">Evitar (Penalidade)</option>
        </select>
        <select
          aria-label="Filtrar preferências por dia"
          value={dayFilter}
          onChange={(e) => setDayFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
        >
          <option value="">Todos os Dias</option>
          {Object.entries(DAY_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Star}
          title={
            preferences.length === 0
              ? "Nenhuma preferência cadastrada"
              : "Nenhuma preferência encontrada"
          }
          description="Configure horários preferidos ou a evitar (peso 1–10) para orientar o solver."
          action={
            preferences.length === 0 ? (
              <ActionButton onClick={onAdd} label="Cadastrar Preferência" icon={Plus} />
            ) : undefined
          }
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="table-wrapper max-h-[65vh]">
            <table className="w-full text-left border-collapse">
              <TableHeader cols={["Professor", "Matéria / Turma", "Dia", "Horário", "Tipo", "Peso"]} />
              <tbody className="divide-y divide-slate-100">
                {filtered.map((pref) => {
                  const subjObj = pref.subjectId ? subjectById.get(pref.subjectId) : undefined;
                  const subjectLabel = pref.subjectName
                    ? subjObj?.classGroup?.name
                      ? `${pref.subjectName} (${subjObj.classGroup.name})`
                      : pref.subjectName
                    : "Todas";
                  return (
                    <tr key={pref.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-3.5 font-medium text-slate-800">{pref.professorName}</td>
                      <td className="px-6 py-3.5 text-sm text-slate-600">{subjectLabel}</td>
                      <td className="px-6 py-3.5 text-sm text-slate-700">
                        {DAY_LABELS[pref.dayOfWeek] ?? `Dia ${pref.dayOfWeek}`}
                      </td>
                      <td className="px-6 py-3.5 font-mono text-xs text-slate-600">
                        {pref.startTime && pref.endTime
                          ? `${normalizeTime(pref.startTime)} – ${normalizeTime(pref.endTime)}`
                          : "Qualquer horário"}
                      </td>
                      <td className="px-6 py-3.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            pref.type === "PREFERRED"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {pref.type === "PREFERRED" ? "Preferido" : "Evitar"}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-xs font-bold text-indigo-700">
                        {pref.weight}/10
                      </td>
                      <td className="px-6 py-3.5 text-right flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEdit(pref)}
                          aria-label={`Editar preferência de ${pref.professorName}`}
                          title="Editar preferência"
                          className="text-slate-400 hover:text-indigo-600 p-1 rounded"
                        >
                          <Edit3 size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmTarget(pref)}
                          disabled={isPending}
                          aria-label={`Remover preferência de ${pref.professorName}`}
                          title="Remover preferência"
                          className="text-slate-400 hover:text-red-600 p-1 rounded disabled:opacity-40"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmTarget !== null}
        onClose={() => setConfirmTarget(null)}
        title="Remover Preferência"
        description={`Deseja remover esta preferência de ${confirmTarget?.professorName ?? ""}?`}
        confirmLabel="Remover Preferência"
        variant="danger"
        loading={isPending}
        onConfirm={() => {
          if (!confirmTarget) return;
          const id = confirmTarget.id;
          void onDelete(id).finally(() => setConfirmTarget(null));
        }}
      />
    </div>
  );
}
