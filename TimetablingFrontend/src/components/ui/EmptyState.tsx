import type { ComponentType } from "react";

interface EmptyStateProps {
  icon: ComponentType<{ size: number; className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-3">
      <div className="mx-auto w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
        <Icon size={24} />
      </div>
      <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      {description && <p className="text-xs text-slate-500 max-w-md mx-auto">{description}</p>}
      {action && <div className="pt-2 flex justify-center">{action}</div>}
    </div>
  );
}
