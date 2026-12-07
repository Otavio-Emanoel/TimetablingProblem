"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Database, Loader } from "lucide-react";
import * as Actions from "@/app/server-actions";
import type { SeedPresetSummary } from "@/types";
import { Modal } from "@/components/ui/Modal";

interface SeedPresetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (presetId: string, reset: boolean) => Promise<void>;
  isPending: boolean;
}

export function SeedPresetModal({ isOpen, onClose, onApply, isPending }: SeedPresetModalProps) {
  const [presets, setPresets] = useState<SeedPresetSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState("etec-oficial");
  const [resetBeforeApply, setResetBeforeApply] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const list = await Actions.fetchSeedPresets();
        if (cancelled) return;
        setPresets(list);
        if (list.length > 0) {
          setSelectedId((prev) => (list.some((p) => p.id === prev) ? prev : list[0].id));
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Erro ao carregar presets");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void Promise.resolve().then(load);
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Carregar Base Curricular (Seed)"
      preventClose={isPending}
      maxWidth="lg"
    >
      <div className="space-y-4">
        {loading && (
          <div className="py-8 flex flex-col items-center gap-2 text-slate-500 text-sm">
            <Loader size={22} className="animate-spin text-indigo-600" />
            <span>Buscando presets disponíveis...</span>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        {!loading && presets.length > 0 && (
          <div className="space-y-2.5">
            {presets.map((preset) => {
              const selected = preset.id === selectedId;
              return (
                <label
                  key={preset.id}
                  className={`block p-4 rounded-xl border cursor-pointer transition-all ${
                    selected
                      ? "border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500"
                      : "border-slate-200 hover:border-slate-300 bg-white"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="radio"
                      name="seedPreset"
                      value={preset.id}
                      checked={selected}
                      onChange={() => setSelectedId(preset.id)}
                      className="mt-1 accent-indigo-600"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="font-semibold text-sm text-slate-800">{preset.name}</span>
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                          {preset.id}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">{preset.description}</p>
                      <div className="flex flex-wrap gap-2 mt-2 text-[11px] text-slate-500">
                        <span className="bg-white border border-slate-200 px-2 py-0.5 rounded">
                          {preset.classGroupsCount} turmas
                        </span>
                        <span className="bg-white border border-slate-200 px-2 py-0.5 rounded">
                          {preset.professorsCount} professores
                        </span>
                        <span className="bg-white border border-slate-200 px-2 py-0.5 rounded">
                          {preset.weeklyLessonsCount} aulas/sem
                        </span>
                        <span className="bg-white border border-slate-200 px-2 py-0.5 rounded">
                          {preset.timeslotsCount} horários
                        </span>
                      </div>
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        )}

        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={resetBeforeApply}
              onChange={(e) => setResetBeforeApply(e.target.checked)}
              className="w-4 h-4 accent-indigo-600 rounded"
            />
            Limpar todos os dados existentes antes de carregar (recomendado)
          </label>
          {resetBeforeApply && (
            <p className="text-xs text-amber-700 flex items-center gap-1.5">
              <AlertTriangle size={14} className="shrink-0" />
              Atenção: todos os professores, turmas, demandas, horários e grades atuais serão substituídos.
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            disabled={isPending}
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={isPending || loading || presets.length === 0}
            onClick={() => void onApply(selectedId, resetBeforeApply)}
            className="flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg disabled:opacity-50"
          >
            {isPending ? <Loader size={15} className="animate-spin" /> : <Database size={15} />}
            {isPending ? "Carregando..." : "Aplicar Base"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
