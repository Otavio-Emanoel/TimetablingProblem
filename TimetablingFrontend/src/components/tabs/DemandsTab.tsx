"use client";

import { useMemo, useState } from "react";
import { Edit3, Plus, Search, Sparkles, Trash2 } from "lucide-react";
import type { ClassGroup, Demand, Professor } from "@/types";
import { ActionButton } from "@/components/ui/ActionButton";
import { TableHeader } from "@/components/ui/TableHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

interface DemandsTabProps {
  demands: Demand[];
  classGroups: ClassGroup[];
  professors: Professor[];
  isPending: boolean;
  onAdd: () => void;
  onEdit: (demand: Demand) => void;
  onDelete: (id: number) => Promise<void>;
}

export function DemandsTab({
  demands,
  classGroups,
  professors,
  isPending,
  onAdd,
  onEdit,
  onDelete,
}: DemandsTabProps) {
  const [classFilter, setClassFilter] = useState("");
  const [profFilter, setProfFilter] = useState("");
  const [search, setSearch] = useState("");
  const [pageSize, setPageSize] = useState<number>(25);
  const [page, setPage] = useState(1);
  const [confirmTarget, setConfirmTarget] = useState<Demand | null>(null);

  const filtered = useMemo(() => {
    return demands.filter((d) => {
      const matchesClass = !classFilter || String(d.subject?.classGroup?.id) === classFilter;
      const matchesProf =
        !profFilter || d.professors.some((p) => String(p.id) === profFilter);
      const q = search.toLowerCase();
      const matchesSearch =
        !search ||
        d.subject?.name.toLowerCase().includes(q) ||
        d.subject?.classGroup?.name.toLowerCase().includes(q) ||
        d.professors.some((p) => p.name.toLowerCase().includes(q));
      return matchesClass && matchesProf && matchesSearch;
    });
  }, [demands, classFilter, profFilter, search]);

  const totalPages = pageSize === 0 ? 1 : Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visible = useMemo(() => {
    if (pageSize === 0) return filtered;
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, pageSize, safePage]);

  const filteredLessonsSum = useMemo(
    () => filtered.reduce((acc, d) => acc + d.quantityPerWeek, 0),
    [filtered]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Demandas de Aulas</h2>
          <p className="text-xs text-slate-500">
            {filtered.length} demandas filtradas • {filteredLessonsSum} aulas/semana
          </p>
        </div>
        <ActionButton onClick={onAdd} label="Nova Demanda" icon={Plus} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            aria-label="Buscar demanda"
            placeholder="Buscar matéria, turma ou professor..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
          />
        </div>
        <select
          aria-label="Filtrar demandas por turma"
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
              {c.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filtrar demandas por professor"
          value={profFilter}
          onChange={(e) => {
            setProfFilter(e.target.value);
            setPage(1);
          }}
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
          icon={Sparkles}
          title={demands.length === 0 ? "Nenhuma demanda cadastrada" : "Nenhuma demanda encontrada"}
          description="Atribua quantas aulas semanais cada matéria exige e quais professores lecionam."
          action={
            demands.length === 0 ? (
              <ActionButton onClick={onAdd} label="Cadastrar Demanda" icon={Plus} />
            ) : undefined
          }
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="table-wrapper max-h-[65vh]">
            <table className="w-full text-left border-collapse">
              <TableHeader cols={["Matéria", "Turma", "Professores", "Aulas/Sem", "Duplas"]} />
              <tbody className="divide-y divide-slate-100">
                {visible.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-3.5 font-medium text-slate-800">{d.subject?.name}</td>
                    <td className="px-6 py-3.5 text-slate-600 text-sm">
                      {d.subject?.classGroup?.name}
                    </td>
                    <td className="px-6 py-3.5 text-sm">
                      <div className="flex flex-wrap gap-1">
                        {d.professors.map((p) => (
                          <span
                            key={p.id}
                            className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded text-xs font-medium"
                          >
                            {p.name}
                          </span>
                        ))}
                        {d.professors.length > 1 && (
                          <span className="bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded text-[10px] font-bold">
                            Co-teaching
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-3.5 font-bold text-slate-700">{d.quantityPerWeek}x</td>
                    <td className="px-6 py-3.5 text-xs">
                      {d.allowDoubleLesson ? (
                        <span className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded font-semibold">
                          Sim
                        </span>
                      ) : (
                        <span className="text-slate-400">Não</span>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-right flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEdit(d)}
                        aria-label={`Editar demanda ${d.subject?.name ?? ""}`}
                        title="Editar demanda"
                        className="text-slate-400 hover:text-indigo-600 p-1 rounded"
                      >
                        <Edit3 size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmTarget(d)}
                        disabled={isPending}
                        aria-label={`Remover demanda ${d.subject?.name ?? ""}`}
                        title="Remover demanda"
                        className="text-slate-400 hover:text-red-600 p-1 rounded disabled:opacity-40"
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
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
        title="Remover Demanda"
        description={`Deseja remover a demanda de "${confirmTarget?.subject?.name ?? ""}" (${confirmTarget?.subject?.classGroup?.name ?? ""})?`}
        confirmLabel="Remover Demanda"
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
