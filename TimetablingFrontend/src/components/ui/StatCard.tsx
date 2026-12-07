import type { ComponentType } from "react";

interface StatCardProps {
  title: string;
  value: number | string;
  subtitle?: string;
  icon: ComponentType<{ size: number }>;
  color: string;
}

export function StatCard({ title, value, subtitle, icon: Icon, color }: StatCardProps) {
  return (
    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
      <div className={`p-3 rounded-lg ${color} text-white shrink-0`}>
        <Icon size={24} />
      </div>
      <div className="min-w-0">
        <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider truncate">
          {title}
        </p>
        <h3 className="text-2xl font-bold text-slate-800">{value}</h3>
        {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
      </div>
    </div>
  );
}
