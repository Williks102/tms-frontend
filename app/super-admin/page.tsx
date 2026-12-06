'use client';

// app/super-admin/page.tsx — voir CLAUDE.md § Revente SaaS. Réservé au rôle
// super_admin (voir lib/pageAccess.ts) — jamais assignable via la création
// de personnel, jamais seedé pour un client (voir tms:create-super-admin).
import { useState } from 'react';
import { useBillingReport, useSubscriptionStatus, useTiers, updateSubscription } from '@/hooks/useSuperAdmin';
import { Button } from '@/components/ui/button';

function formatFCFA(n: number): string {
  return new Intl.NumberFormat('fr-FR').format(Math.round(n)) + ' FCFA';
}

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
      <p className="text-[10px] text-ink-secondary uppercase tracking-widest font-[family-name:var(--font-syne)]">{title}</p>
      {children}
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-ink-secondary">{label}</span>
      <span className="text-foreground font-[family-name:var(--font-mono)]">{value}</span>
    </div>
  );
}

export default function SuperAdminPage() {
  const [month, setMonth] = useState('');
  const { data: subData, isLoading: subLoading, mutate: mutateSub } = useSubscriptionStatus();
  const { data: reportData, isLoading: reportLoading } = useBillingReport(month || undefined);
  const { data: tiersData } = useTiers();

  const [note, setNote] = useState('');
  const [paidUntil, setPaidUntil] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const subscription = subData?.data;
  const report        = reportData?.data;
  const tiers          = tiersData?.data;

  const handleSetStatus = async (status: 'active' | 'suspended') => {
    setSaving(true);
    setError(null);
    try {
      await updateSubscription({ status, paid_until: paidUntil || null, note: note || null });
      setNote('');
      setPaidUntil('');
      await mutateSub();
    } catch (e) {
      setError((e as Error).message || 'Une erreur est survenue');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="h-14 border-b border-border bg-card flex items-center px-4 sm:px-6">
        <div className="min-w-0">
          <h1 className="text-sm font-bold text-foreground tracking-widest uppercase font-[family-name:var(--font-syne)]">Super Admin</h1>
          <p className="text-xs text-ink-secondary truncate hidden sm:block">Abonnement et facturation de ce déploiement — usage interne uniquement</p>
        </div>
      </header>

      <div className="p-6 space-y-6 max-w-3xl">

        {/* Statut d'abonnement */}
        <Card title="Statut d'abonnement">
          {subLoading ? (
            <p className="text-xs text-ink-secondary">Chargement...</p>
          ) : subscription ? (
            <>
              <div className="flex items-center gap-3">
                <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${
                  subscription.status === 'active'
                    ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                    : 'text-red-700 bg-red-50 border-red-200'
                }`}>
                  {subscription.status === 'active' ? 'Actif' : 'Suspendu'}
                </span>
              </div>
              <Row label="Payé jusqu'au" value={formatDate(subscription.paid_until)} />
              <Row label="Note" value={subscription.note ?? '—'} />

              {subscription.status === 'suspended' && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                  Le back-office est actuellement bloqué pour tout le personnel de ce client. Les pages publiques (billets, suivi colis, écran de gare) restent actives.
                </p>
              )}

              <div className="pt-3 border-t border-border space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] text-ink-secondary uppercase tracking-wider">Payé jusqu&apos;au (optionnel)</label>
                    <input type="date" value={paidUntil} onChange={(e) => setPaidUntil(e.target.value)}
                      className="input mt-1 text-xs py-2" />
                  </div>
                  <div>
                    <label className="text-[10px] text-ink-secondary uppercase tracking-wider">Note (optionnel)</label>
                    <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex: Payé Mobile Money le 20/07"
                      className="input mt-1 text-xs py-2" />
                  </div>
                </div>

                {error && <p className="text-xs text-red-700">{error}</p>}

                <div className="flex gap-2">
                  <Button size="sm" onClick={() => handleSetStatus('active')} disabled={saving}>
                    Activer
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleSetStatus('suspended')} disabled={saving}>
                    Suspendre
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <p className="text-xs text-red-700">Impossible de charger le statut.</p>
          )}
        </Card>

        {/* Rapport de facturation */}
        <Card title="Rapport de facturation">
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)}
            className="input text-xs py-2 w-auto" />

          {reportLoading ? (
            <p className="text-xs text-ink-secondary">Chargement...</p>
          ) : report ? (
            <div className="space-y-2 pt-2">
              <p className="text-xs text-ink-secondary uppercase tracking-wider">{report.month_label}</p>
              <Row label="Taille de flotte" value={`${report.fleet_size} véhicule(s)`} />
              <Row label="Palier" value={report.tier.label} />
              <Row label="Abonnement mensuel" value={formatFCFA(report.tier.monthly_fcfa)} />
              <div className="pt-2 border-t border-border space-y-2">
                <Row label="Billets en ligne vendus" value={report.online_tickets_count} />
                <Row label="Volume billets en ligne" value={formatFCFA(report.online_volume_fcfa)} />
                <Row label={`Commission (${report.commission_per_ticket_fcfa} FCFA/billet)`} value={formatFCFA(report.commission_fcfa)} />
              </div>
              <div className="pt-2 border-t border-border">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-foreground">Total à facturer</span>
                  <span className="text-lg font-bold text-emerald-700 font-[family-name:var(--font-mono)]">{formatFCFA(report.total_fcfa)}</span>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-red-700">Impossible de charger le rapport.</p>
          )}
        </Card>

        {/* Grille tarifaire (référence) */}
        {tiers && (
          <Card title="Grille tarifaire (illustrative, non validée)">
            {tiers.tiers.map((t) => (
              <Row key={t.label} label={t.label} value={formatFCFA(t.monthly_fcfa)} />
            ))}
            <Row label="Commission billets en ligne" value={`${tiers.commission_per_ticket_fcfa} FCFA/billet`} />
            <Row label="Frais de mise en place" value={`~${tiers.setup_fee_range_fcfa} FCFA`} />
          </Card>
        )}
      </div>
    </div>
  );
}
