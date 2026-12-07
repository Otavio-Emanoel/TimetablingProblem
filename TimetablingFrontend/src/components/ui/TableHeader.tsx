interface TableHeaderProps {
  cols: string[];
  includeActions?: boolean;
}

export function TableHeader({ cols, includeActions = true }: TableHeaderProps) {
  return (
    <thead className="bg-slate-50 border-b border-slate-200">
      <tr>
        {cols.map((c) => (
          <th
            key={c}
            scope="col"
            className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider bg-slate-50"
          >
            {c}
          </th>
        ))}
        {includeActions && (
          <th
            scope="col"
            className="px-6 py-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wider bg-slate-50"
          >
            Ações
          </th>
        )}
      </tr>
    </thead>
  );
}
