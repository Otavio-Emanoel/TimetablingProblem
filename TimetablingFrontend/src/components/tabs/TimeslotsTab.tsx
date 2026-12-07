"use client";

import { useMemo, useState } from "react";
import { Clock, Edit3, Plus, Sparkles, Trash2 } from "lucide-react";
import type { Timeslot } from "@/types";
import { ActionButton } from "@/components/ui/ActionButton";
import { TableHeader } from "@/components/ui/TableHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

interface TimeslotsTabProps {
  timeslots: Timeslot[];
  isPending: boolean;
  onAdd: () => void;
  onEdit: (slot: Timeslot) => void;
  onDelete: (id: number) => Promise<void>;
  onGenerateDefault: () => Promise<void>;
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

export function TimeslotsTab({
  timeslots,
  isPending,
  onAdd,
  onEdit,
  onDelete,
  onGenerateDefault,
}: TimeslotsTabProps) {
  const [shiftFilter, setShiftFilter] = useState("");
  const [dayFilter, setDayFilter] = useState("");
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<Timeslot | null>(null);
  const [confirmDefaultOpen, setConfirmDefaultOpen] = useState(false);

  const filtered = useMemo(() => {
    return timeslots.filter((t) => {
      const matchesShift = !shiftFilter || t.shiftType === shiftFilter;
      const matchesDay = !dayFilter || String(t.dayOfWeek) === dayFilter;
      return matchesShift && matchesDay;
    });
  }, [timeslots, shiftFilter, dayFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Horários (Slots)</h2>
          <p className="text-xs text-slate-500">
            Exibindo {filtered.length} de {timeslots.length} horários
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ActionButton
            onClick={() => setConfirmDefaultOpen(true)}
            label="Gerar Grade Padrão ETEC (70 slots)"
            icon={Sparkles}
            variant="secondary"
            disabled={isPending}
          />
          <ActionButton onClick={onAdd} label="Novo Horário" icon={Plus} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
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
        <select
          aria-label="Filtrar por dia da semana"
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
          icon={Clock}
          title={timeslots.length === 0 ? "Nenhum horário cadastrado" : "Nenhum horário encontrado"}
          description="Use o botão 'Gerar Grade Padrão ETEC' para criar os 70 horários semanais automaticamente."
          action={
            timeslots.length === 0 ? (
              <ActionButton
                onClick={() => setConfirmDefaultOpen(true)}
                label="Gerar Grade Padrão ETEC"
                icon={Sparkles}
                variant="secondary"
              />
            ) : undefined
          }
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="table-wrapper max-h-[65vh]">
            <table className="w-full text-left border-collapse">
              <TableHeader cols={["Dia", "Horário", "Turno"]} />
              <tbody className="divide-y divide-slate-100">
                {filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-3 font-medium text-slate-800">
                      {DAY_LABELS[t.dayOfWeek] ?? `Dia ${t.dayOfWeek}`}
                    </td>
                    <td className="px-6 py-3 text-slate-600 font-mono text-sm">
                      {normalizeTime(t.startTime)} – {normalizeTime(t.endTime)}
                    </td>
                    <td className="px-6 py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          t.shiftType === "INTEGRAL"
                            ? "bg-purple-100 text-purple-700"
                            : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {t.shiftType}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-right flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEdit(t)}
                        aria-label={`Editar horário ${DAY_LABELS[t.dayOfWeek] ?? t.dayOfWeek} ${normalizeTime(t.startTime)}`}
                        title="Editar horário"
                        className="text-slate-400 hover:text-indigo-600 p-1 rounded"
                      >
                        <Edit3 size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteTarget(t)}
                        disabled={isPending}
                        aria-label={`Remover horário ${DAY_LABELS[t.dayOfWeek] ?? t.dayOfWeek} ${normalizeTime(t.startTime)}`}
                        title="Remover horário"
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
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmDefaultOpen}
        onClose={() => setConfirmDefaultOpen(false)}
        title="Gerar Grade Padrão ETEC"
        description="Deseja criar de forma idempotente os 70 horários semanais padrão (Segunda a Sexta, turnos Regular e Integral)?"
        confirmLabel="Gerar Horários"
        variant="primary"
        loading={isPending}
        onConfirm={() => {
          void onGenerateDefault().finally(() => setConfirmDefaultOpen(false));
        }}
      />

      <ConfirmDialog
        isOpen={confirmDeleteTarget !== null}
        onClose={() => setConfirmDeleteTarget(null)}
        title="Remover Horário (Slot)"
        description={`Deseja remover o horário ${
          confirmDeleteTarget
            ? `${DAY_LABELS[confirmDeleteTarget.dayOfWeek] ?? confirmDeleteTarget.dayOfWeek} (${normalizeTime(confirmDeleteTarget.startTime)}–${normalizeTime(confirmDeleteTarget.endTime)}) [${confirmDeleteTarget.shiftType}]`
            : ""
        }?`}
        details={["Aulas alocadas neste horário serão removidas da grade."]}
        confirmLabel="Remover Horário"
        variant="danger"
        loading={isPending}
        onConfirm={() => {
          if (!confirmDeleteTarget) return;
          const id = confirmDeleteTarget.id;
          void onDelete(id).finally(() => setConfirmDeleteTarget(null));
        }}
      />
    </div>
  );
}
