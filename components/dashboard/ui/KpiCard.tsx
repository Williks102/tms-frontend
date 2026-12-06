
interface KpiCardProps {
  label:     string;
  value:     number | string;
  unit?:     string;
  icon:      React.ReactNode;
  color:     string;      // Tailwind color name: blue, green, orange, red...
  trend?:    string;
  className?: string;
}

const colorMap: Record<string, { text: string; bg: string }> = {
  blue:   { text: 'text-blue-700',    bg: 'bg-blue-50'    },
  green:  { text: 'text-emerald-700', bg: 'bg-emerald-50' },
  orange: { text: 'text-orange-700',  bg: 'bg-orange-50'  },
  red:    { text: 'text-red-700',     bg: 'bg-red-50'     },
  purple: { text: 'text-purple-700',  bg: 'bg-purple-50'  },
  yellow: { text: 'text-yellow-700',  bg: 'bg-yellow-50'  },
};

export function KpiCard({ label, value, unit, icon, color, trend, className = '' }: KpiCardProps) {
  const c = colorMap[color] || colorMap.blue;

  return (
    <div className={`
      bg-card border border-border
      rounded-xl p-4 shadow-sm ${className}
    `}>
      <div className="flex items-start justify-between mb-3">
        <span className="text-[10px] text-ink-secondary uppercase tracking-widest font-[family-name:var(--font-syne)]">
          {label}
        </span>
        <span className="text-lg [&_svg]:w-4 [&_svg]:h-4">{icon}</span>
      </div>
      <div className="flex items-end gap-1.5">
        <span className={`text-3xl font-bold ${c.text} font-[family-name:var(--font-syne)]`}>
          {value}
        </span>
        {unit && <span className="text-ink-secondary text-xs mb-1">{unit}</span>}
      </div>
      {trend && (
        <p className="text-xs text-ink-secondary mt-1.5">{trend}</p>
      )}
    </div>
  );
}


// components/dashboard/AlertBadge.tsx
interface AlertBadgeProps {
  severity: 'critical' | 'warning' | 'info';
  children: React.ReactNode;
}

export function AlertBadge({ severity, children }: AlertBadgeProps) {
  const cfg = {
    critical: 'bg-red-50 text-red-700 border-red-200',
    warning:  'bg-orange-50 text-orange-700 border-orange-200',
    info:     'bg-blue-50 text-blue-700 border-blue-200',
  }[severity];

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border uppercase tracking-wider ${cfg}`}>
      {children}
    </span>
  );
}
