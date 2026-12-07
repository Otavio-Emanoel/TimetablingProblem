"use client";

import { useMemo, useState } from "react";
import { Calendar, Edit3, GraduationCap, Plus, Search, Trash2 } from "lucide-react";
import type { ClassGroup, Demand } from "@/types";
import { ActionButton } from "@/components/ui/ActionButton";
import { TableHeader } from "@/components/ui/TableHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

interface ClassesTabProps {
  classGroups: ClassGroup[];
  demands: Demand[];
  isPending: boolean;
  onAdd: () => void;
  onEdit: (cg: ClassGroup) => void;
  onDelete: (id: number) => Promise<void>;
  onViewGrade: (classGroupId: number) => void;
}

export function ClassesTab({
  classGroups,
  demands,
  isPending,
  onAdd,
  onEdit,
  onDelete,
  onViewGrade,
}: ClassesTabProps) {
  const [search, setSearch] = useState("");
  const [shiftFilter, setShiftFilter] = useState<string>("");
  const [confirmTarget, setConfirmTarget] = useState<ClassGroup | null>(null);

  const lessonsByClass = useMemo(() => {
    const map = new Map<number, number>();
    demands.forEach((d) => {
      const cgId = d.subject?.classGroup?.id;
      if (cgId) {
        map.set(cgId, (map.get(cgId) ?? 0) + d.quantityPerWeek);
      }
    });
    return map;
  }, [demands]);

  const filtered = useMemo(() => {
    return classGroups
      .filter((c) => {
        const matchesShift = !shiftFilter || c.shiftType === shiftFilter;
        const matchesSearch = !search || c.name.toLowerCase().includes(search.toLowerCase());
        return matchesShift && matchesSearch;
      })
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }, [classGroups, search, shiftFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Turmas</h2>
          <p className="text-xs text-slate-500">{classGroups.length} turmas cadastradas</p>
        </div>
        <ActionButton onClick={onAdd} label="Nova Turma" icon={Plus} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            aria-label="Buscar turma"
            placeholder="Buscar turma..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
          />
        </div>
        <select
          aria-label="Filtrar por turno"
          value={shiftFilter}
          onChange={(e) => setShiftFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
        >
          <option value="">Todos os Turnos</option>
          <option value="REGULAR">Regular (6 aulas/dia)</option>
          <option value="INTEGRAL">Integral (8 aulas/dia)</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title={classGroups.length === 0 ? "Nenhuma turma cadastrada" : "Nenhuma turma encontrada"}
          description={
            classGroups.length === 0
              ? "Crie turmas (Regular ou Integral) para organizar as disciplinas."
              : "Ajuste a busca ou filtro de turno."
          }
          action={
            classGroups.length === 0 ? (
              <ActionButton onClick={onAdd} label="Cadastrar Turma" icon={Plus} />
            ) : undefined
          }
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="table-wrapper max-h-[68vh]">
            <table className="w-full text-left border-collapse">
              <TableHeader cols={["ID", "Nome", "Turno", "Carga Demanda"]} />
              <tbody className="divide-y divide-slate-100">
                {filtered.map((c) => {
                  const totalLessons = lessonsByClass.get(c.id) ?? 0;
                  const maxSlots = c.shiftType === "INTEGRAL" ? 40 : 30;
                  return (
                    <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-3.5 text-slate-400 text-xs font-mono">#{c.id}</td>
                      <td className="px-6 py-3.5 font-medium text-slate-800">{c.name}</td>
                      <td className="px-6 py-3.5">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                            c.shiftType === "INTEGRAL"
                              ? "bg-purple-100 text-purple-700"
                              : "bg-emerald-100 text-emerald-700"
                          }`}
                        >
                          {c.shiftType}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-xs text-slate-600 font-medium">
                        {totalLessons}/{maxSlots} aulas/sem
                      </td>
                      <td className="px-6 py-3.5 text-right flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onViewGrade(c.id)}
                          aria-label={`Ver grade de ${c.name}`}
                          title="Abrir grade da turma"
                          className="text-slate-400 hover:text-indigo-600 p-1 rounded"
                        >
                          <Calendar size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEdit(c)}
                          aria-label={`Editar ${c.name}`}
                          title="Editar turma"
                          className="text-slate-400 hover:text-indigo-600 p-1 rounded"
                        >
                          <Edit3 size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmTarget(c)}
                          disabled={isPending}
                          aria-label={`Remover ${c.name}`}
                          title="Remover turma"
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
        title="Remover Turma"
        description={`Deseja remover a turma "${confirmTarget?.name ?? ""}"?`}
        details={[
          "Todas as matérias, demandas, preferências vinculadas e aulas alocadas desta turma serão removidas em cascata.",
        ]}
        confirmLabel="Remover Turma"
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
