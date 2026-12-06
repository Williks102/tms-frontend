'use client';

import { useState } from 'react';
import { useFreightClients, useFreightShipments, useFreightShipmentDetail, useFreightPricingSettings, FreightShipment } from '@/hooks/useFret';
import {
  FormCreateFreightClient, FormCreateShipment, FormAssignShipment,
  FormUpdateShipmentStatus, FormCancelShipment, FormMarkPaid, FormUpdatePricingSettings,
} from '@/components/fret/FretForms';
import { PrintFreightInvoiceButton } from '@/components/fret/PrintFreightInvoiceButton';
import { usePermissions } from '@/lib/permissions';
import { Button } from '@/components/ui/button';
import { FormDialog } from '@/components/ui/dialog';
import { Plus, ArrowRight, ChevronLeft, Settings, X } from 'lucide-react';

function formatFCFA(n: number): string {
  return new Intl.NumberFormat('fr-FR').format(Math.round(n)) + ' FCFA';
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

// ── Statuts — fonds/bordures pastel + texte -700 (contraste AA sur fond clair ;
// les teintes -400/-500 d'origine étaient calibrées pour un fond sombre et
// tombent sous le seuil 4,5:1 sur blanc). "assigned" passe de bleu littéral à
// sky : le bleu de marque est réservé aux actions primaires/sélection. ──
const STATUS_CFG: Record<string, { label: string; color: string; bg: string; border: string }> = {
  pending:     { label: 'En attente',  color: 'text-ink-secondary', bg: 'bg-secondary',   border: 'border-border'       },
  assigned:    { label: 'Affecté',     color: 'text-sky-700',       bg: 'bg-sky-50',       border: 'border-sky-200'     },
  in_transit:  { label: 'En route',    color: 'text-amber-700',     bg: 'bg-amber-50',     border: 'border-amber-200'   },
  delivered:   { label: 'Livré',       color: 'text-emerald-700',   bg: 'bg-emerald-50',   border: 'border-emerald-200' },
  cancelled:   { label: 'Annulé',      color: 'text-red-700',       bg: 'bg-red-50',       border: 'border-red-200'     },
};

const PAYMENT_CFG: Record<string, string> = {
  pending:  'Non facturé',
  invoiced: 'Facturé — en attente de règlement',
  paid:     'Encaissé',
};

function Sk({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse bg-secondary rounded-lg ${className}`} />;
}

function ShipmentDetail({ shipmentId, canManage, onClose, onChanged }: {
  shipmentId: number; canManage: boolean; onClose: () => void; onChanged: () => void;
}) {
  const { data, isLoading, mutate } = useFreightShipmentDetail(shipmentId);
  const [action, setAction] = useState<'assign' | 'cancel' | 'pay' | null>(null);

  if (isLoading) return <div className="p-6 space-y-3"><Sk className="h-24" /><Sk className="h-48" /></div>;
  if (!data) return null;
  const shipment = data.shipment;
  const cfg = STATUS_CFG[shipment.status];

  const refresh = () => { setAction(null); mutate(); onChanged(); };

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-mono text-primary">{shipment.reference}</p>
          <h3 className="flex items-center gap-1.5 text-lg font-bold text-foreground font-[family-name:var(--font-syne)]">
            {shipment.origin_city} <ArrowRight className="w-4 h-4 text-ink-secondary flex-shrink-0" /> {shipment.destination_city}
          </h3>
          <p className="text-xs text-ink-secondary mt-1">{shipment.client?.company_name}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${cfg.bg} ${cfg.color} ${cfg.border}`}>{cfg.label}</span>
          <Button size="sm" variant="ghost" onClick={onClose}><X className="w-3.5 h-3.5" /> Fermer</Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs bg-secondary/60 border border-border rounded-xl p-4">
        {[
          { label: 'Distance', value: `${shipment.distance_km} km` },
          { label: 'Tonnage', value: `${shipment.weight_tons} t` },
          { label: 'Prix', value: formatFCFA(shipment.price_fcfa) },
          { label: 'Paiement', value: PAYMENT_CFG[shipment.payment_status] },
          { label: 'Camion', value: shipment.vehicle ? `${shipment.vehicle.plate_number} · ${shipment.vehicle.model}` : '—' },
          { label: 'Chauffeur', value: shipment.driver ? `${shipment.driver.first_name} ${shipment.driver.last_name}` : '—' },
          { label: 'Créée le', value: shipment.scheduled_at ? formatDateTime(shipment.scheduled_at) : '—' },
          { label: 'Livrée le', value: shipment.delivered_at ? formatDateTime(shipment.delivered_at) : '—' },
        ].map(item => (
          <div key={item.label}>
            <p className="text-ink-secondary text-[10px] uppercase tracking-wider mb-0.5">{item.label}</p>
            <p className="text-foreground">{item.value}</p>
          </div>
        ))}
      </div>

      {shipment.cargo_description && (
        <div className="bg-secondary/60 border border-border rounded-xl p-4">
          <p className="text-[10px] text-ink-secondary uppercase tracking-widest mb-2 font-[family-name:var(--font-syne)]">Marchandise</p>
          <p className="text-sm text-foreground">{shipment.cargo_description}</p>
        </div>
      )}

      {shipment.cancellation_reason && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <p className="text-[10px] text-red-700 uppercase tracking-widest mb-2 font-[family-name:var(--font-syne)]">Motif d&apos;annulation</p>
          <p className="text-sm text-foreground">{shipment.cancellation_reason}</p>
        </div>
      )}

      {canManage && (
        <div className="flex flex-wrap gap-2">
          {(shipment.status === 'pending' || shipment.status === 'assigned') && (
            <Button size="sm" variant={action === 'assign' ? 'default' : 'outline'} onClick={() => setAction(action === 'assign' ? null : 'assign')}>
              {shipment.vehicle ? 'Réaffecter' : 'Affecter un camion'}
            </Button>
          )}
          {(shipment.status === 'pending' || shipment.status === 'assigned' || shipment.status === 'in_transit') && (
            <Button size="sm" variant="destructive" onClick={() => setAction(action === 'cancel' ? null : 'cancel')}>
              Annuler
            </Button>
          )}
          {shipment.payment_status === 'invoiced' && (
            <Button size="sm" variant={action === 'pay' ? 'default' : 'outline'} onClick={() => setAction(action === 'pay' ? null : 'pay')}>
              Encaisser
            </Button>
          )}
        </div>
      )}

      {canManage && (shipment.status === 'assigned' || shipment.status === 'in_transit') && (
        <FormUpdateShipmentStatus shipment={shipment} onSuccess={refresh} />
      )}

      {action === 'assign' && (
        <div className="bg-secondary/60 border border-border rounded-xl p-4">
          <FormAssignShipment shipment={shipment} onSuccess={refresh} />
        </div>
      )}
      {action === 'cancel' && (
        <div className="bg-secondary/60 border border-border rounded-xl p-4">
          <FormCancelShipment shipment={shipment} onSuccess={refresh} />
        </div>
      )}
      {action === 'pay' && (
        <div className="bg-secondary/60 border border-border rounded-xl p-4">
          <FormMarkPaid shipment={shipment} onSuccess={refresh} />
        </div>
      )}

      {shipment.status === 'delivered' && <PrintFreightInvoiceButton shipment={shipment} />}
    </div>
  );
}

function ClientsTab({ onViewShipments }: { onViewShipments: (clientId: number) => void }) {
  const { can } = usePermissions();
  const canManage = can('fretWrite');
  const [showCreate, setShowCreate] = useState(false);
  const { data, isLoading, mutate } = useFreightClients({ per_page: '50' });
  const clients = data?.data ?? [];

  return (
    <div className="p-4 sm:p-6 space-y-4">
      {canManage && (
        <Button size="sm" onClick={() => setShowCreate(true)}><Plus className="w-3.5 h-3.5" /> Nouveau client</Button>
      )}

      <div className="space-y-2">
        {isLoading
          ? Array.from({ length: 4 }).map((_, i) => <Sk key={i} className="h-16" />)
          : clients.map(c => (
            <div key={c.id} className="flex items-center justify-between gap-3 p-3 bg-card border border-border rounded-xl">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground truncate">{c.company_name}</p>
                <p className="text-[11px] text-ink-secondary">{c.contact_name ? `${c.contact_name} · ` : ''}{c.phone}</p>
              </div>
              <Button size="sm" variant="outline" onClick={() => onViewShipments(c.id)} className="flex-shrink-0">
                Expéditions <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          ))
        }
        {!isLoading && !clients.length && <p className="text-ink-secondary text-xs text-center py-8">Aucun client fret</p>}
      </div>

      <FormDialog open={showCreate} onOpenChange={setShowCreate} title="Nouveau client fret">
        <FormCreateFreightClient onSuccess={() => { setShowCreate(false); mutate(); }} />
      </FormDialog>
    </div>
  );
}

function ShipmentsTab({ clientFilter }: { clientFilter: number | null }) {
  const { can } = usePermissions();
  const canManage = can('fretWrite');

  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<number | null>(null);
  const [mobileShowList, setMobileShowList] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  const params: Record<string, string> = {};
  if (statusFilter) params.status = statusFilter;
  if (search) params.search = search;
  if (clientFilter) params.freight_client_id = String(clientFilter);

  const { data, isLoading, mutate } = useFreightShipments(params);
  const { data: clientsData } = useFreightClients({ per_page: '100' });
  const shipments = data?.data ?? [];
  const clients = clientsData?.data ?? [];

  return (
    <div className="flex flex-col lg:flex-row lg:h-[calc(100vh-7rem)]">
      <div className={`${mobileShowList ? 'flex' : 'hidden'} lg:flex flex-col w-full lg:w-96 flex-shrink-0 border-r border-border`}>
        <div className="p-4 border-b border-border space-y-2">
          {canManage && (
            <Button size="sm" onClick={() => setShowCreate(true)}><Plus className="w-3.5 h-3.5" /> Nouvelle expédition</Button>
          )}
          <input type="text" placeholder="Rechercher (référence, ville)..." value={search} onChange={e => setSearch(e.target.value)}
            className="input w-full text-xs py-2" />
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
            className="input w-full text-xs py-2">
            <option value="">Tous les statuts</option>
            {Object.entries(STATUS_CFG).map(([value, cfg]) => <option key={value} value={value}>{cfg.label}</option>)}
          </select>
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {isLoading
            ? Array.from({ length: 6 }).map((_, i) => <Sk key={i} className="h-16" />)
            : shipments.map((s: FreightShipment) => {
              const cfg = STATUS_CFG[s.status];
              return (
                <button key={s.id} onClick={() => { setSelected(s.id); setMobileShowList(false); }}
                  className={`w-full text-left p-3 rounded-xl border transition-all hover:border-slate-300
                    ${selected === s.id ? 'bg-primary/10 border-primary/30' : 'bg-card border-border'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-mono font-bold text-primary">{s.reference}</p>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${cfg.bg} ${cfg.color} ${cfg.border}`}>{cfg.label}</span>
                  </div>
                  <p className="flex items-center gap-1 text-xs text-foreground mt-1 truncate">
                    {s.origin_city} <ArrowRight className="w-3 h-3 text-ink-secondary flex-shrink-0" /> {s.destination_city}
                  </p>
                  <p className="text-[11px] text-ink-secondary mt-0.5">{formatFCFA(s.price_fcfa)}</p>
                </button>
              );
            })
          }
          {!isLoading && !shipments.length && <p className="text-ink-secondary text-xs text-center py-8">Aucune expédition</p>}
        </div>
      </div>

      <div className={`${mobileShowList ? 'hidden' : 'block'} lg:block flex-1 overflow-y-auto`}>
        <button onClick={() => setMobileShowList(true)}
          className="lg:hidden w-full flex items-center gap-1.5 px-4 py-2.5 border-b border-border bg-card text-xs text-ink-secondary hover:text-foreground">
          <ChevronLeft className="w-3.5 h-3.5" /> Retour à la liste
        </button>
        {selected ? (
          <ShipmentDetail shipmentId={selected} canManage={canManage}
            onClose={() => { setSelected(null); setMobileShowList(true); }} onChanged={() => mutate()} />
        ) : (
          <div className="flex items-center justify-center h-full">
            <p className="text-ink-secondary text-sm">Sélectionner une expédition</p>
          </div>
        )}
      </div>

      <FormDialog open={showCreate} onOpenChange={setShowCreate} title="Nouvelle expédition">
        <FormCreateShipment clients={clients} onSuccess={() => { setShowCreate(false); mutate(); }} />
      </FormDialog>
    </div>
  );
}

export default function FretPage() {
  const { role } = usePermissions();
  const [tab, setTab] = useState<'shipments' | 'clients'>('shipments');
  const [clientFilter, setClientFilter] = useState<number | null>(null);
  const [showPricing, setShowPricing] = useState(false);
  const { data: pricingData, mutate: mutatePricing } = useFreightPricingSettings();

  return (
    <div className="min-h-screen bg-background">
      <header className="h-14 border-b border-border bg-card flex items-center px-4 sm:px-6 gap-4">
        <div className="min-w-0">
          <h1 className="text-sm font-bold text-foreground tracking-widest uppercase font-[family-name:var(--font-syne)]">Fret</h1>
          <p className="text-xs text-ink-secondary truncate hidden sm:block">Camions dédiés — clients entreprise, facturation à crédit</p>
        </div>
        {role === 'manager' && (
          <Button size="sm" variant="outline" onClick={() => setShowPricing(true)} className="ml-auto flex-shrink-0">
            <Settings className="w-3.5 h-3.5" /> Tarifs
          </Button>
        )}
      </header>

      <div className="flex gap-1 px-4 sm:px-6 pt-3 border-b border-border bg-card">
        {[
          { key: 'shipments' as const, label: 'Expéditions' },
          { key: 'clients' as const, label: 'Clients' },
        ].map(t => (
          <button key={t.key} onClick={() => { setTab(t.key); if (t.key === 'shipments') setClientFilter(null); }}
            className={`px-3 py-2 text-xs font-semibold border-b-2 -mb-px ${tab === t.key ? 'border-primary text-primary' : 'border-transparent text-ink-secondary hover:text-foreground'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'shipments'
        ? <ShipmentsTab clientFilter={clientFilter} />
        : <ClientsTab onViewShipments={(id) => { setClientFilter(id); setTab('shipments'); }} />
      }

      <FormDialog open={showPricing && !!pricingData} onOpenChange={setShowPricing} title="Tarif fret" description="Formule : tonnage × distance × tarif">
        {pricingData && <FormUpdatePricingSettings settings={pricingData.settings} onSuccess={() => { setShowPricing(false); mutatePricing(); }} />}
      </FormDialog>
    </div>
  );
}
