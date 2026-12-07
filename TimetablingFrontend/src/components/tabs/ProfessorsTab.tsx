"use client";

import { useMemo, useState } from "react";
import { Calendar, Edit3, Plus, Search, Trash2, Users } from "lucide-react";
import type { Demand, Professor } from "@/types";
import { ActionButton } from "@/components/ui/ActionButton";
import { TableHeader } from "@/components/ui/TableHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

interface ProfessorsTabProps {
  professors: Professor[];
  demands: Demand[];
  isPending: boolean;
  onAdd: () => void;
  onEdit: (prof: Professor) => void;
  onDelete: (id: number) => Promise<void>;
  onViewSchedule: (professorId: number) => void;
}

export function ProfessorsTab({
  professors,
  demands,
  isPending,
  onAdd,
  onEdit,
  onDelete,
  onViewSchedule,
}: ProfessorsTabProps) {
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"name" | "workloadDesc">("name");
  const [confirmTarget, setConfirmTarget] = useState<Professor | null>(null);

  const workloadMap = useMemo(() => {
    const map = new Map<number, number>();
    demands.forEach((d) => {
      d.professors.forEach((p) => {
        map.set(p.id, (map.get(p.id) ?? 0) + d.quantityPerWeek);
      });
    });
    return map;
  }, [demands]);

  const filtered = useMemo(() => {
    const list = professors.filter((p) =>
      p.name.toLowerCase().includes(search.toLowerCase())
    );
    return [...list].sort((a, b) => {
      if (sortBy === "workloadDesc") {
        const diff = (workloadMap.get(b.id) ?? 0) - (workloadMap.get(a.id) ?? 0);
        if (diff !== 0) return diff;
      }
      return a.name.localeCompare(b.name, "pt-BR");
    });
  }, [professors, search, sortBy, workloadMap]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Professores</h2>
          <p className="text-xs text-slate-500">{professors.length} docentes cadastrados</p>
        </div>
        <ActionButton onClick={onAdd} label="Novo Professor" icon={Plus} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            aria-label="Buscar professor"
            placeholder="Buscar professor..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
          />
        </div>
        <select
          aria-label="Ordenar professores"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as "name" | "workloadDesc")}
          className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
        >
          <option value="name">Ordenar: Nome (A–Z)</option>
          <option value="workloadDesc">Ordenar: Maior Carga Horária</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title={professors.length === 0 ? "Nenhum professor cadastrado" : "Nenhum professor encontrado"}
          description={
            professors.length === 0
              ? "Cadastre professores para vinculá-los às demandas semanais."
              : "Tente ajustar o termo de busca."
          }
          action={
            professors.length === 0 ? (
              <ActionButton onClick={onAdd} label="Cadastrar Professor" icon={Plus} />
            ) : undefined
          }
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="table-wrapper max-h-[68vh]">
            <table className="w-full text-left border-collapse">
              <TableHeader cols={["ID", "Nome", "Carga Semanal"]} />
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => {
                  const load = workloadMap.get(p.id) ?? 0;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-3.5 text-slate-400 text-xs font-mono">#{p.id}</td>
                      <td className="px-6 py-3.5 font-medium text-slate-800">{p.name}</td>
                      <td className="px-6 py-3.5">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                            load > 25
                              ? "bg-amber-100 text-amber-800"
                              : load > 0
                              ? "bg-blue-50 text-blue-700"
                              : "bg-slate-100 text-slate-400"
                          }`}
                        >
                          {load} aulas/sem
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onViewSchedule(p.id)}
                          aria-label={`Ver agenda de ${p.name}`}
                          title="Ver agenda do professor"
                          className="text-slate-400 hover:text-indigo-600 p-1 rounded"
                        >
                          <Calendar size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEdit(p)}
                          aria-label={`Editar ${p.name}`}
                          title="Editar professor"
                          className="text-slate-400 hover:text-indigo-600 p-1 rounded"
                        >
                          <Edit3 size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmTarget(p)}
                          disabled={isPending}
                          aria-label={`Remover ${p.name}`}
                          title="Remover professor"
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
        title="Remover Professor"
        description={`Deseja remover "${confirmTarget?.name ?? ""}"?`}
        details={[
          "Restrições e preferências deste professor serão removidas.",
          "Demandas e aulas exclusivas deste professor também serão removidas em cascata.",
        ]}
        confirmLabel="Remover Professor"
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
