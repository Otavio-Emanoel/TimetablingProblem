"use client";

import { Calendar, Loader, Play } from "lucide-react";
import { NAV_ITEMS, type TabId } from "./navItems";

interface SidebarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onOpenSolver: () => void;
  solverRunning: boolean;
  backendOnline: boolean;
}

const GROUPS = ["Visão & Grades", "Cadastros", "Regras"] as const;

export function Sidebar({
  activeTab,
  onSelectTab,
  onOpenSolver,
  solverRunning,
  backendOnline,
}: SidebarProps) {
  return (
    <aside className="no-print w-64 bg-slate-900 text-slate-300 flex flex-col shrink-0 hidden md:flex">
      <div className="p-6 flex items-center justify-between border-b border-slate-800">
        <div className="flex items-center gap-3 text-white">
          <div className="bg-indigo-600 p-2 rounded-lg">
            <Calendar size={20} />
          </div>
          <div>
            <h1 className="font-bold text-lg leading-none">EtecFlow</h1>
            <span className="text-[11px] text-slate-400">Alocação Inteligente</span>
          </div>
        </div>
        <span
          title={backendOnline ? "Backend conectado" : "Backend desconectado"}
          className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
            backendOnline
              ? "bg-emerald-950 text-emerald-300 border border-emerald-800"
              : "bg-red-950 text-red-300 border border-red-800"
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${backendOnline ? "bg-emerald-400" : "bg-red-400"}`}
          />
          {backendOnline ? "Online" : "Offline"}
        </span>
      </div>

      <nav aria-label="Navegação principal" className="flex-1 p-4 space-y-4 overflow-y-auto">
        {GROUPS.map((group) => (
          <div key={group} className="space-y-1">
            <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              {group}
            </p>
            {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? "page" : undefined}
                  className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? "bg-indigo-600 text-white shadow-md shadow-indigo-900/20"
                      : "hover:bg-slate-800 hover:text-white text-slate-400"
                  }`}
                >
                  <Icon size={17} /> {item.label}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-slate-800">
        <button
          type="button"
          onClick={onOpenSolver}
          disabled={solverRunning || !backendOnline}
          className="w-full py-2.5 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white font-semibold rounded-xl shadow-lg shadow-indigo-950/50 flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {solverRunning ? <Loader size={18} className="animate-spin" /> : <Play size={18} />}
          {solverRunning ? "Executando Solver..." : "Rodar Solver"}
        </button>
      </div>
    </aside>
  );
}
