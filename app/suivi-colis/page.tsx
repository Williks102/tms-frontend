'use client';

import { useState } from 'react';
import { useTrackParcel } from '@/hooks/useColis';
import { APP_FULL_NAME } from '@/lib/branding';
import { Button } from '@/components/ui/button';
import { ArrowRight } from 'lucide-react';

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

const STATUS_CFG: Record<string, { label: string; color: string; bg: string; border: string }> = {
  enregistre: { label: 'Enregistré — en attente de transport', color: 'text-ink-secondary', bg: 'bg-slate-100',  border: 'border-slate-200'  },
  arrive:     { label: 'Arrivé — prêt pour le retrait',        color: 'text-amber-700',     bg: 'bg-amber-50',   border: 'border-amber-200'  },
  retire:     { label: 'Retiré par le destinataire',           color: 'text-emerald-700',   bg: 'bg-emerald-50', border: 'border-emerald-200'},
  retourne:   { label: 'Retourné — non réclamé',               color: 'text-orange-700',    bg: 'bg-orange-50',  border: 'border-orange-200' },
  perdu:      { label: 'Signalé perdu',                        color: 'text-red-700',       bg: 'bg-red-50',     border: 'border-red-200'    },
  annule:     { label: 'Annulé',                                color: 'text-ink-secondary', bg: 'bg-slate-100',  border: 'border-slate-200'  },
};

const CATEGORY_LABEL: Record<string, string> = {
  standard: 'Standard', fragile: 'Fragile', perissable: 'Périssable', liquide: 'Liquide',
};

export default function SuiviColisPage() {
  const [input, setInput] = useState('');
  const [trackingNumber, setTrackingNumber] = useState<string | null>(null);
  const { data, error, isLoading } = useTrackParcel(trackingNumber);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = input.trim().toUpperCase();
    if (value) setTrackingNumber(value);
  };

  const parcel = data?.parcel;
  const cfg = parcel ? STATUS_CFG[parcel.status] : null;

  const steps = parcel ? [
    { label: 'Enregistré', at: parcel.registered_at },
    { label: 'Arrivé',     at: parcel.arrived_at },
    { label: parcel.status === 'retourne' ? 'Retourné' : 'Retiré', at: parcel.released_at ?? parcel.returned_at },
  ] : [];

  return (
    <div className="min-h-screen bg-background p-4 sm:p-6 flex flex-col items-center">
      <div className="w-full max-w-md mt-10">
        <div className="text-center mb-8">
          <p className="text-xs font-black text-foreground tracking-widest uppercase font-[family-name:var(--font-syne)]">{APP_FULL_NAME}</p>
          <h1 className="text-xl font-bold text-foreground mt-2 font-[family-name:var(--font-syne)]">Suivi de colis</h1>
          <p className="text-xs text-ink-secondary mt-1">Entrez votre numéro de suivi pour connaître le statut de votre envoi</p>
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2 mb-6">
          <input
            autoFocus
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="COL-2026-000123"
            className="input flex-1"
          />
          <Button type="submit" disabled={!input.trim()}>
            Suivre
          </Button>
        </form>

        {isLoading && <p className="text-xs text-ink-secondary text-center">Recherche...</p>}
        {error && trackingNumber && (
          <p className="text-xs text-red-700 text-center">Aucun colis trouvé avec ce numéro de suivi.</p>
        )}

        {parcel && cfg && (
          <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-mono font-bold text-primary">{parcel.tracking_number}</p>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${cfg.bg} ${cfg.color} ${cfg.border}`}>{cfg.label}</span>
            </div>

            {parcel.route && (
              <p className="text-sm text-foreground flex items-center gap-1.5">
                {parcel.route.origin_city} <ArrowRight className="w-3 h-3 text-ink-secondary flex-shrink-0" /> {parcel.route.destination_city}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-border">
              <div>
                <p className="text-ink-secondary text-[10px] uppercase tracking-wider mb-0.5">Expéditeur</p>
                <p className="text-foreground">{parcel.sender_name}</p>
              </div>
              <div>
                <p className="text-ink-secondary text-[10px] uppercase tracking-wider mb-0.5">Destinataire</p>
                <p className="text-foreground">{parcel.recipient_name}</p>
                {parcel.recipient_phone_masked && <p className="text-ink-secondary font-[family-name:var(--font-mono)]">{parcel.recipient_phone_masked}</p>}
              </div>
              <div>
                <p className="text-ink-secondary text-[10px] uppercase tracking-wider mb-0.5">Catégorie</p>
                <p className="text-foreground">{CATEGORY_LABEL[parcel.category]}</p>
              </div>
            </div>

            <div className="pt-2 border-t border-border space-y-2">
              {steps.filter(s => s.at).map(s => (
                <div key={s.label} className="flex items-center justify-between text-xs">
                  <span className="text-ink-secondary">{s.label}</span>
                  <span className="text-ink-secondary font-[family-name:var(--font-mono)]">{formatDateTime(s.at as string)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
