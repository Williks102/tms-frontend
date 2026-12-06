'use client';

import { useState, useMemo } from 'react';
import { useRoutes, useDepartures, useGates, useStations, Route, Departure, BoardingGate, RouteStop, Station } from '@/hooks/usePlanning';
import { apiFetch, formatFCFA } from '@/lib/api';
import {
  FormCreateRoute, FormAddRouteStop, FormEditRouteStop,
  FormCreateGate, FormEditGate, FormCreateStation, FormEditStation,
  FormCreateDeparture, FormEditDeparture, FormUpdateDepartureStatus, FormChangeDepartureStatus,
} from '@/components/planning/PlanningForms';
import { usePermissions } from '@/lib/permissions';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import {
  Bus, Map, DoorOpen, TrainFront, Pencil, Trash2, Plus, Clock,
  TriangleAlert, ChevronLeft, ChevronDown, ArrowRight, ArrowLeftRight,
} from 'lucide-react';

// ── Helpers ───────────────────────────────────────────────────────────────
function formatTime(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', {
    weekday: 'short', day: 'numeric', month: 'short',
  });
}

function durationLabel(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m > 0 ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}

// ── Status config — fonds/bordures pastel + texte -700 (contraste AA sur fond
// clair ; les teintes -400/-500 d'origine étaient calibrées pour un fond
// sombre et tombent sous le seuil 4,5:1 sur blanc). Voir docs/audit-interface.md. ──
const STATUS_CFG: Record<string, { label: string; dot: string; text: string; bg: string; border: string }> = {
  scheduled: { label: 'Programmé',    dot: 'bg-sky-400',     text: 'text-sky-700',     bg: 'bg-sky-50',     border: 'border-sky-200'    },
  boarding:  { label: 'Embarquement', dot: 'bg-amber-400',   text: 'text-amber-700',   bg: 'bg-amber-50',   border: 'border-amber-200'  },
  departed:  { label: 'En route',     dot: 'bg-emerald-400', text: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200'},
  arrived:   { label: 'Arrivé',       dot: 'bg-slate-400',   text: 'text-ink-secondary', bg: 'bg-slate-100', border: 'border-slate-200'  },
  cancelled: { label: 'Annulé',       dot: 'bg-red-500',     text: 'text-red-700',     bg: 'bg-red-50',     border: 'border-red-200'    },
};

// ── Skeleton ──────────────────────────────────────────────────────────────
function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse bg-secondary rounded-lg ${className}`} />;
}

// ── Badge statut ──────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CFG[status] || STATUS_CFG.scheduled;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${cfg.bg} ${cfg.text} ${cfg.border}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot} ${status === 'departed' || status === 'boarding' ? 'animate-pulse' : ''}`} />
      {cfg.label}
    </span>
  );
}

// ── Carte route ───────────────────────────────────────────────────────────
function RouteCard({ route, selected, onClick }: {
  route: Route;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left p-4 rounded-xl border transition-all hover:border-slate-300
        ${selected
          ? 'bg-primary/10 border-primary/30 shadow-lg shadow-primary/5'
          : 'bg-card border-border hover:bg-secondary'
        }`}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <span className={`text-[10px] font-bold font-[family-name:var(--font-mono)] px-2 py-0.5 rounded
          ${selected ? 'bg-primary/10 text-primary' : 'bg-secondary text-ink-secondary'}`}>
          {route.code}
        </span>
        {route.is_dynamic && (
          <span className="text-[9px] bg-purple-50 text-purple-700 border border-purple-200 px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider">
            Multi-arrêts
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5 mb-3">
        <span className="text-xs font-bold text-foreground font-[family-name:var(--font-syne)]">
          {route.origin_city}
        </span>
        <ArrowRight className="w-3 h-3 text-ink-secondary flex-shrink-0" />
        <span className="text-xs font-bold text-foreground font-[family-name:var(--font-syne)]">
          {route.destination_city}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1 text-[10px]">
        <div>
          <p className="text-ink-secondary">Distance</p>
          <p className="text-foreground font-[family-name:var(--font-mono)] font-medium mt-0.5">
            {route.distance_km} km
          </p>
        </div>
        <div>
          <p className="text-ink-secondary">Durée</p>
          <p className="text-foreground font-[family-name:var(--font-mono)] font-medium mt-0.5">
            {durationLabel(route.estimated_duration_min)}
          </p>
        </div>
        <div>
          <p className="text-ink-secondary">Tarif</p>
          <p className="text-emerald-700 font-[family-name:var(--font-mono)] font-medium mt-0.5">
            {new Intl.NumberFormat('fr-FR').format(route.base_fare)} F
          </p>
        </div>
      </div>
    </button>
  );
}

// ── Ligne de départ ───────────────────────────────────────────────────────
function DepartureRow({ dep, canWrite, onEdit, onChangeStatus, selectable, selected, onToggleSelect }: {
  dep: Departure;
  canWrite: boolean;
  onEdit: (dep: Departure) => void;
  onChangeStatus: (dep: Departure) => void;
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: (id: number) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const cfg = STATUS_CFG[dep.status] || STATUS_CFG.scheduled;

  return (
    <div className={`border rounded-xl overflow-hidden transition-all ${selected ? 'border-primary/50' : cfg.border} bg-card`}>
      {/* Ligne principale */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full text-left px-4 py-3 flex items-center gap-4 hover:bg-secondary transition-all"
      >
        {/* Sélection (départs "scheduled" uniquement) */}
        {selectable && (
          <input
            type="checkbox"
            checked={!!selected}
            onClick={(e) => e.stopPropagation()}
            onChange={() => onToggleSelect?.(dep.id)}
            className="w-4 h-4 flex-shrink-0 accent-primary"
          />
        )}

        {/* Heure */}
        <div className="text-center w-14 flex-shrink-0">
          <p className="text-base font-bold text-foreground font-[family-name:var(--font-mono)]">
            {formatTime(dep.departure_datetime)}
          </p>
          <p className="text-[10px] text-ink-secondary">
            {formatDate(dep.departure_datetime)}
          </p>
        </div>

        {/* Séparateur vertical */}
        <div className="w-px h-10 bg-border flex-shrink-0" />

        {/* Route */}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-foreground font-[family-name:var(--font-syne)] truncate">
            {dep.route.name}
          </p>
          <div className="flex items-center gap-3 mt-0.5">
            {dep.vehicle && (
              <span className="text-[11px] text-ink-secondary font-[family-name:var(--font-mono)]">
                {dep.vehicle.plate_number}
              </span>
            )}
            {dep.driver && (
              <span className="text-[11px] text-ink-secondary">
                {dep.driver.full_name}
              </span>
            )}
            {!dep.vehicle && (
              <span className="inline-flex items-center gap-1 text-[11px] text-amber-700">
                <TriangleAlert className="w-3 h-3" /> Véhicule non affecté
              </span>
            )}
          </div>
        </div>

        {/* ETA */}
        <div className="text-center hidden sm:block w-16 flex-shrink-0">
          <p className={`text-sm font-bold font-[family-name:var(--font-mono)] ${dep.delay_minutes && dep.delay_minutes > 0 ? 'text-amber-700' : 'text-foreground'}`}>
            {formatTime(dep.estimated_arrival)}
          </p>
          {dep.delay_minutes && dep.delay_minutes > 0 ? (
            <p className="text-[10px] text-amber-700">+{dep.delay_minutes}min</p>
          ) : (
            <p className="text-[10px] text-ink-secondary">ETA</p>
          )}
        </div>

        {/* Quai */}
        {dep.boarding_gate ? (
          <div className="hidden md:flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex-shrink-0">
            <span className="text-xs font-bold text-primary font-[family-name:var(--font-mono)]">
              {dep.boarding_gate}
            </span>
          </div>
        ) : (
          <div className="hidden md:block w-10 flex-shrink-0" />
        )}

        {/* Statut */}
        <div className="flex-shrink-0 flex items-center gap-2">
          {dep.boarding_due && (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 animate-pulse">
              <Clock className="w-3 h-3" /> Embarquement à ouvrir
            </span>
          )}
          <StatusBadge status={dep.status} />
        </div>

        {/* Expand arrow */}
        <ChevronDown className={`w-4 h-4 text-ink-secondary transition-transform flex-shrink-0 ${expanded ? 'rotate-180' : ''}`} />
      </button>

      {/* Détail expandé */}
      {expanded && (
        <div className="px-4 pb-4 pt-1 border-t border-border bg-secondary/40">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs mt-3">
            <div>
              <p className="text-ink-secondary mb-1 uppercase tracking-wider text-[10px]">Embarquement prévu</p>
              <p className={`font-[family-name:var(--font-mono)] ${dep.boarding_due ? 'text-amber-700 font-bold' : 'text-foreground'}`}>
                {formatTime(dep.boarding_time)}
              </p>
            </div>
            <div>
              <p className="text-ink-secondary mb-1 uppercase tracking-wider text-[10px]">Départ prévu</p>
              <p className="text-foreground font-[family-name:var(--font-mono)]">
                {formatTime(dep.departure_datetime)}
              </p>
            </div>
            <div>
              <p className="text-ink-secondary mb-1 uppercase tracking-wider text-[10px]">Départ réel</p>
              <p className={`font-[family-name:var(--font-mono)] ${dep.actual_departure ? 'text-foreground' : 'text-ink-secondary'}`}>
                {formatTime(dep.actual_departure)}
              </p>
            </div>
            <div>
              <p className="text-ink-secondary mb-1 uppercase tracking-wider text-[10px]">Arrivée prévue</p>
              <p className="text-foreground font-[family-name:var(--font-mono)]">
                {formatTime(dep.estimated_arrival)}
              </p>
            </div>
            <div>
              <p className="text-ink-secondary mb-1 uppercase tracking-wider text-[10px]">Arrivée réelle</p>
              <p className={`font-[family-name:var(--font-mono)] ${dep.actual_arrival ? 'text-foreground' : 'text-ink-secondary'}`}>
                {formatTime(dep.actual_arrival)}
              </p>
            </div>
            {dep.vehicle && (
              <div>
                <p className="text-ink-secondary mb-1 uppercase tracking-wider text-[10px]">Véhicule</p>
                <p className="text-foreground">{dep.vehicle.plate_number} · {dep.vehicle.model}</p>
                <p className="text-ink-secondary text-[10px]">{dep.vehicle.capacity} places</p>
              </div>
            )}
            {dep.driver && (
              <div>
                <p className="text-ink-secondary mb-1 uppercase tracking-wider text-[10px]">Chauffeur</p>
                <p className="text-foreground">{dep.driver.full_name}</p>
                <p className="text-ink-secondary text-[10px] font-[family-name:var(--font-mono)]">{dep.driver.phone}</p>
              </div>
            )}
            <div>
              <p className="text-ink-secondary mb-1 uppercase tracking-wider text-[10px]">Quai</p>
              <p className={dep.boarding_gate ? 'text-primary font-bold font-[family-name:var(--font-mono)]' : 'text-ink-secondary'}>
                {dep.boarding_gate || 'Non assigné'}
              </p>
            </div>
            <div>
              <p className="text-ink-secondary mb-1 uppercase tracking-wider text-[10px]">Places dispo</p>
              <p className="text-foreground font-[family-name:var(--font-mono)]">{dep.seats_available}</p>
            </div>
            {dep.is_manual && (
              <div className="col-span-2">
                <span className="text-[10px] bg-secondary text-ink-secondary border border-border px-2 py-0.5 rounded-full">
                  Départ créé manuellement
                </span>
              </div>
            )}
            {dep.cancellation_reason && (
              <div className="col-span-4">
                <p className="text-ink-secondary mb-1 uppercase tracking-wider text-[10px]">Motif annulation</p>
                <p className="text-destructive text-xs">{dep.cancellation_reason}</p>
              </div>
            )}
          </div>
          {canWrite && dep.status !== 'cancelled' && (
            <div className="mt-3 flex gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => { e.stopPropagation(); onEdit(dep); }}
              >
                <Pencil className="w-3.5 h-3.5" /> Modifier
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => { e.stopPropagation(); onChangeStatus(dep); }}
              >
                <ArrowLeftRight className="w-3.5 h-3.5" /> Changer de statut
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Modale générique (remplace les 10 blocs dupliqués d'origine) ──────────
function PlanningDialog({ open, onOpenChange, title, description, children, wide }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={wide ? 'max-w-2xl' : 'max-w-xl'}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

// ══════════════════════════════════════════════════════════════════════════
// PAGE PLANNING
// ══════════════════════════════════════════════════════════════════════════
export default function PlanningPage() {
  const { can } = usePermissions();
  const canWrite = can('planningWrite');
  const [selectedRoute, setSelectedRoute] = useState<number | null>(null);
  const [dateFilter, setDateFilter]       = useState(new Date().toISOString().split('T')[0]);
  const [statusFilter, setStatusFilter]   = useState('');
  const [searchQuery, setSearchQuery]     = useState('');
  const [activeTab, setActiveTab]         = useState<'departures' | 'routes' | 'gates'>('departures');
  const [showCreateRoute, setShowCreateRoute] = useState(false);
  const [showCreateDeparture, setShowCreateDeparture] = useState(false);
  const [showUpdateStatus, setShowUpdateStatus] = useState(false);
  const [selectedRouteForStop, setSelectedRouteForStop] = useState<number | null>(null);
  const [showStopForm, setShowStopForm] = useState(false);
  const [editingStop, setEditingStop] = useState<{ routeId: number; stop: RouteStop } | null>(null);
  const [showCreateGate, setShowCreateGate] = useState(false);
  const [editingGate, setEditingGate] = useState<BoardingGate | null>(null);
  const [showCreateStation, setShowCreateStation] = useState(false);
  const [editingStation, setEditingStation] = useState<Station | null>(null);
  const [editingDeparture, setEditingDeparture] = useState<Departure | null>(null);
  const [statusDeparture, setStatusDeparture] = useState<Departure | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkLoading, setBulkLoading] = useState(false);
  // Mobile (< lg) : sidebar lignes et contenu principal ne s'affichent jamais
  // côte à côte — sélectionner une ligne bascule vers le contenu, comme un
  // pattern master-detail (même logique que /incidents et /tickets)
  const [mobileShowList, setMobileShowList] = useState(true);

  const { data: routesData, isLoading: routesLoading, mutate: mutateRoutes } = useRoutes({ with_stops: '1' });
  const { data: gatesData, isLoading: gatesLoading, mutate: mutateGates } = useGates();
  const { data: stationsData, isLoading: stationsLoading, mutate: mutateStations } = useStations();

  const departureParams: Record<string, string> = {};
  if (dateFilter)     departureParams.date      = dateFilter;
  if (statusFilter)   departureParams.status    = statusFilter;
  if (selectedRoute)  departureParams.route_id  = String(selectedRoute);

  const { data: departuresData, isLoading: depsLoading, mutate: mutateDepartures } = useDepartures(departureParams);

  const routes    = routesData?.data ?? [];
  const gates     = gatesData?.data ?? [];
  const stations  = stationsData?.data ?? [];
  const departures = departuresData?.data ?? [];

  const gatesByStationId = useMemo(() => {
    const groups: Record<number, BoardingGate[]> = {};
    for (const g of gates) {
      (groups[g.station_id] ??= []).push(g);
    }
    return groups;
  }, [gates]);

  const handleDeleteStop = async (routeId: number, stop: RouteStop) => {
    if (!window.confirm(`Supprimer l'arrêt "${stop.city_name}" ?`)) return;
    try {
      await apiFetch(`/planning/routes/${routeId}/stops/${stop.id}`, { method: 'DELETE' } as RequestInit);
      mutateRoutes();
    } catch (err: any) {
      alert(err.message || 'Erreur lors de la suppression');
    }
  };

  const handleDeleteGate = async (gate: BoardingGate) => {
    if (!window.confirm(`Supprimer le quai ${gate.gate_code} (${gate.station?.name ?? ''}) ?`)) return;
    try {
      await apiFetch(`/planning/gates/${gate.id}`, { method: 'DELETE' } as RequestInit);
      mutateGates();
    } catch (err: any) {
      alert(err.message || 'Erreur lors de la suppression');
    }
  };

  const handleDeleteStation = async (station: Station) => {
    if (!window.confirm(`Supprimer la gare "${station.name}" ?`)) return;
    try {
      await apiFetch(`/planning/stations/${station.id}`, { method: 'DELETE' } as RequestInit);
      mutateStations();
    } catch (err: any) {
      alert(err.message || 'Erreur lors de la suppression');
    }
  };

  // Filtrage par recherche côté client
  const filteredDepartures = useMemo(() => {
    if (!searchQuery.trim()) return departures;
    const q = searchQuery.toLowerCase();
    return departures.filter(d =>
      d.route.name.toLowerCase().includes(q) ||
      d.vehicle?.plate_number?.toLowerCase().includes(q) ||
      d.driver?.full_name?.toLowerCase().includes(q)
    );
  }, [departures, searchQuery]);

  // Stats du jour
  const stats = useMemo(() => ({
    total:     departures.length,
    scheduled: departures.filter(d => d.status === 'scheduled').length,
    departed:  departures.filter(d => d.status === 'departed').length,
    arrived:   departures.filter(d => d.status === 'arrived').length,
    cancelled: departures.filter(d => d.status === 'cancelled').length,
  }), [departures]);

  // Sélection multiple — uniquement les départs "scheduled" actuellement visibles
  // (recalculé sur filteredDepartures, donc ignore automatiquement une sélection
  // devenue invisible après changement de filtre)
  const scheduledVisible = useMemo(() => filteredDepartures.filter(d => d.status === 'scheduled'), [filteredDepartures]);
  const selectedScheduledIds = useMemo(
    () => scheduledVisible.filter(d => selectedIds.has(d.id)).map(d => d.id),
    [scheduledVisible, selectedIds]
  );
  const allScheduledSelected = scheduledVisible.length > 0 && selectedScheduledIds.length === scheduledVisible.length;

  const toggleSelect = (id: number) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleSelectAllScheduled = () => {
    setSelectedIds(allScheduledSelected ? new Set() : new Set(scheduledVisible.map(d => d.id)));
  };

  const handleBulkBoarding = async () => {
    if (selectedScheduledIds.length === 0) return;
    setBulkLoading(true);
    try {
      const res = await apiFetch<{ message: string; updated_ids: number[]; failed: { id: number; reason: string }[] }>(
        '/planning/departures/bulk-status',
        { method: 'PATCH', body: JSON.stringify({ departure_ids: selectedScheduledIds, status: 'boarding' }) } as RequestInit
      );
      setSelectedIds(new Set());
      mutateDepartures();
      if (res.failed.length > 0) {
        alert(`${res.message}\n\n` + res.failed.map(f => `#${f.id} : ${f.reason}`).join('\n'));
      }
    } catch (err: any) {
      alert(err.message || 'Erreur lors de la mise à jour groupée');
    } finally {
      setBulkLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="h-14 border-b border-border bg-card flex items-center px-4 sm:px-6 gap-4">
        <div>
          <h1 className="text-sm font-bold text-foreground tracking-widest uppercase font-[family-name:var(--font-syne)]">
            Planning
          </h1>
          <p className="text-xs text-ink-secondary">Gestion des lignes et des départs</p>
        </div>

        {/* Stats rapides */}
        <div className="ml-auto hidden md:flex items-center gap-3">
          {[
            { label: 'Total',     value: stats.total,     color: 'text-foreground' },
            { label: 'En route',  value: stats.departed,  color: 'text-emerald-700' },
            { label: 'Arrivés',   value: stats.arrived,   color: 'text-ink-secondary' },
            { label: 'Annulés',   value: stats.cancelled, color: 'text-destructive' },
          ].map(s => (
            <div key={s.label} className="text-center px-3 border-l border-border first:border-0">
              <p className={`text-lg font-bold font-[family-name:var(--font-syne)] ${s.color}`}>{s.value}</p>
              <p className="text-[10px] text-ink-secondary uppercase tracking-wider">{s.label}</p>
            </div>
          ))}
        </div>
      </header>

      <div className="flex flex-col lg:flex-row lg:h-[calc(100vh-3.5rem)]">

        {/* ── Sidebar lignes ── */}
        <aside className={`${mobileShowList ? 'flex' : 'hidden'} lg:flex flex-col w-full lg:w-72 flex-shrink-0 border-r border-border bg-card`}>
          <div className="p-4 border-b border-border">
            <p className="text-[10px] text-ink-secondary uppercase tracking-widest mb-3 font-[family-name:var(--font-syne)]">
              Lignes actives
            </p>
            <button
              onClick={() => { setSelectedRoute(null); setMobileShowList(false); }}
              className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-all mb-2 font-[family-name:var(--font-syne)]
                ${!selectedRoute
                  ? 'bg-primary/10 text-primary border border-primary/20'
                  : 'text-ink-secondary hover:text-foreground hover:bg-secondary'
                }`}
            >
              Toutes les lignes ({routes.length})
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {routesLoading ? (
              Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-28" />)
            ) : (
              routes.map(route => (
                <RouteCard
                  key={route.id}
                  route={route}
                  selected={selectedRoute === route.id}
                  onClick={() => { setSelectedRoute(selectedRoute === route.id ? null : route.id); setMobileShowList(false); }}
                />
              ))
            )}
          </div>
        </aside>

        {/* ── Contenu principal ── */}
        <div className={`${mobileShowList ? 'hidden' : 'flex'} lg:flex flex-1 flex-col overflow-hidden`}>
          {/* Retour — mobile uniquement */}
          <button
            onClick={() => setMobileShowList(true)}
            className="lg:hidden flex items-center gap-1.5 px-4 py-2.5 border-b border-border bg-card text-xs text-ink-secondary hover:text-foreground flex-shrink-0"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Lignes
          </button>

          {/* Tabs */}
          <div className="flex gap-1 px-4 sm:px-6 pt-4 border-b border-border bg-background">
            {[
              { id: 'departures', label: 'Départs', icon: Bus },
              { id: 'routes',     label: 'Lignes',  icon: Map },
              { id: 'gates',      label: 'Quais',   icon: DoorOpen },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold uppercase tracking-wider border-b-2 transition-all font-[family-name:var(--font-syne)]
                  ${activeTab === tab.id
                    ? 'border-primary text-primary'
                    : 'border-transparent text-ink-secondary hover:text-foreground'
                  }`}
              >
                <tab.icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            ))}
          </div>

          {/* ── Tab Départs ── */}
          {activeTab === 'departures' && (
            <div className="flex-1 overflow-y-auto">
              {/* Filtres */}
              <div className="sticky top-0 z-10 bg-background/95 backdrop-blur-sm border-b border-border px-4 sm:px-6 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  {canWrite && (
                    <>
                      <Button size="sm" onClick={() => setShowCreateDeparture(true)}><Plus className="w-3.5 h-3.5" /> Nouveau départ</Button>
                      <Button size="sm" variant="outline" onClick={() => setShowUpdateStatus(true)}>Éditer statut</Button>
                    </>
                  )}

                  {/* Barre d'action groupée — visible dès qu'un départ "scheduled" est sélectionné */}
                  {canWrite && selectedScheduledIds.length > 0 && (
                    <div className="flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2">
                      <span className="text-xs font-semibold text-primary">
                        {selectedScheduledIds.length} sélectionné{selectedScheduledIds.length > 1 ? 's' : ''}
                      </span>
                      <Button size="sm" onClick={handleBulkBoarding} disabled={bulkLoading}>
                        {bulkLoading ? 'Mise à jour...' : "Ouvrir l'embarquement"}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setSelectedIds(new Set())}>
                        Annuler
                      </Button>
                    </div>
                  )}
                  {/* Date */}
                  <div className="flex items-center gap-2">
                    <label className="text-[10px] text-ink-secondary uppercase tracking-wider font-[family-name:var(--font-syne)]">
                      Date
                    </label>
                    <input
                      type="date"
                      value={dateFilter}
                      onChange={e => setDateFilter(e.target.value)}
                      className="input w-auto text-xs py-1.5 font-[family-name:var(--font-mono)]"
                    />
                  </div>

                  {/* Statut */}
                  <div className="flex items-center gap-2">
                    <label className="text-[10px] text-ink-secondary uppercase tracking-wider font-[family-name:var(--font-syne)]">
                      Statut
                    </label>
                    <select
                      value={statusFilter}
                      onChange={e => setStatusFilter(e.target.value)}
                      className="input w-auto text-xs py-1.5 font-[family-name:var(--font-syne)]"
                    >
                      <option value="">Tous</option>
                      <option value="scheduled">Programmé</option>
                      <option value="boarding">Embarquement</option>
                      <option value="departed">En route</option>
                      <option value="arrived">Arrivé</option>
                      <option value="cancelled">Annulé</option>
                    </select>
                  </div>

                  {/* Recherche */}
                  <div className="flex-1 min-w-40">
                    <input
                      type="text"
                      placeholder="Rechercher ligne, véhicule, chauffeur..."
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      className="input text-xs py-1.5 font-[family-name:var(--font-syne)]"
                    />
                  </div>

                  {canWrite && scheduledVisible.length > 0 && (
                    <label className="flex items-center gap-1.5 text-[11px] text-ink-secondary cursor-pointer">
                      <input
                        type="checkbox"
                        checked={allScheduledSelected}
                        onChange={toggleSelectAllScheduled}
                        className="w-3.5 h-3.5 accent-primary"
                      />
                      Tous les programmés
                    </label>
                  )}

                  <span className="text-xs text-ink-secondary font-[family-name:var(--font-mono)] ml-auto">
                    {filteredDepartures.length} résultat{filteredDepartures.length > 1 ? 's' : ''}
                  </span>
                </div>
              </div>

              {/* Liste départs */}
              <div className="p-6 space-y-2">
                {depsLoading ? (
                  Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16" />)
                ) : filteredDepartures.length === 0 ? (
                  <div className="text-center py-20">
                    <Bus className="w-10 h-10 mx-auto mb-3 text-ink-secondary" strokeWidth={1.5} />
                    <p className="text-ink-secondary text-sm font-[family-name:var(--font-syne)]">
                      Aucun départ trouvé
                    </p>
                    <p className="text-ink-secondary text-xs mt-1">
                      Modifiez les filtres ou changez la date
                    </p>
                  </div>
                ) : (
                  filteredDepartures.map(dep => (
                    <DepartureRow
                      key={dep.id}
                      dep={dep}
                      canWrite={canWrite}
                      onEdit={setEditingDeparture}
                      onChangeStatus={setStatusDeparture}
                      selectable={canWrite && dep.status === 'scheduled'}
                      selected={selectedIds.has(dep.id)}
                      onToggleSelect={toggleSelect}
                    />
                  ))
                )}
              </div>
            </div>
          )}

          {/* ── Tab Lignes ── */}
          {activeTab === 'routes' && (
            <div className="flex-1 overflow-y-auto p-6">
              {canWrite && (
                <div className="mb-4 flex justify-end">
                  <Button size="sm" onClick={() => setShowCreateRoute(true)}><Plus className="w-3.5 h-3.5" /> Nouvelle ligne</Button>
                </div>
              )}
              {routesLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-48" />)}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {routes.map(route => (
                    <div key={route.id} className="bg-card border border-border rounded-xl p-5 hover:border-slate-300 transition-all">
                      {/* En-tête */}
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[10px] font-bold font-[family-name:var(--font-mono)] bg-secondary text-ink-secondary px-2 py-0.5 rounded">
                              {route.code}
                            </span>
                            {route.is_dynamic && (
                              <span className="text-[9px] bg-purple-50 text-purple-700 border border-purple-200 px-1.5 py-0.5 rounded-full uppercase tracking-wider font-bold">
                                Multi-arrêts
                              </span>
                            )}
                          </div>
                          <h3 className="text-base font-bold text-foreground font-[family-name:var(--font-syne)]">
                            {route.name}
                          </h3>
                        </div>
                        <span className={`text-[10px] px-2 py-1 rounded-full border font-bold uppercase tracking-wider
                          ${route.is_active
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-100 text-ink-secondary border-slate-200'
                          }`}>
                          {route.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </div>

                      {/* Itinéraire visuel */}
                      <div className="flex items-center gap-2 mb-4 p-3 bg-secondary/60 rounded-lg">
                        <div className="text-center">
                          <div className="w-2 h-2 rounded-full bg-primary mx-auto mb-1" />
                          <p className="text-[10px] text-foreground font-bold font-[family-name:var(--font-syne)]">
                            {route.origin_city}
                          </p>
                          {route.origin_station ? (
                            <p className="text-[9px] text-primary/70 mt-0.5">{route.origin_station.name}</p>
                          ) : (
                            <p className="text-[9px] text-amber-700/80 mt-0.5">Aucune gare</p>
                          )}
                        </div>
                        <div className="flex-1 flex items-center">
                          <div className="flex-1 h-px bg-border relative">
                            <div className="absolute inset-0 flex items-center justify-center">
                              <span className="bg-card px-2 text-[10px] text-ink-secondary font-[family-name:var(--font-mono)]">
                                {route.distance_km} km
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="text-center">
                          <div className="w-2 h-2 rounded-full bg-emerald-500 mx-auto mb-1" />
                          <p className="text-[10px] text-foreground font-bold font-[family-name:var(--font-syne)]">
                            {route.destination_city}
                          </p>
                        </div>
                      </div>

                      {/* Stats */}
                      <div className="grid grid-cols-3 gap-3 text-center">
                        <div className="bg-secondary/60 rounded-lg p-2">
                          <p className="text-sm font-bold text-foreground font-[family-name:var(--font-syne)]">
                            {durationLabel(route.estimated_duration_min)}
                          </p>
                          <p className="text-[10px] text-ink-secondary mt-0.5">Durée</p>
                        </div>
                        <div className="bg-secondary/60 rounded-lg p-2">
                          <p className="text-sm font-bold text-emerald-700 font-[family-name:var(--font-syne)]">
                            {new Intl.NumberFormat('fr-FR').format(route.base_fare)}
                          </p>
                          <p className="text-[10px] text-ink-secondary mt-0.5">Tarif FCFA</p>
                        </div>
                        <div className="bg-secondary/60 rounded-lg p-2">
                          <p className="text-sm font-bold text-primary font-[family-name:var(--font-syne)]">
                            {departures.filter(d => d.route.id === route.id).length}
                          </p>
                          <p className="text-[10px] text-ink-secondary mt-0.5">Départs/jour</p>
                        </div>
                      </div>
                      {/* Arrêts intermédiaires (lignes dynamiques uniquement) */}
                      {route.is_dynamic && (
                        <div className="mt-4 pt-4 border-t border-border">
                          <p className="text-[10px] text-ink-secondary uppercase tracking-wider mb-2 font-[family-name:var(--font-syne)]">
                            Arrêts intermédiaires
                          </p>
                          {(route.stops ?? []).length === 0 ? (
                            <p className="text-[11px] text-ink-secondary">Aucun arrêt défini</p>
                          ) : (
                            <div className="space-y-1.5">
                              {[...(route.stops ?? [])].sort((a, b) => a.stop_order - b.stop_order).map(stop => (
                                <div key={stop.id} className="flex items-center justify-between gap-2 bg-secondary/60 rounded-lg px-2.5 py-1.5">
                                  <div className="min-w-0">
                                    <span className="text-[11px] font-bold text-foreground">{stop.stop_order}. {stop.city_name}</span>
                                    <span className="text-[10px] text-ink-secondary ml-2 font-[family-name:var(--font-mono)]">
                                      {stop.distance_from_origin_km} km · {new Intl.NumberFormat('fr-FR').format(stop.fare_from_origin)} F
                                    </span>
                                  </div>
                                  {canWrite && (
                                    <div className="flex gap-1 flex-shrink-0">
                                      <Button size="compact" variant="ghost" onClick={() => setEditingStop({ routeId: route.id, stop })} aria-label={`Modifier l'arrêt ${stop.city_name}`}>
                                        <Pencil className="w-3 h-3" />
                                      </Button>
                                      <Button size="compact" variant="ghost" onClick={() => handleDeleteStop(route.id, stop)} aria-label={`Supprimer l'arrêt ${stop.city_name}`}>
                                        <Trash2 className="w-3 h-3" />
                                      </Button>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                      {canWrite && route.is_dynamic && (
                        <div className="mt-3 flex gap-2">
                          <Button size="sm" variant="outline" onClick={() => { setSelectedRouteForStop(route.id); setShowStopForm(true); }}>
                            <Plus className="w-3.5 h-3.5" /> Arrêt
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── Tab Quais ── */}
          {activeTab === 'gates' && (
            <div className="flex-1 overflow-y-auto p-6">
              {canWrite && (
                <div className="mb-4 flex justify-end gap-2">
                  <Button size="sm" variant="outline" onClick={() => setShowCreateStation(true)}><Plus className="w-3.5 h-3.5" /> Gare</Button>
                  <Button size="sm" onClick={() => setShowCreateGate(true)}><Plus className="w-3.5 h-3.5" /> Quai</Button>
                </div>
              )}
              {stationsLoading || gatesLoading ? (
                <div className="space-y-4">
                  {Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
                </div>
              ) : stations.length === 0 ? (
                <div className="text-center py-20">
                  <TrainFront className="w-10 h-10 mx-auto mb-3 text-ink-secondary" strokeWidth={1.5} />
                  <p className="text-ink-secondary text-sm font-[family-name:var(--font-syne)]">Aucune gare définie</p>
                </div>
              ) : (
                <div className="space-y-5">
                  {stations.map(station => (
                    <div key={station.id} className="bg-card border border-border rounded-xl p-4">
                      <div className="flex items-center justify-between mb-3">
                        <div>
                          <p className="text-xs font-bold text-foreground font-[family-name:var(--font-syne)]">
                            {station.name}
                            {!station.is_active && <span className="ml-2 text-[9px] text-ink-secondary uppercase tracking-wider">Inactive</span>}
                          </p>
                          <p className="text-[10px] text-ink-secondary mt-0.5">{station.city}</p>
                        </div>
                        {canWrite && (
                          <div className="flex gap-1">
                            <Button size="compact" variant="ghost" onClick={() => setEditingStation(station)} aria-label={`Modifier la gare ${station.name}`}>
                              <Pencil className="w-3 h-3" />
                            </Button>
                            <Button size="compact" variant="ghost" onClick={() => handleDeleteStation(station)} aria-label={`Supprimer la gare ${station.name}`}>
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        )}
                      </div>
                      {(gatesByStationId[station.id] ?? []).length === 0 ? (
                        <p className="text-[11px] text-ink-secondary">Aucun quai défini</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {(gatesByStationId[station.id] ?? []).map(gate => (
                            <div
                              key={gate.id}
                              className={`flex items-center gap-2 rounded-lg border px-3 py-2 ${gate.is_active ? 'border-primary/30 bg-primary/10' : 'border-border bg-secondary'}`}
                            >
                              <span className={`text-xs font-bold font-[family-name:var(--font-mono)] ${gate.is_active ? 'text-primary' : 'text-ink-secondary'}`}>
                                {gate.gate_code}
                              </span>
                              {!gate.is_active && (
                                <span className="text-[9px] text-ink-secondary uppercase tracking-wider">Inactif</span>
                              )}
                              {canWrite && (
                                <div className="flex gap-1 ml-1">
                                  <Button size="compact" variant="ghost" onClick={() => setEditingGate(gate)} aria-label={`Modifier le quai ${gate.gate_code}`}>
                                    <Pencil className="w-3 h-3" />
                                  </Button>
                                  <Button size="compact" variant="ghost" onClick={() => handleDeleteGate(gate)} aria-label={`Supprimer le quai ${gate.gate_code}`}>
                                    <Trash2 className="w-3 h-3" />
                                  </Button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <PlanningDialog open={showCreateRoute} onOpenChange={setShowCreateRoute} title="Créer une ligne" description="Ajoutez une nouvelle ligne au réseau" wide>
        <FormCreateRoute onSuccess={() => { setShowCreateRoute(false); setActiveTab('routes'); }} />
      </PlanningDialog>

      <PlanningDialog open={showCreateDeparture} onOpenChange={setShowCreateDeparture} title="Créer un départ" description="Programmez un nouveau départ manuel" wide>
        <FormCreateDeparture onSuccess={() => { setShowCreateDeparture(false); }} />
      </PlanningDialog>

      <PlanningDialog open={showUpdateStatus} onOpenChange={setShowUpdateStatus} title="Mettre à jour un statut" description="Changez l'état d'un départ">
        <FormUpdateDepartureStatus onSuccess={() => { setShowUpdateStatus(false); mutateDepartures(); }} />
      </PlanningDialog>

      <PlanningDialog open={!!editingDeparture} onOpenChange={(v) => !v && setEditingDeparture(null)} title="Modifier le départ" description={editingDeparture?.route.name} wide>
        {editingDeparture && <FormEditDeparture departure={editingDeparture} onSuccess={() => { setEditingDeparture(null); mutateDepartures(); }} />}
      </PlanningDialog>

      <PlanningDialog open={!!statusDeparture} onOpenChange={(v) => !v && setStatusDeparture(null)} title="Changer de statut" description={statusDeparture?.route.name}>
        {statusDeparture && <FormChangeDepartureStatus departure={statusDeparture} onSuccess={() => { setStatusDeparture(null); mutateDepartures(); }} />}
      </PlanningDialog>

      <PlanningDialog
        open={showStopForm && !!selectedRouteForStop}
        onOpenChange={(v) => { if (!v) { setShowStopForm(false); setSelectedRouteForStop(null); } }}
        title="Ajouter un arrêt"
        description="Ajoutez un point intermédiaire à une ligne dynamique"
      >
        {selectedRouteForStop && (
          <FormAddRouteStop routeId={selectedRouteForStop} onSuccess={() => { setShowStopForm(false); setSelectedRouteForStop(null); mutateRoutes(); }} />
        )}
      </PlanningDialog>

      <PlanningDialog open={!!editingStop} onOpenChange={(v) => !v && setEditingStop(null)} title="Modifier un arrêt" description={editingStop?.stop.city_name}>
        {editingStop && (
          <FormEditRouteStop
            routeId={editingStop.routeId}
            stop={editingStop.stop}
            onSuccess={() => { setEditingStop(null); mutateRoutes(); }}
          />
        )}
      </PlanningDialog>

      <PlanningDialog open={showCreateGate} onOpenChange={setShowCreateGate} title="Créer un quai" description="Ajoutez un quai d'embarquement à une gare">
        <FormCreateGate onSuccess={() => { setShowCreateGate(false); mutateGates(); }} />
      </PlanningDialog>

      <PlanningDialog open={!!editingGate} onOpenChange={(v) => !v && setEditingGate(null)} title="Modifier un quai" description={editingGate ? `${editingGate.station?.name} · ${editingGate.gate_code}` : undefined}>
        {editingGate && <FormEditGate gate={editingGate} onSuccess={() => { setEditingGate(null); mutateGates(); }} />}
      </PlanningDialog>

      <PlanningDialog open={showCreateStation} onOpenChange={setShowCreateStation} title="Créer une gare" description="Ajoutez une nouvelle gare routière">
        <FormCreateStation onSuccess={() => { setShowCreateStation(false); mutateStations(); }} />
      </PlanningDialog>

      <PlanningDialog open={!!editingStation} onOpenChange={(v) => !v && setEditingStation(null)} title="Modifier une gare" description={editingStation?.name}>
        {editingStation && <FormEditStation station={editingStation} onSuccess={() => { setEditingStation(null); mutateStations(); }} />}
      </PlanningDialog>
    </div>
  );
}
