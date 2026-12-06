'use client';

import { useState } from 'react';
import { useActivityLog } from '@/hooks/useAudit';
import {
  User, Bus, Ticket, Wallet, Receipt, Zap, Calendar, TriangleAlert,
  FileText, Package, Circle, type LucideIcon,
} from 'lucide-react';

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function Sk({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse bg-secondary rounded-lg ${className}`} />;
}

const ACTION_ICON: Record<string, LucideIcon> = {
  employee: User, departure: Bus, ticket: Ticket, cash_voucher: Wallet,
  payslip: Receipt, incident: Zap, leave: Calendar, disciplinary: TriangleAlert,
  driver_document: FileText, vehicle_document: FileText, parcel: Package,
};

function iconFor(action: string): LucideIcon {
  const prefix = action.split('.')[0];
  return ACTION_ICON[prefix] ?? Circle;
}

export default function AuditPage() {
  const [action, setAction] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const params: Record<string, string> = {};
  if (action) params.action = action;
  if (from) params.from = from;
  if (to) params.to = to;

  const { data, isLoading } = useActivityLog(params);
  const logs = data?.data ?? [];

  return (
    <div className="min-h-screen bg-background">
      <header className="h-14 border-b border-border bg-card flex items-center px-4 sm:px-6">
        <div className="min-w-0">
          <h1 className="text-sm font-bold text-foreground tracking-widest uppercase font-[family-name:var(--font-syne)]">Piste d&apos;audit</h1>
          <p className="text-xs text-ink-secondary truncate hidden sm:block">Historique des actions sensibles de l&apos;application</p>
        </div>
      </header>

      <div className="p-6 space-y-4">
        <div className="flex flex-wrap gap-2">
          <input
            type="text" placeholder="Filtrer par action (ex: ticket.cancelled)"
            value={action} onChange={(e) => setAction(e.target.value)}
            className="input text-xs py-2 min-w-[220px]"
          />
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)}
            className="input text-xs py-2 w-auto" />
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)}
            className="input text-xs py-2 w-auto" />
        </div>

        {isLoading ? (
          <div className="space-y-2">{Array.from({ length: 8 }).map((_, i) => <Sk key={i} className="h-14" />)}</div>
        ) : !logs.length ? (
          <p className="text-ink-secondary text-sm text-center py-12">Aucune action enregistrée</p>
        ) : (
          <div className="space-y-2">
            {logs.map((log) => {
              const Icon = iconFor(log.action);
              return (
                <div key={log.id} className="flex items-start gap-3 p-3 rounded-lg bg-card border border-border">
                  <Icon className="w-4 h-4 flex-shrink-0 mt-0.5 text-ink-secondary" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-mono text-primary">{log.action}</p>
                      <p className="text-[10px] text-ink-secondary flex-shrink-0">{formatDateTime(log.created_at)}</p>
                    </div>
                    <p className="text-xs text-foreground mt-0.5">{log.description}</p>
                    <p className="text-[11px] text-ink-secondary mt-0.5">{log.user?.name ?? 'Système'}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
