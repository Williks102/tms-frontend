'use client';

import { useState } from 'react';
import { useParcels, useParcelDetail, Parcel } from '@/hooks/useColis';
import {
  FormRegisterParcel, FormReleaseParcel, FormCancelParcel, FormParcelException, FormAssignDeparture,
} from '@/components/colis/ColisForms';
import { PrintParcelReceiptButton } from '@/components/colis/PrintParcelReceiptButton';
import { TicketScanner } from '@/components/tickets/TicketScanner';
import { apiFetch } from '@/lib/api';
import { usePermissions } from '@/lib/permissions';
import { Button } from '@/components/ui/button';
import { FormDialog } from '@/components/ui/dialog';
import { Plus, Camera, X, ChevronLeft } from 'lucide-react';

function formatFCFA(n: number): string {
  return new Intl.NumberFormat('fr-FR').format(Math.round(n)) + ' FCFA';
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

const STATUS_CFG: Record<string, { label: string; color: string; bg: string; border: string }> = {
  a_affecter: { label: 'À affecter',  color: 'text-sky-700',      bg: 'bg-sky-50',      border: 'border-sky-200'     },
  enregistre: { label: 'Enregistré', color: 'text-ink-secondary', bg: 'bg-secondary',   border: 'border-border'      },
  arrive:     { label: 'Arrivé',     color: 'text-amber-700',     bg: 'bg-amber-50',    border: 'border-amber-200'   },
  retire:     { label: 'Retiré',     color: 'text-emerald-700',   bg: 'bg-emerald-50',  border: 'border-emerald-200' },
  retourne:   { label: 'Retourné',   color: 'text-orange-700',    bg: 'bg-orange-50',   border: 'border-orange-200'  },
  perdu:      { label: 'Perdu',      color: 'text-red-700',       bg: 'bg-red-50',      border: 'border-red-200'     },
  annule:     { label: 'Annulé',     color: 'text-ink-secondary', bg: 'bg-secondary',   border: 'border-border'      },
};

function Sk({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse bg-secondary rounded-lg ${className}`} />;
}

function ParcelDetail({ parcelId, canManage, isManager, onClose, onChanged }: {
  parcelId: number; canManage: boolean; isManager: boolean; onClose: () => void; onChanged: () => void;
}) {
  const { data, isLoading, mutate } = useParcelDetail(parcelId);
  const [action, setAction] = useState<'assign' | 'release' | 'cancel' | 'exception' | 'scan-quick' | null>(null);
  const [scanBusy, setScanBusy] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);

  if (isLoading) return <div className="p-6 space-y-3"><Sk className="h-24" /><Sk className="h-48" /></div>;
  if (!data) return null;
  const parcel = data.parcel;
  const cfg = STATUS_CFG[parcel.status];
  const route = parcel.route ?? parcel.departure?.route;

  const refresh = () => { setAction(null); mutate(); onChanged(); };

  const handleScanArrival = async (trackingNumber: string) => {
    if (scanBusy) return;
    setScanBusy(true);
    setScanMessage(null);
    try {
      await apiFetch('/colis/scan-arrival', { method: 'POST', body: JSON.stringify({ tracking_number: trackingNumber }) } as RequestInit);
      setScanMessage('Colis marqué arrivé');
      refresh();
    } catch (err: any) {
      setScanMessage(err.message || 'Erreur de scan');
    } finally {
      setScanBusy(false);
    }
  };

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-mono text-primary">{parcel.tracking_number}</p>
          <h3 className="text-lg font-bold text-foreground font-[family-name:var(--font-syne)]">{parcel.sender_name} → {parcel.recipient_name}</h3>
          <p className="text-xs text-ink-secondary mt-1">{route ? `${route.origin_city} → ${route.destination_city}` : '—'}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${cfg.bg} ${cfg.color} ${cfg.border}`}>{cfg.label}</span>
          <Button size="sm" variant="ghost" onClick={onClose}>
            <X className="w-3.5 h-3.5" /> Fermer
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs bg-secondary/60 border border-border rounded-xl p-4">
        {[
          { label: 'Catégorie', value: parcel.category },
          { label: 'Poids', value: `${parcel.weight_kg} kg` },
          { label: 'Valeur déclarée', value: formatFCFA(parcel.declared_value_fcfa) },
          { label: 'Total à payer', value: formatFCFA(parcel.total_fee_fcfa) },
          { label: 'Paiement', value: parcel.payment_responsibility === 'expediteur' ? 'Port payé' : 'Port dû' },
          { label: 'Statut paiement', value: parcel.payment_status === 'paid' ? 'Payé' : 'En attente' },
          { label: 'Enregistré le', value: formatDateTime(parcel.registered_at) },
          { label: 'Arrivé le', value: parcel.arrived_at ? formatDateTime(parcel.arrived_at) : '—' },
        ].map(item => (
          <div key={item.label}>
            <p className="text-ink-secondary text-[10px] uppercase tracking-wider mb-0.5">{item.label}</p>
            <p className="text-foreground">{item.value}</p>
          </div>
        ))}
      </div>

      {parcel.exception_reason && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <p className="text-[10px] text-red-700 uppercase tracking-widest mb-2 font-[family-name:var(--font-syne)]">Motif</p>
          <p className="text-sm text-foreground">{parcel.exception_reason}</p>
        </div>
      )}

      {canManage && (
        <div className="flex flex-wrap gap-2">
          {parcel.status === 'a_affecter' && (
            <Button size="sm" variant={action === 'assign' ? 'default' : 'outline'} onClick={() => setAction(action === 'assign' ? null : 'assign')}>
              Affecter un départ
            </Button>
          )}
          {parcel.status === 'enregistre' && (
            <Button size="sm" onClick={() => handleScanArrival(parcel.tracking_number)} disabled={scanBusy}>
              {scanBusy ? 'Scan...' : 'Marquer arrivé'}
            </Button>
          )}
          {parcel.status === 'arrive' && (
            <Button size="sm" variant={action === 'release' ? 'default' : 'outline'} onClick={() => setAction(action === 'release' ? null : 'release')}>
              Remettre le colis
            </Button>
          )}
          {['a_affecter', 'enregistre'].includes(parcel.status) && (
            <Button size="sm" variant={action === 'cancel' ? 'destructive' : 'outline'} onClick={() => setAction(action === 'cancel' ? null : 'cancel')}>
              Annuler
            </Button>
          )}
          {isManager && ['enregistre', 'arrive'].includes(parcel.status) && (
            <Button size="sm" variant={action === 'exception' ? 'default' : 'outline'} onClick={() => setAction(action === 'exception' ? null : 'exception')}>
              Perdu / retourné
            </Button>
          )}
        </div>
      )}
      {scanMessage && <p className="text-xs text-ink-secondary">{scanMessage}</p>}

      {action === 'assign' && (
        <div className="bg-secondary/60 border border-border rounded-xl p-4">
          <FormAssignDeparture parcel={parcel} onSuccess={refresh} />
        </div>
      )}
      {action === 'release' && (
        <div className="bg-secondary/60 border border-border rounded-xl p-4">
          <FormReleaseParcel parcel={parcel} onSuccess={refresh} />
        </div>
      )}
      {action === 'cancel' && (
        <div className="bg-secondary/60 border border-border rounded-xl p-4">
          <FormCancelParcel parcel={parcel} onSuccess={refresh} />
        </div>
      )}
      {action === 'exception' && (
        <div className="bg-secondary/60 border border-border rounded-xl p-4">
          <FormParcelException parcel={parcel} onSuccess={refresh} />
        </div>
      )}

      {(parcel.status === 'enregistre' || parcel.status === 'arrive') && (
        <PrintParcelReceiptButton parcel={parcel} />
      )}
    </div>
  );
}

export default function ColisPage() {
  const { role, can } = usePermissions();
  const canManage = can('colisWrite');
  const isManager = role === 'manager';

  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<number | null>(null);
  const [mobileShowList, setMobileShowList] = useState(true);
  const [showRegister, setShowRegister] = useState(false);
  const [showScan, setShowScan] = useState(false);

  const params: Record<string, string> = {};
  if (statusFilter) params.status = statusFilter;
  if (search) params.search = search;

  const { data, isLoading, mutate } = useParcels(params);
  const parcels = data?.data ?? [];

  return (
    <div className="min-h-screen bg-background">
      <header className="h-14 border-b border-border bg-card flex items-center px-4 sm:px-6">
        <div className="min-w-0">
          <h1 className="text-sm font-bold text-foreground tracking-widest uppercase font-[family-name:var(--font-syne)]">Colis</h1>
          <p className="text-xs text-ink-secondary truncate hidden sm:block">Service courrier — enregistrement, arrivée, retrait</p>
        </div>
      </header>

      <div className="flex flex-col lg:flex-row lg:h-[calc(100vh-3.5rem)]">
        <div className={`${mobileShowList ? 'flex' : 'hidden'} lg:flex flex-col w-full lg:w-96 flex-shrink-0 border-r border-border`}>
          <div className="p-4 border-b border-border space-y-2">
            {canManage && (
              <div className="flex flex-wrap gap-2 mb-2">
                <Button size="sm" onClick={() => setShowRegister(true)}>
                  <Plus className="w-3.5 h-3.5" /> Enregistrer un colis
                </Button>
                <Button size="sm" variant="outline" onClick={() => setShowScan(true)}>
                  <Camera className="w-3.5 h-3.5" /> Scanner un colis
                </Button>
              </div>
            )}
            <input type="text" placeholder="Rechercher (n° suivi, nom)..." value={search} onChange={e => setSearch(e.target.value)}
              className="input text-xs" />
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
              className="input text-xs">
              <option value="">Tous les statuts</option>
              {Object.entries(STATUS_CFG).map(([value, cfg]) => <option key={value} value={value}>{cfg.label}</option>)}
            </select>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {isLoading
              ? Array.from({ length: 6 }).map((_, i) => <Sk key={i} className="h-16" />)
              : parcels.map((p: Parcel) => {
                const cfg = STATUS_CFG[p.status];
                return (
                  <button key={p.id} onClick={() => { setSelected(p.id); setMobileShowList(false); }}
                    className={`w-full text-left p-3 rounded-xl border transition-all
                      ${selected === p.id ? 'bg-primary/10 border-primary/30' : 'bg-card border-border hover:bg-secondary'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-mono font-bold text-primary">{p.tracking_number}</p>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${cfg.bg} ${cfg.color} ${cfg.border}`}>{cfg.label}</span>
                    </div>
                    <p className="text-xs text-foreground mt-1 truncate">{p.sender_name} → {p.recipient_name}</p>
                    <p className="text-[11px] text-ink-secondary mt-0.5">{formatFCFA(p.total_fee_fcfa)}</p>
                  </button>
                );
              })
            }
            {!isLoading && !parcels.length && <p className="text-ink-secondary text-xs text-center py-8">Aucun colis</p>}
          </div>
        </div>

        <div className={`${mobileShowList ? 'hidden' : 'block'} lg:block flex-1 overflow-y-auto`}>
          <button onClick={() => setMobileShowList(true)}
            className="lg:hidden w-full flex items-center gap-1.5 px-4 py-2.5 border-b border-border bg-card text-xs text-ink-secondary hover:text-foreground">
            <ChevronLeft className="w-3.5 h-3.5" /> Retour à la liste
          </button>
          {selected ? (
            <ParcelDetail parcelId={selected} canManage={canManage} isManager={isManager}
              onClose={() => { setSelected(null); setMobileShowList(true); }} onChanged={() => mutate()} />
          ) : (
            <div className="flex items-center justify-center h-full">
              <p className="text-ink-secondary text-sm">Sélectionner un colis</p>
            </div>
          )}
        </div>
      </div>

      <FormDialog open={showRegister} onOpenChange={setShowRegister} title="Enregistrer un colis">
        <FormRegisterParcel onSuccess={() => { mutate(); }} />
      </FormDialog>

      <FormDialog open={showScan} onOpenChange={setShowScan} title="Scanner un colis" description="Marque le colis comme arrivé">
        <ScanArrivalModalBody onScanned={() => { setShowScan(false); mutate(); }} />
      </FormDialog>
    </div>
  );
}

function ScanArrivalModalBody({ onScanned }: { onScanned: () => void }) {
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleDetect = async (trackingNumber: string) => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const result = await apiFetch<{ parcel: Parcel }>('/colis/scan-arrival', {
        method: 'POST',
        body: JSON.stringify({ tracking_number: trackingNumber }),
      } as RequestInit);
      setMessage(`Colis ${result.parcel.tracking_number} marqué arrivé`);
      onScanned();
    } catch (err: any) {
      setMessage(err.message || 'Erreur de scan');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      {message && <p className="text-xs text-emerald-700">{message}</p>}
      <TicketScanner onDetect={handleDetect} disabled={busy} placeholder="Numéro de suivi du colis (douchette ou saisie manuelle)" />
    </div>
  );
}
