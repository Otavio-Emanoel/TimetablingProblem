import type { ComponentType } from "react";

interface ActionButtonProps {
  onClick: () => void;
  label: string;
  icon: ComponentType<{ size: number; className?: string }>;
  variant?: "primary" | "secondary" | "danger";
  disabled?: boolean;
  loading?: boolean;
}

const STYLES: Record<NonNullable<ActionButtonProps["variant"]>, string> = {
  primary: "bg-slate-900 hover:bg-slate-800 text-white",
  secondary: "bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200",
  danger: "bg-red-50 hover:bg-red-100 text-red-700 border border-red-200",
};

export function ActionButton({
  onClick,
  label,
  icon: Icon,
  variant = "primary",
  disabled = false,
  loading = false,
}: ActionButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed ${STYLES[variant]}`}
    >
      <Icon size={16} className={loading ? "animate-spin" : undefined} /> {label}
    </button>
  );
}
