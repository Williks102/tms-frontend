'use client';

import { useState } from 'react';
import { useMyTickets, Ticket } from '@/hooks/useTickets';
import { FormSellPhysicalTicket } from '@/components/tickets/TicketForms';
import { PrintTicketButton } from '@/components/tickets/PrintTicketButton';
import { Button } from '@/components/ui/button';
import { Plus, Ticket as TicketIcon } from 'lucide-react';

const STATUS_CFG: Record<string, { label: string; color: string; bg: string; border: string }> = {
  pending:   { label: 'En attente', color: 'text-amber-700',   bg: 'bg-amber-50',   border: 'border-amber-200'  },
  paid:      { label: 'Payé',       color: 'text-primary',     bg: 'bg-primary/10', border: 'border-primary/20' },
  boarded:   { label: 'Embarqué',   color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200'},
  cancelled: { label: 'Annulé',     color: 'text-red-700',     bg: 'bg-red-50',     border: 'border-red-200'    },
  refunded:  { label: 'Remboursé',  color: 'text-ink-secondary', bg: 'bg-slate-100', border: 'border-slate-200'},
};

function formatFCFA(n: number): string {
  return new Intl.NumberFormat('fr-FR').format(Math.round(n)) + ' F';
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CFG[status] || STATUS_CFG.pending;
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border ${cfg.bg} ${cfg.color} ${cfg.border}`}>
      {cfg.label}
    </span>
  );
}

function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse bg-secondary rounded-lg ${className}`} />;
}

function SoldTicketRow({ ticket }: { ticket: Ticket }) {
  return (
    <div className="flex items-center gap-3 p-3 bg-card border border-border rounded-xl">
      <span className="text-sm w-14 flex-shrink-0 text-ink-secondary font-[family-name:var(--font-mono)]">
        {formatTime(ticket.purchased_at)}
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-foreground truncate">{ticket.passenger_name}</p>
        <p className="text-[10px] text-ink-secondary font-[family-name:var(--font-mono)]">
          {ticket.reference} · {ticket.departure?.route.name ?? `Départ #${ticket.departure_id}`}
        </p>
      </div>
      <span className="text-purple-700 font-bold font-[family-name:var(--font-mono)] text-xs flex-shrink-0">
        {formatFCFA(ticket.price_fcfa)}
      </span>
      <StatusBadge status={ticket.status} />
      <PrintTicketButton
        ticket={ticket}
        label="Imprimer"
        className="rounded-lg border border-border bg-transparent hover:bg-secondary px-2.5 py-1.5 text-xs font-semibold text-foreground disabled:opacity-50 flex-shrink-0"
      />
    </div>
  );
}

export default function CaissePage() {
  const [showSellForm, setShowSellForm] = useState(false);
  const { data, isLoading, mutate } = useMyTickets();
  const tickets = data?.data ?? [];

  return (
    <div className="min-h-screen bg-background">
      <header className="h-14 border-b border-border bg-card flex items-center px-4 sm:px-6 gap-4">
        <div className="min-w-0">
          <h1 className="text-sm font-bold text-foreground tracking-widest uppercase font-[family-name:var(--font-syne)]">Ma caisse</h1>
          <p className="text-xs text-ink-secondary truncate hidden sm:block">Mes ventes du jour</p>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <div className="text-center px-3 border-l border-border">
            <p className="text-lg font-bold text-purple-700 font-[family-name:var(--font-syne)]">{data?.summary.count ?? 0}</p>
            <p className="text-[10px] text-ink-secondary uppercase tracking-wider">Billets vendus</p>
          </div>
          <div className="text-center px-3 border-l border-border">
            <p className="text-lg font-bold text-emerald-700 font-[family-name:var(--font-syne)]">
              {data ? formatFCFA(data.summary.revenue_fcfa) : '—'}
            </p>
            <p className="text-[10px] text-ink-secondary uppercase tracking-wider">Recette</p>
          </div>
        </div>
      </header>

      <div className="border-b border-border bg-card p-4">
        <Button size="sm" variant={showSellForm ? 'outline' : 'default'} onClick={() => setShowSellForm(v => !v)}>
          {showSellForm ? 'Annuler' : (<><Plus className="w-3.5 h-3.5" /> Vendre un billet</>)}
        </Button>
        {showSellForm && (
          <div className="mt-3 max-w-2xl">
            <FormSellPhysicalTicket onSuccess={() => { setShowSellForm(false); mutate(); }} />
          </div>
        )}
      </div>

      <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-2">
        <p className="text-[10px] text-ink-secondary uppercase tracking-widest mb-1 font-[family-name:var(--font-syne)]">
          Mes ventes aujourd'hui
        </p>
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16" />)
        ) : tickets.length === 0 ? (
          <div className="text-center py-16">
            <TicketIcon className="w-10 h-10 mx-auto mb-3 text-ink-secondary" strokeWidth={1.5} />
            <p className="text-ink-secondary text-sm font-[family-name:var(--font-syne)]">Aucune vente aujourd'hui</p>
          </div>
        ) : (
          tickets.map(ticket => <SoldTicketRow key={ticket.id} ticket={ticket} />)
        )}
      </div>
    </div>
  );
}
