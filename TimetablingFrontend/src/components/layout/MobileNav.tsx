"use client";

import { useState } from "react";
import { Calendar, Loader, Menu, Play, X } from "lucide-react";
import { NAV_ITEMS, type TabId } from "./navItems";

interface MobileNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onOpenSolver: () => void;
  solverRunning: boolean;
  backendOnline: boolean;
}

export function MobileNav({
  activeTab,
  onSelectTab,
  onOpenSolver,
  solverRunning,
  backendOnline,
}: MobileNavProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleSelect = (tab: TabId) => {
    onSelectTab(tab);
    setDrawerOpen(false);
  };

  return (
    <div className="no-print md:hidden bg-slate-900 text-white border-b border-slate-800">
      <div className="px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            aria-label={drawerOpen ? "Fechar menu de navegação" : "Abrir menu de navegação"}
            aria-expanded={drawerOpen}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            {drawerOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
          <div className="bg-indigo-600 p-1.5 rounded-lg">
            <Calendar size={16} />
          </div>
          <span className="font-bold text-sm">EtecFlow</span>
          <span
            className={`w-2 h-2 rounded-full ${backendOnline ? "bg-emerald-400" : "bg-red-400"}`}
            title={backendOnline ? "Backend online" : "Backend offline"}
          />
        </div>

        <button
          type="button"
          onClick={onOpenSolver}
          disabled={solverRunning || !backendOnline}
          className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
        >
          {solverRunning ? <Loader size={14} className="animate-spin" /> : <Play size={14} />}
          {solverRunning ? "Rodando..." : "Rodar Solver"}
        </button>
      </div>

      {drawerOpen && (
        <nav
          aria-label="Menu mobile"
          className="px-3 pb-3 pt-1 border-t border-slate-800 grid grid-cols-2 gap-1.5 bg-slate-900"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-left transition-colors ${
                  isActive
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-800/70 text-slate-300 hover:bg-slate-800"
                }`}
              >
                <Icon size={14} /> {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}
