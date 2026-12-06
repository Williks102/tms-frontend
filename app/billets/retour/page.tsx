'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { usePaymentStatus } from '@/hooks/usePublicTickets';
import { PrintTicketButton } from '@/components/tickets/PrintTicketButton';
import { Button } from '@/components/ui/button';
import { X, Check, Hourglass } from 'lucide-react';

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

// Page de retour après redirection PaiementPro (returnURL, voir
// PaiementProService::initPayment()). La redirection navigateur seule n'est
// pas fiable — elle peut arriver avant que le webhook serveur-à-serveur
// n'ait confirmé le paiement — donc cette page interroge /tickets/online/status
// en boucle (usePaymentStatus) jusqu'à un statut final, plutôt que de faire
// confiance aux paramètres de l'URL de retour.
function BilletsRetourContent() {
  const searchParams = useSearchParams();
  const ref = searchParams.get('ref');
  const { data, error } = usePaymentStatus(ref);
  const [waitedTooLong, setWaitedTooLong] = useState(false);

  useEffect(() => {
    const timeout = setTimeout(() => setWaitedTooLong(true), 90_000);
    return () => clearTimeout(timeout);
  }, []);

  if (!ref) {
    return (
      <Shell>
        <p className="text-destructive text-sm text-center">Référence de paiement manquante.</p>
      </Shell>
    );
  }

  if (error || data?.status === 'unknown') {
    return (
      <Shell>
        <Icon color="red"><X className="w-6 h-6" /></Icon>
        <h1 className="text-lg font-bold text-foreground font-[family-name:var(--font-syne)] mb-1 text-center">
          Paiement introuvable
        </h1>
        <p className="text-sm text-ink-secondary text-center">
          Impossible de retrouver cette tentative de paiement. Si le montant a été débité, contactez-nous avec la référence <span className="font-[family-name:var(--font-mono)]">{ref}</span>.
        </p>
      </Shell>
    );
  }

  if (data?.status === 'cancelled' || data?.status === 'refunded') {
    return (
      <Shell>
        <Icon color="red"><X className="w-6 h-6" /></Icon>
        <h1 className="text-lg font-bold text-foreground font-[family-name:var(--font-syne)] mb-1 text-center">
          Paiement non confirmé
        </h1>
        <p className="text-sm text-ink-secondary text-center mb-6">
          Le paiement n&apos;a pas abouti et la réservation a été libérée. Vous pouvez retenter votre achat.
        </p>
        <Button asChild className="w-full">
          <a href="/billets">Retour à la billetterie</a>
        </Button>
      </Shell>
    );
  }

  if (data?.status === 'paid' || data?.status === 'boarded') {
    const ticket = data.ticket!;
    return (
      <Shell>
        <Icon color="emerald"><Check className="w-6 h-6" /></Icon>
        <h1 className="text-lg font-bold text-foreground font-[family-name:var(--font-syne)] mb-1 text-center">
          Billet confirmé
        </h1>
        <p className="text-sm text-ink-secondary mb-1 text-center">
          Référence <span className="font-[family-name:var(--font-mono)] text-emerald-700">{ticket.reference}</span>
        </p>
        <p className="text-xs text-ink-secondary mb-6 text-center">
          {ticket.departure?.route.name} · {ticket.departure && formatTime(ticket.departure.departure_datetime)}
        </p>
        <PrintTicketButton
          ticket={ticket}
          label="Imprimer / enregistrer mon billet"
          className="w-full rounded-lg h-11 px-4 text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary-hover"
        />
      </Shell>
    );
  }

  // ── En attente de confirmation (webhook pas encore arrivé) ──────────────
  if (waitedTooLong) {
    return (
      <Shell>
        <Icon color="amber"><Hourglass className="w-6 h-6" /></Icon>
        <h1 className="text-lg font-bold text-foreground font-[family-name:var(--font-syne)] mb-1 text-center">
          Confirmation plus longue que prévu
        </h1>
        <p className="text-sm text-ink-secondary text-center">
          Votre paiement est peut-être passé mais la confirmation tarde. Conservez votre référence <span className="font-[family-name:var(--font-mono)] text-foreground">{ref}</span> et consultez <a href="/mes-achats" className="text-primary underline">Mes achats</a> dans quelques minutes.
        </p>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="w-10 h-10 border-2 border-border border-t-primary rounded-full animate-spin mx-auto mb-4" />
      <h1 className="text-lg font-bold text-foreground font-[family-name:var(--font-syne)] mb-1 text-center">
        Confirmation du paiement...
      </h1>
      <p className="text-sm text-ink-secondary text-center">Merci de patienter, ne fermez pas cette page.</p>
    </Shell>
  );
}

export default function BilletsRetourPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <BilletsRetourContent />
    </Suspense>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-card border border-border rounded-2xl p-6 flex flex-col items-center">
        {children}
      </div>
    </div>
  );
}

function Icon({ children, color }: { children: React.ReactNode; color: 'emerald' | 'red' | 'amber' }) {
  const cfg = {
    emerald: 'bg-emerald-50 border-emerald-200 text-emerald-700',
    red:     'bg-red-50 border-red-200 text-red-700',
    amber:   'bg-amber-50 border-amber-200 text-amber-700',
  }[color];

  return (
    <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center mx-auto mb-4 ${cfg}`}>
      {children}
    </div>
  );
}
