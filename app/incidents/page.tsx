'use client';

import { useState, useMemo } from 'react';
import {
  useIncidents, useIncidentDetail, useIncidentStats,
  useQualityDrivers, Incident, IncidentAction,
} from '@/hooks/useIncidents';
import { useDepartures } from '@/hooks/usePlanning';
import { FormCreateIncident, FormAddIncidentAction, FormUpdateIncidentStatus } from '@/components/incidents/IncidentForms';
import { usePermissions } from '@/lib/permissions';
import { Button } from '@/components/ui/button';
import { FormDialog } from '@/components/ui/dialog';
import {
  Wrench, Siren, User, CloudRain, ShieldAlert, ClipboardList,
  HeartPulse, Shield, Truck, Bus, Handshake,
  BarChart3, FileWarning, CircleCheck, ChevronLeft, Clock, Trophy, Medal, Plus, Check,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

// ── Configs ────────────────────────────────────────────────────────────────
// Fonds/bordures pastel + texte -700 (contraste AA sur fond clair ; les
// teintes -400/-500 d'origine étaient calibrées pour un fond sombre et
// tombent sous le seuil 4,5:1 sur blanc). Voir docs/audit-interface.md.
const SEVERITY_CFG = {
  low:      { label: 'Faible',   color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200', dot: 'bg-emerald-400', bar: 'bg-emerald-500' },
  medium:   { label: 'Moyen',    color: 'text-amber-700',   bg: 'bg-amber-50',   border: 'border-amber-200',   dot: 'bg-amber-400',   bar: 'bg-amber-500'   },
  high:     { label: 'Grave',    color: 'text-orange-700',  bg: 'bg-orange-50',  border: 'border-orange-200',  dot: 'bg-orange-400',  bar: 'bg-orange-500'  },
  critical: { label: 'Critique', color: 'text-red-700',     bg: 'bg-red-50',     border: 'border-red-200',    dot: 'bg-red-400',     bar: 'bg-red-500'     },
};

const STATUS_CFG = {
  open:          { label: 'Ouvert',        color: 'text-red-700',       bg: 'bg-red-50',    border: 'border-red-200'   },
  investigating: { label: 'Investigation', color: 'text-amber-700',     bg: 'bg-amber-50',  border: 'border-amber-200' },
  resolved:      { label: 'Résolu',        color: 'text-blue-700',      bg: 'bg-blue-50',   border: 'border-blue-200'  },
  closed:        { label: 'Clôturé',       color: 'text-ink-secondary', bg: 'bg-secondary', border: 'border-border'   },
};

const CATEGORY_CFG: Record<string, { icon: LucideIcon; label: string }> = {
  mechanical: { icon: Wrench,        label: 'Panne mécanique'   },
  accident:   { icon: Siren,         label: 'Accident'          },
  passenger:  { icon: User,          label: 'Incident passager' },
  road:       { icon: CloudRain,     label: 'Route / météo'     },
  driver:     { icon: ShieldAlert,   label: 'Incident chauffeur'},
  other:      { icon: ClipboardList, label: 'Autre'             },
};

const ACTION_ICONS: Record<string, LucideIcon> = {
  repair:              Wrench,
  medical:             HeartPulse,
  police:              Shield,
  tow:                 Truck,
  replacement_vehicle: Bus,
  passenger_support:   Handshake,
  other:               ClipboardList,
};

// ── Helpers ────────────────────────────────────────────────────────────────
function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('fr-FR', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  });
}

function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse bg-secondary rounded-lg ${className}`} />;
}

// ── Badge sévérité ─────────────────────────────────────────────────────────
function SeverityBadge({ severity }: { severity: string }) {
  const cfg = SEVERITY_CFG[severity as keyof typeof SEVERITY_CFG] || SEVERITY_CFG.low;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${cfg.bg} ${cfg.color} ${cfg.border}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot} ${severity === 'critical' ? 'animate-pulse' : ''}`} />
      {cfg.label}
    </span>
  );
}

// ── Badge statut ───────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CFG[status as keyof typeof STATUS_CFG] || STATUS_CFG.open;
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border ${cfg.bg} ${cfg.color} ${cfg.border}`}>
      {cfg.label}
    </span>
  );
}

// ── Carte incident (liste) ─────────────────────────────────────────────────
function IncidentCard({ incident, selected, onClick }: {
  incident: Incident;
  selected: boolean;
  onClick: () => void;
}) {
  const sev = SEVERITY_CFG[incident.severity as keyof typeof SEVERITY_CFG] || SEVERITY_CFG.low;
  const cat = CATEGORY_CFG[incident.category] || CATEGORY_CFG.other;

  return (
    <button
      onClick={onClick}
      className={`w-full text-left p-4 rounded-xl border transition-all
        ${selected
          ? `${sev.bg} ${sev.border} shadow-lg`
          : `bg-card hover:bg-secondary hover:border-border
             ${incident.severity === 'critical' ? 'border-red-200' : 'border-border'}`
        }`}
    >
      <div className="flex items-start gap-3">
        <cat.icon className="w-5 h-5 flex-shrink-0 mt-0.5 text-ink-secondary" />
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-1">
            <p className="text-xs font-bold text-foreground font-[family-name:var(--font-syne)] leading-snug truncate">
              {incident.title}
            </p>
          </div>
          <p className="text-[10px] text-ink-secondary font-[family-name:var(--font-mono)] mb-2">
            {incident.reference} · {formatDate(incident.occurred_at)}
          </p>
          <div className="flex items-center gap-2 flex-wrap">
            <SeverityBadge severity={incident.severity} />
            <StatusBadge status={incident.status} />
          </div>
          {incident.vehicle && (
            <p className="text-[10px] text-ink-secondary mt-2">
              {incident.vehicle.plate_number} · {incident.driver?.first_name} {incident.driver?.last_name}
            </p>
          )}
        </div>
      </div>
    </button>
  );
}

// ── Panel détail incident ──────────────────────────────────────────────────
function IncidentDetail({ incidentId }: { incidentId: number }) {
  const { data: incident, isLoading } = useIncidentDetail(incidentId);

  if (isLoading) return (
    <div className="p-6 space-y-4">
      <Skeleton className="h-32" />
      <Skeleton className="h-48" />
    </div>
  );

  if (!incident) return (
    <div className="flex items-center justify-center h-full">
      <p className="text-ink-secondary text-sm">Erreur de chargement</p>
    </div>
  );

  const sev = SEVERITY_CFG[incident.severity as keyof typeof SEVERITY_CFG] || SEVERITY_CFG.low;
  const cat = CATEGORY_CFG[incident.category] || CATEGORY_CFG.other;
  const totalCost = (incident.actions ?? []).reduce((a, b) => a + (b.cost_fcfa ?? 0), 0);

  return (
    <div className="h-full overflow-y-auto">
      {/* Header */}
      <div className={`p-5 border-b border-border ${sev.bg}`}>
        <div className="flex items-start gap-3 mb-3">
          <cat.icon className="w-6 h-6 text-ink-secondary" />
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] text-ink-secondary font-[family-name:var(--font-mono)]">
                {incident.reference}
              </span>
              <StatusBadge status={incident.status} />
            </div>
            <h2 className="text-base font-bold text-foreground font-[family-name:var(--font-syne)] leading-snug">
              {incident.title}
            </h2>
          </div>
          <SeverityBadge severity={incident.severity} />
        </div>

        {/* Méta */}
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <p className="text-ink-secondary text-[10px] uppercase tracking-wider mb-0.5">Survenu le</p>
            <p className="text-foreground font-[family-name:var(--font-mono)]">
              {formatDateTime(incident.occurred_at)}
            </p>
          </div>
          {incident.location && (
            <div>
              <p className="text-ink-secondary text-[10px] uppercase tracking-wider mb-0.5">Lieu</p>
              <p className="text-foreground">{incident.location}</p>
            </div>
          )}
          {incident.vehicle && (
            <div>
              <p className="text-ink-secondary text-[10px] uppercase tracking-wider mb-0.5">Véhicule</p>
              <p className="text-foreground font-[family-name:var(--font-mono)]">
                {incident.vehicle.plate_number}
                <span className="text-ink-secondary"> · {incident.vehicle.model}</span>
              </p>
            </div>
          )}
          {incident.driver && (
            <div>
              <p className="text-ink-secondary text-[10px] uppercase tracking-wider mb-0.5">Chauffeur</p>
              <p className="text-foreground">
                {incident.driver.first_name} {incident.driver.last_name}
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="p-5 space-y-4">
        {/* Description */}
        <div className="bg-card border border-border rounded-xl p-4">
          <p className="text-[10px] text-ink-secondary uppercase tracking-widest mb-2 font-[family-name:var(--font-syne)]">
            Description
          </p>
          <p className="text-sm text-foreground leading-relaxed">{incident.description}</p>
        </div>

        {/* Impact financier */}
        {(incident.financial_impact_fcfa !== null || totalCost > 0) && (
          <div className="bg-card border border-orange-200 rounded-xl p-4">
            <p className="text-[10px] text-ink-secondary uppercase tracking-widest mb-2 font-[family-name:var(--font-syne)]">
              Impact financier
            </p>
            <p className="text-2xl font-bold text-orange-700 font-[family-name:var(--font-syne)]">
              {new Intl.NumberFormat('fr-FR').format(incident.financial_impact_fcfa ?? totalCost)} FCFA
            </p>
          </div>
        )}

        {/* Actions correctives */}
        {incident.actions && incident.actions.length > 0 && (
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-[10px] text-ink-secondary uppercase tracking-widest mb-3 font-[family-name:var(--font-syne)]">
              Actions correctives ({incident.actions.length})
            </p>
            <div className="space-y-3">
              {incident.actions.map((action, i) => {
                const ActionIcon = ACTION_ICONS[action.action_type] || ClipboardList;
                return (
                  <div key={action.id} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <ActionIcon className="w-4 h-4 text-ink-secondary" />
                      {i < (incident.actions?.length ?? 0) - 1 && (
                        <div className="w-px flex-1 bg-border mt-1" />
                      )}
                    </div>
                    <div className="flex-1 pb-3">
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-xs font-bold text-foreground font-[family-name:var(--font-syne)]">
                          {action.description}
                        </p>
                        {action.cost_fcfa && action.cost_fcfa > 0 && (
                          <span className="text-[11px] text-orange-700 font-bold font-[family-name:var(--font-mono)] flex-shrink-0 ml-2">
                            {new Intl.NumberFormat('fr-FR').format(action.cost_fcfa)} F
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-ink-secondary font-[family-name:var(--font-mono)]">
                        {formatDateTime(action.taken_at)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Résolution */}
        {incident.resolution_notes && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
            <p className="text-[10px] text-blue-700 uppercase tracking-widest mb-2 font-[family-name:var(--font-syne)] flex items-center gap-1">
              <Check className="w-3 h-3" /> Résolution — {incident.resolved_at ? formatDate(incident.resolved_at) : ''}
            </p>
            <p className="text-sm text-foreground leading-relaxed">{incident.resolution_notes}</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Panel statistiques + qualité ───────────────────────────────────────────
function StatsPanel() {
  const { data: stats, isLoading: statsLoading } = useIncidentStats();
  const { data: quality, isLoading: qualLoading } = useQualityDrivers();
  // Réutilise l'endpoint départs existant (delay_minutes déjà exposé par
  // DepartureResource) — pas de nouveau contrôleur, tout est calculé ici.
  const { data: arrivedData, isLoading: punctLoading } = useDepartures({ status: 'arrived', per_page: '100' });

  const punctuality = useMemo(() => {
    const deps = (arrivedData?.data ?? []).filter(d => d.delay_minutes !== null);
    if (!deps.length) return null;

    const avgDelay = deps.reduce((sum, d) => sum + (d.delay_minutes ?? 0), 0) / deps.length;
    const onTimeCount = deps.filter(d => (d.delay_minutes ?? 0) <= 5).length;
    const onTimePct = Math.round((onTimeCount / deps.length) * 100);

    const byRoute: Record<string, { code: string; name: string; totalDelay: number; count: number }> = {};
    for (const d of deps) {
      const key = d.route.code;
      byRoute[key] ??= { code: d.route.code, name: d.route.name, totalDelay: 0, count: 0 };
      byRoute[key].totalDelay += d.delay_minutes ?? 0;
      byRoute[key].count += 1;
    }
    const routes = Object.values(byRoute)
      .map(r => ({ ...r, avgDelay: r.totalDelay / r.count }))
      .sort((a, b) => b.avgDelay - a.avgDelay);

    return { avgDelay, onTimePct, sampleSize: deps.length, routes };
  }, [arrivedData]);

  return (
    <div className="h-full overflow-y-auto p-5 space-y-4">

      {/* KPIs incidents */}
      {statsLoading ? (
        <div className="grid grid-cols-2 gap-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20" />)}
        </div>
      ) : stats ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Incidents ouverts', value: stats.open_count,     color: 'text-red-700',     border: 'border-t-red-500'    },
              { label: 'Critiques actifs',  value: stats.critical_count, color: 'text-orange-700',   border: 'border-t-orange-500' },
              { label: 'Ce mois',           value: stats.this_month,     color: 'text-blue-700',     border: 'border-t-blue-500'   },
              { label: 'Résolution moy.',   value: stats.avg_resolution_hours ? `${Math.round(stats.avg_resolution_hours)}h` : '—', color: 'text-foreground', border: 'border-t-border' },
            ].map(kpi => (
              <div key={kpi.label} className={`bg-card border border-border border-t-2 ${kpi.border} rounded-xl p-4`}>
                <p className="text-[10px] text-ink-secondary uppercase tracking-widest mb-2 font-[family-name:var(--font-syne)]">
                  {kpi.label}
                </p>
                <p className={`text-2xl font-bold font-[family-name:var(--font-syne)] ${kpi.color}`}>
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>

          {/* Par catégorie */}
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-[10px] text-ink-secondary uppercase tracking-widest mb-3 font-[family-name:var(--font-syne)]">
              Par catégorie
            </p>
            <div className="space-y-2">
              {Object.entries(stats.by_category).map(([cat, count]) => {
                const cfg    = CATEGORY_CFG[cat] || CATEGORY_CFG.other;
                const total  = Object.values(stats.by_category).reduce((a, b) => a + b, 0);
                const pct    = total > 0 ? Math.round((count / total) * 100) : 0;
                return (
                  <div key={cat} className="flex items-center gap-3 text-xs">
                    <cfg.icon className="w-4 h-4 flex-shrink-0 text-ink-secondary" />
                    <span className="text-ink-secondary flex-1 font-[family-name:var(--font-syne)]">{cfg.label}</span>
                    <div className="w-24 h-1.5 bg-secondary rounded-full overflow-hidden">
                      <div className="h-full bg-slate-500 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-ink-secondary font-[family-name:var(--font-mono)] w-4 text-right">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Par sévérité */}
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-[10px] text-ink-secondary uppercase tracking-widest mb-3 font-[family-name:var(--font-syne)]">
              Par sévérité
            </p>
            <div className="space-y-2">
              {(['critical', 'high', 'medium', 'low'] as const).map(sev => {
                const count = stats.by_severity[sev] ?? 0;
                const total = Object.values(stats.by_severity).reduce((a, b) => a + b, 0);
                const pct   = total > 0 ? Math.round((count / total) * 100) : 0;
                const cfg   = SEVERITY_CFG[sev];
                return (
                  <div key={sev} className="flex items-center gap-3 text-xs">
                    <span className={`w-2 h-2 rounded-full ${cfg.dot} flex-shrink-0`} />
                    <span className={`flex-1 font-[family-name:var(--font-syne)] ${cfg.color}`}>{cfg.label}</span>
                    <div className="w-24 h-1.5 bg-secondary rounded-full overflow-hidden">
                      <div className={`h-full ${cfg.bar} rounded-full`} style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-ink-secondary font-[family-name:var(--font-mono)] w-4 text-right">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      ) : null}

      {/* Ponctualité — écarts départs réels vs prévus */}
      <div className="bg-card border border-border rounded-xl p-4">
        <p className="text-[10px] text-ink-secondary uppercase tracking-widest mb-3 font-[family-name:var(--font-syne)] flex items-center gap-1.5">
          <Clock className="w-3 h-3" /> Ponctualité — réel vs prévu
        </p>
        {punctLoading ? (
          <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
        ) : !punctuality ? (
          <p className="text-ink-secondary text-xs text-center py-4">Aucun départ arrivé à analyser</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="text-center">
                <p className={`text-xl font-bold font-[family-name:var(--font-syne)] ${punctuality.avgDelay <= 5 ? 'text-emerald-700' : punctuality.avgDelay <= 15 ? 'text-amber-700' : 'text-red-700'}`}>
                  {punctuality.avgDelay > 0 ? '+' : ''}{Math.round(punctuality.avgDelay)}min
                </p>
                <p className="text-[10px] text-ink-secondary mt-0.5">Retard moyen</p>
              </div>
              <div className="text-center">
                <p className={`text-xl font-bold font-[family-name:var(--font-syne)] ${punctuality.onTimePct >= 80 ? 'text-emerald-700' : punctuality.onTimePct >= 50 ? 'text-amber-700' : 'text-red-700'}`}>
                  {punctuality.onTimePct}%
                </p>
                <p className="text-[10px] text-ink-secondary mt-0.5">À l'heure (±5min)</p>
              </div>
            </div>
            <p className="text-[10px] text-ink-secondary uppercase tracking-wider mb-2">Par ligne (pires en premier)</p>
            <div className="space-y-2">
              {punctuality.routes.slice(0, 6).map(r => (
                <div key={r.code} className="flex items-center gap-3 text-xs">
                  <span className="text-ink-secondary flex-1 font-[family-name:var(--font-syne)] truncate">{r.code} · {r.name}</span>
                  <span className={`font-[family-name:var(--font-mono)] font-bold ${r.avgDelay <= 5 ? 'text-emerald-700' : r.avgDelay <= 15 ? 'text-amber-700' : 'text-red-700'}`}>
                    {r.avgDelay > 0 ? '+' : ''}{Math.round(r.avgDelay)}min
                  </span>
                  <span className="text-ink-secondary text-[10px] w-10 text-right">({r.count})</span>
                </div>
              ))}
            </div>
            <p className="text-[10px] text-ink-secondary mt-3 font-[family-name:var(--font-mono)]">
              Basé sur les {punctuality.sampleSize} derniers départs arrivés
            </p>
          </>
        )}
      </div>

      {/* Scores qualité chauffeurs */}
      <div className="bg-card border border-border rounded-xl p-4">
        <p className="text-[10px] text-ink-secondary uppercase tracking-widest mb-3 font-[family-name:var(--font-syne)] flex items-center gap-1.5">
          <Trophy className="w-3 h-3" /> Score qualité chauffeurs — ce mois
        </p>
        {qualLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10" />)}
          </div>
        ) : !quality?.data.length ? (
          <p className="text-ink-secondary text-xs text-center py-4">
            Scores calculés le 1er de chaque mois
          </p>
        ) : (
          <div className="space-y-2">
            {quality.data.slice(0, 6).map((entry, i) => {
              const score  = entry.quality_score;
              const color  = score >= 90 ? 'text-emerald-700' : score >= 70 ? 'text-blue-700' : score >= 50 ? 'text-amber-700' : 'text-red-700';
              const bar    = score >= 90 ? 'bg-emerald-500' : score >= 70 ? 'bg-blue-500' : score >= 50 ? 'bg-amber-500' : 'bg-red-500';
              const medal  = i === 0 ? <Trophy className="w-4 h-4 text-amber-600" /> : i === 1 ? <Medal className="w-4 h-4 text-ink-secondary" /> : i === 2 ? <Medal className="w-4 h-4 text-orange-700" /> : null;

              return (
                <div key={entry.id} className="flex items-center gap-3">
                  <span className="w-5 flex-shrink-0 flex items-center justify-center">
                    {medal || <span className="text-[10px] text-ink-secondary font-[family-name:var(--font-mono)]">#{i + 1}</span>}
                  </span>
                  <div className="w-7 h-7 rounded-full bg-secondary flex items-center justify-center text-[10px] text-ink-secondary font-bold flex-shrink-0">
                    {entry.driver?.first_name?.[0]}{entry.driver?.last_name?.[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-foreground truncate font-[family-name:var(--font-syne)]">
                      {entry.driver?.first_name} {entry.driver?.last_name}
                    </p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <div className="flex-1 h-1 bg-secondary rounded-full overflow-hidden">
                        <div className={`h-full ${bar} rounded-full`} style={{ width: `${score}%` }} />
                      </div>
                    </div>
                  </div>
                  <span className={`text-sm font-bold font-[family-name:var(--font-mono)] flex-shrink-0 ${color}`}>
                    {Math.round(score)}
                  </span>
                  {entry.incidents_count > 0 && (
                    <span className="text-[10px] text-ink-secondary flex-shrink-0">
                      {entry.incidents_count} inc.
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
// PAGE INCIDENTS
// ══════════════════════════════════════════════════════════════════════════
export default function IncidentsPage() {
  const { can } = usePermissions();
  const canReport = can('incidentsReport');
  const canManage = can('incidentsManage');
  const [selectedIncident, setSelectedIncident] = useState<number | null>(null);
  const [severityFilter, setSeverityFilter]     = useState('');
  const [statusFilter, setStatusFilter]         = useState('');
  const [categoryFilter, setCategoryFilter]     = useState('');
  const [searchQuery, setSearchQuery]           = useState('');
  const [rightPanel, setRightPanel]             = useState<'stats' | 'detail'>('stats');
  // Mobile (< lg) : liste et panneau droit ne s'affichent jamais côte à côte,
  // faute de place — un seul visible à la fois, comme un pattern master-detail.
  const [mobileShowList, setMobileShowList]     = useState(true);
  const [showCreateIncident, setShowCreateIncident] = useState(false);
  const [showActionForm, setShowActionForm] = useState(false);
  const [showStatusForm, setShowStatusForm] = useState(false);

  const params: Record<string, string> = {};
  if (severityFilter)  params.severity = severityFilter;
  if (statusFilter)    params.status   = statusFilter;
  if (categoryFilter)  params.category = categoryFilter;

  const { data: incidentsData, isLoading, mutate } = useIncidents(params);
  const incidents = incidentsData?.data ?? [];

  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return incidents;
    const q = searchQuery.toLowerCase();
    return incidents.filter(i =>
      i.title.toLowerCase().includes(q) ||
      i.reference.toLowerCase().includes(q) ||
      (i.location ?? '').toLowerCase().includes(q) ||
      (i.vehicle?.plate_number ?? '').toLowerCase().includes(q)
    );
  }, [incidents, searchQuery]);

  const stats = useMemo(() => ({
    total:    incidents.length,
    open:     incidents.filter(i => i.status === 'open').length,
    critical: incidents.filter(i => i.severity === 'critical').length,
    resolved: incidents.filter(i => ['resolved', 'closed'].includes(i.status)).length,
  }), [incidents]);

  const handleSelect = (id: number) => {
    const next = selectedIncident === id ? null : id;
    setSelectedIncident(next);
    setRightPanel('detail');
    setMobileShowList(next === null); // rien sélectionné → retour à la liste sur mobile
  };

  const showStatsOnMobile = () => {
    setRightPanel('stats');
    setMobileShowList(false);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="min-h-14 border-b border-border bg-card flex flex-wrap items-center gap-y-2 px-4 sm:px-6 gap-4 py-2">
        <div>
          <h1 className="text-sm font-bold text-foreground tracking-widest uppercase font-[family-name:var(--font-syne)]">
            Incidents & Qualité
          </h1>
          <p className="text-xs text-ink-secondary hidden sm:block">Contrôle qualité opérationnel</p>
        </div>

        <div className="ml-auto flex items-center gap-2">
          {canReport && (
            <Button size="sm" onClick={() => setShowCreateIncident(true)}>
              <Plus className="w-3.5 h-3.5" /> Déclarer
            </Button>
          )}
          {selectedIncident && (
            <>
              {canReport && (
                <Button size="sm" onClick={() => setShowActionForm(true)}>
                  <Plus className="w-3.5 h-3.5" /> Action
                </Button>
              )}
              {canManage && (
                <Button size="sm" variant="outline" onClick={() => setShowStatusForm(true)}>
                  État
                </Button>
              )}
            </>
          )}
        </div>

        {/* KPIs — cachés en dessous de lg, déjà couverts par le panneau Statistiques */}
        <div className="hidden lg:flex items-center gap-3">
          {[
            { label: 'Total',    value: stats.total,    color: 'text-ink-secondary' },
            { label: 'Ouverts',  value: stats.open,     color: 'text-red-700'       },
            { label: 'Critiques',value: stats.critical, color: 'text-orange-700'    },
            { label: 'Résolus',  value: stats.resolved, color: 'text-emerald-700'   },
          ].map(s => (
            <div key={s.label} className="text-center px-3 border-l border-border first:border-0">
              <p className={`text-lg font-bold font-[family-name:var(--font-syne)] ${s.color}`}>{s.value}</p>
              <p className="text-[10px] text-ink-secondary uppercase tracking-wider">{s.label}</p>
            </div>
          ))}
        </div>
      </header>

      <div className="flex flex-col lg:flex-row lg:h-[calc(100vh-3.5rem)]">

        {/* ── Sidebar incidents ── */}
        <aside className={`${mobileShowList ? 'flex' : 'hidden'} lg:flex flex-col w-full lg:w-80 flex-shrink-0 border-r border-border bg-card`}>
          {/* Filtres */}
          <div className="p-3 border-b border-border space-y-2">
            <button
              onClick={showStatsOnMobile}
              className="lg:hidden w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-ink-secondary hover:text-foreground bg-secondary rounded-lg px-3 py-2"
            >
              <BarChart3 className="w-3.5 h-3.5" /> Voir les statistiques & la qualité
            </button>
            <input
              type="text"
              placeholder="Référence, titre, lieu, véhicule..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="input text-xs font-[family-name:var(--font-syne)]"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={severityFilter}
                onChange={e => setSeverityFilter(e.target.value)}
                className="input text-xs font-[family-name:var(--font-syne)]"
              >
                <option value="">Sévérité</option>
                <option value="critical">Critique</option>
                <option value="high">Grave</option>
                <option value="medium">Moyen</option>
                <option value="low">Faible</option>
              </select>
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="input text-xs font-[family-name:var(--font-syne)]"
              >
                <option value="">Statut</option>
                <option value="open">Ouvert</option>
                <option value="investigating">Investigation</option>
                <option value="resolved">Résolu</option>
                <option value="closed">Clôturé</option>
              </select>
            </div>
            <select
              value={categoryFilter}
              onChange={e => setCategoryFilter(e.target.value)}
              className="input text-xs font-[family-name:var(--font-syne)]"
            >
              <option value="">Toutes catégories</option>
              <option value="mechanical">Panne mécanique</option>
              <option value="accident">Accident</option>
              <option value="passenger">Incident passager</option>
              <option value="road">Route / météo</option>
              <option value="driver">Incident chauffeur</option>
              <option value="other">Autre</option>
            </select>
            <p className="text-[10px] text-ink-secondary font-[family-name:var(--font-mono)] text-right">
              {filtered.length} résultat{filtered.length > 1 ? 's' : ''}
            </p>
          </div>

          {/* Liste */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-28" />)
            ) : filtered.length === 0 ? (
              <div className="text-center py-10">
                <CircleCheck className="w-6 h-6 mx-auto mb-2 text-ink-secondary" />
                <p className="text-ink-secondary text-xs">Aucun incident trouvé</p>
              </div>
            ) : (
              filtered.map(incident => (
                <IncidentCard
                  key={incident.id}
                  incident={incident}
                  selected={selectedIncident === incident.id}
                  onClick={() => handleSelect(incident.id)}
                />
              ))
            )}
          </div>
        </aside>

        {/* ── Panel droit ── */}
        <div className={`${mobileShowList ? 'hidden' : 'flex'} lg:flex flex-1 flex-col overflow-hidden bg-background`}>
          {/* Retour — mobile uniquement */}
          <button
            onClick={() => setMobileShowList(true)}
            className="lg:hidden flex items-center gap-1.5 px-4 py-2.5 border-b border-border bg-card text-xs text-ink-secondary hover:text-foreground"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Retour à la liste
          </button>

          {/* Tabs */}
          <div className="flex border-b border-border px-4 bg-card">
            <button
              onClick={() => setRightPanel('stats')}
              className={`flex items-center gap-1.5 px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all font-[family-name:var(--font-syne)]
                ${rightPanel === 'stats'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-ink-secondary hover:text-foreground'
                }`}
            >
              <BarChart3 className="w-3.5 h-3.5" /> Statistiques & Qualité
            </button>
            {selectedIncident && (
              <button
                onClick={() => setRightPanel('detail')}
                className={`flex items-center gap-1.5 px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all font-[family-name:var(--font-syne)]
                  ${rightPanel === 'detail'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-ink-secondary hover:text-foreground'
                  }`}
              >
                <FileWarning className="w-3.5 h-3.5" /> Détail incident
              </button>
            )}
          </div>

          {/* Contenu */}
          <div className="flex-1 overflow-hidden">
            {rightPanel === 'stats' && <StatsPanel />}
            {rightPanel === 'detail' && selectedIncident && (
              <IncidentDetail incidentId={selectedIncident} />
            )}
            {rightPanel === 'detail' && !selectedIncident && (
              <div className="flex flex-col items-center justify-center h-full text-center p-8">
                <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center mb-4">
                  <FileWarning className="w-7 h-7 text-ink-secondary" />
                </div>
                <p className="text-ink-secondary text-sm font-[family-name:var(--font-syne)]">
                  Sélectionner un incident
                </p>
                <p className="text-ink-secondary text-xs mt-1">
                  Cliquez sur un incident dans la liste pour voir son détail
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      <FormDialog open={showCreateIncident} onOpenChange={setShowCreateIncident} title="Déclarer un incident" description="Signalez un nouvel incident" wide>
        <FormCreateIncident onSuccess={() => { setShowCreateIncident(false); mutate(); }} />
      </FormDialog>

      <FormDialog open={showActionForm} onOpenChange={setShowActionForm} title="Ajouter une action corrective" description={selectedIncident ? `Incident #${selectedIncident}` : undefined}>
        {selectedIncident && <FormAddIncidentAction incidentId={selectedIncident} onSuccess={() => { setShowActionForm(false); mutate(); }} />}
      </FormDialog>

      <FormDialog open={showStatusForm} onOpenChange={setShowStatusForm} title="Changer le statut" description={selectedIncident ? `Incident #${selectedIncident}` : undefined}>
        {selectedIncident && <FormUpdateIncidentStatus incidentId={selectedIncident} onSuccess={() => { setShowStatusForm(false); mutate(); }} />}
      </FormDialog>
    </div>
  );
}
