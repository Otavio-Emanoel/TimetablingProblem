"use client";

import { useMemo, useState } from "react";
import { Edit3, Plus, ShieldAlert, Trash2 } from "lucide-react";
import type { Professor, Unavailability } from "@/types";
import { ActionButton } from "@/components/ui/ActionButton";
import { TableHeader } from "@/components/ui/TableHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

interface RestrictionsTabProps {
  unavailability: Unavailability[];
  professors: Professor[];
  isPending: boolean;
  onAdd: () => void;
  onEdit: (item: Unavailability) => void;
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

const normalizeTime = (time: string) => (time ? time.split(":").slice(0, 2).join(":") : "");

export function RestrictionsTab({
  unavailability,
  professors,
  isPending,
  onAdd,
  onEdit,
  onDelete,
}: RestrictionsTabProps) {
  const [profFilter, setProfFilter] = useState("");
  const [dayFilter, setDayFilter] = useState("");
  const [confirmTarget, setConfirmTarget] = useState<Unavailability | null>(null);

  const profNameById = useMemo(
    () => new Map(professors.map((p) => [p.id, p.name])),
    [professors]
  );

  const filtered = useMemo(() => {
    return unavailability.filter((u) => {
      const matchesProf = !profFilter || String(u.professorId) === profFilter;
      const matchesDay = !dayFilter || String(u.dayOfWeek) === dayFilter;
      return matchesProf && matchesDay;
    });
  }, [unavailability, profFilter, dayFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Restrições (Indisponibilidades)</h2>
          <p className="text-xs text-slate-500">
            Exibindo {filtered.length} de {unavailability.length} restrições rígidas
          </p>
        </div>
        <ActionButton onClick={onAdd} label="Nova Restrição" icon={Plus} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label="Filtrar restrições por professor"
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
          aria-label="Filtrar restrições por dia"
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
          icon={ShieldAlert}
          title={
            unavailability.length === 0
              ? "Nenhuma restrição cadastrada"
              : "Nenhuma restrição encontrada"
          }
          description="Bloqueie horários em que um professor não pode lecionar (ex.: trabalho externo ou reunião)."
          action={
            unavailability.length === 0 ? (
              <ActionButton onClick={onAdd} label="Cadastrar Restrição" icon={Plus} />
            ) : undefined
          }
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="table-wrapper max-h-[65vh]">
            <table className="w-full text-left border-collapse">
              <TableHeader cols={["Professor", "Dia", "Faixa Bloqueada"]} />
              <tbody className="divide-y divide-slate-100">
                {filtered.map((u) => {
                  const profName =
                    u.professorName || profNameById.get(u.professorId) || `Prof #${u.professorId}`;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-3.5 font-medium text-slate-800">{profName}</td>
                      <td className="px-6 py-3.5 text-sm">
                        <span className="bg-red-50 text-red-700 px-2.5 py-0.5 rounded-full text-xs font-semibold">
                          {DAY_LABELS[u.dayOfWeek] ?? `Dia ${u.dayOfWeek}`}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 font-mono text-sm text-slate-600">
                        {normalizeTime(u.startTime)} – {normalizeTime(u.endTime)}
                      </td>
                      <td className="px-6 py-3.5 text-right flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEdit(u)}
                          aria-label={`Editar restrição de ${profName}`}
                          title="Editar restrição"
                          className="text-slate-400 hover:text-indigo-600 p-1 rounded"
                        >
                          <Edit3 size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmTarget(u)}
                          disabled={isPending}
                          aria-label={`Remover restrição de ${profName}`}
                          title="Remover restrição"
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
        title="Remover Restrição"
        description="Tem certeza que deseja remover este bloqueio de horário?"
        confirmLabel="Remover Restrição"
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
