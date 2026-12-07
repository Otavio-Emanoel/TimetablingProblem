"use client";

import { useMemo, useState } from "react";
import { BookOpen, Edit3, Plus, Search, Trash2 } from "lucide-react";
import type { ClassGroup, Subject } from "@/types";
import { getSubjectTheme } from "@/utils/gradeColors";
import { ActionButton } from "@/components/ui/ActionButton";
import { TableHeader } from "@/components/ui/TableHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

interface SubjectsTabProps {
  subjects: Subject[];
  classGroups: ClassGroup[];
  isPending: boolean;
  onAdd: () => void;
  onEdit: (subject: Subject) => void;
  onDelete: (id: number) => Promise<void>;
}

export function SubjectsTab({
  subjects,
  classGroups,
  isPending,
  onAdd,
  onEdit,
  onDelete,
}: SubjectsTabProps) {
  const [classFilter, setClassFilter] = useState("");
  const [search, setSearch] = useState("");
  const [pageSize, setPageSize] = useState<number>(25);
  const [page, setPage] = useState(1);
  const [confirmTarget, setConfirmTarget] = useState<Subject | null>(null);

  const filtered = useMemo(() => {
    return subjects.filter((s) => {
      const matchesClass = !classFilter || String(s.classGroup?.id) === classFilter;
      const matchesSearch =
        !search ||
        s.name.toLowerCase().includes(search.toLowerCase()) ||
        s.classGroup?.name.toLowerCase().includes(search.toLowerCase());
      return matchesClass && matchesSearch;
    });
  }, [subjects, classFilter, search]);

  const totalPages = pageSize === 0 ? 1 : Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visible = useMemo(() => {
    if (pageSize === 0) return filtered;
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, pageSize, safePage]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Matérias / Disciplinas</h2>
          <p className="text-xs text-slate-500">
            Exibindo {visible.length} de {filtered.length} matérias ({subjects.length} no total)
          </p>
        </div>
        <ActionButton onClick={onAdd} label="Nova Matéria" icon={Plus} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            aria-label="Buscar matéria"
            placeholder="Buscar matéria..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
          />
        </div>
        <select
          aria-label="Filtrar matérias por turma"
          value={classFilter}
          onChange={(e) => {
            setClassFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
        >
          <option value="">Todas as Turmas</option>
          {classGroups.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.shiftType})
            </option>
          ))}
        </select>
        <select
          aria-label="Itens por página"
          value={pageSize}
          onChange={(e) => {
            setPageSize(Number(e.target.value));
            setPage(1);
          }}
          className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
        >
          <option value={25}>25 por página</option>
          <option value={50}>50 por página</option>
          <option value={0}>Todas ({filtered.length})</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={subjects.length === 0 ? "Nenhuma matéria cadastrada" : "Nenhuma matéria encontrada"}
          description="Cadastre matérias vinculadas às turmas para criar as demandas semanais."
          action={
            subjects.length === 0 ? (
              <ActionButton onClick={onAdd} label="Cadastrar Matéria" icon={Plus} />
            ) : undefined
          }
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="table-wrapper max-h-[65vh]">
            <table className="w-full text-left border-collapse">
              <TableHeader cols={["ID", "Matéria", "Área", "Turma"]} />
              <tbody className="divide-y divide-slate-100">
                {visible.map((s) => {
                  const theme = getSubjectTheme(s.name);
                  return (
                    <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-3.5 text-slate-400 text-xs font-mono">#{s.id}</td>
                      <td className="px-6 py-3.5 font-medium text-slate-800">{s.name}</td>
                      <td className="px-6 py-3.5">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${theme.badgeClass}`}>
                          {theme.category}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-slate-600 text-sm">
                        {s.classGroup?.name} ({s.classGroup?.shiftType})
                      </td>
                      <td className="px-6 py-3.5 text-right flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEdit(s)}
                          aria-label={`Editar ${s.name}`}
                          title="Editar matéria"
                          className="text-slate-400 hover:text-indigo-600 p-1 rounded"
                        >
                          <Edit3 size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmTarget(s)}
                          disabled={isPending}
                          aria-label={`Remover ${s.name}`}
                          title="Remover matéria"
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

          {totalPages > 1 && (
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
              <span>
                Página {safePage} de {totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40"
                >
                  Próxima
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmTarget !== null}
        onClose={() => setConfirmTarget(null)}
        title="Remover Matéria"
        description={`Deseja remover "${confirmTarget?.name ?? ""}" (${confirmTarget?.classGroup?.name ?? ""})?`}
        details={[
          "Demandas, aulas alocadas na grade e preferências vinculadas a esta matéria serão removidas.",
        ]}
        confirmLabel="Remover Matéria"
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
