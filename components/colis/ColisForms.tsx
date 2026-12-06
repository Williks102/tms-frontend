'use client';

import { useMemo, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { Field } from '@/components/ui/Field';
import { Button } from '@/components/ui/button';
import { useRoutes, useDepartures } from '@/hooks/usePlanning';
import { Parcel, useParcelQuote } from '@/hooks/useColis';
import { PrintParcelReceiptButton } from './PrintParcelReceiptButton';

interface ColisFormsProps {
  onSuccess?: () => void;
}

const CATEGORY_OPTIONS = [
  { value: 'standard',   label: 'Standard' },
  { value: 'fragile',    label: 'Fragile' },
  { value: 'perissable', label: 'Périssable' },
  { value: 'liquide',    label: 'Liquide' },
];

function formatFCFA(n: number): string {
  return new Intl.NumberFormat('fr-FR').format(Math.round(n)) + ' FCFA';
}

// ── Enregistrer un colis ────────────────────────────────────────────────────
export function FormRegisterParcel({ onSuccess }: ColisFormsProps) {
  const [routeId, setRouteId] = useState('');
  const [form, setForm] = useState({
    departure_id: '',
    sender_name: '', sender_phone: '',
    recipient_name: '', recipient_phone: '',
    category: 'standard',
    description: '',
    weight_kg: '',
    declared_value_fcfa: '',
    payment_responsibility: 'expediteur',
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [created, setCreated] = useState<Parcel | null>(null);

  const { data: routesData }     = useRoutes({});
  const { data: departuresData } = useDepartures(routeId ? { route_id: routeId, per_page: '50' } : {});

  const routes = routesData?.data ?? [];
  const openDepartures = useMemo(() => (departuresData?.data ?? [])
    .filter(d => d.status === 'scheduled' || d.status === 'boarding')
    .sort((a, b) => new Date(a.departure_datetime).getTime() - new Date(b.departure_datetime).getTime()),
    [departuresData]
  );
  const selectedDeparture = openDepartures.find(d => String(d.id) === form.departure_id) ?? null;
  const cargoRemaining = selectedDeparture?.cargo_capacity_kg != null
    ? selectedDeparture.cargo_capacity_kg - (selectedDeparture.cargo_used_kg ?? 0)
    : null;
  // Le départ est optionnel : la ligne suffit pour enregistrer le colis
  // (statut 'a_affecter'), le départ précis pouvant être affecté plus tard
  // une fois programmé — voir FormAssignDeparture.
  const canSubmit = !!routeId && (!form.departure_id || cargoRemaining !== null);

  const { quote } = useParcelQuote(Number(form.weight_kg) || 0, Number(form.declared_value_fcfa) || 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    try {
      const result = await apiFetch<{ parcel: Parcel }>('/colis', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          route_id: Number(routeId),
          departure_id: form.departure_id ? Number(form.departure_id) : null,
          weight_kg: Number(form.weight_kg),
          declared_value_fcfa: Number(form.declared_value_fcfa),
          description: form.description || null,
        }),
      } as RequestInit);
      setCreated(result.parcel);
    } catch (err: any) {
      setMessage(err.message || 'Erreur lors de l\'enregistrement');
    } finally {
      setLoading(false);
    }
  };

  if (created) {
    return (
      <div className="space-y-3">
        <p className="text-xs text-emerald-700">Colis {created.tracking_number} enregistré avec succès</p>
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
          <p className="text-[11px] text-amber-700 mb-1">Code de retrait — à communiquer au destinataire :</p>
          <p className="text-lg font-black text-foreground font-[family-name:var(--font-mono)] tracking-widest select-all">
            {created.pickup_code}
          </p>
        </div>
        <PrintParcelReceiptButton parcel={created} className="w-full inline-flex items-center justify-center rounded-lg border border-border bg-transparent px-3 py-2 text-sm font-semibold text-foreground hover:bg-secondary text-center" />
        <Button
          type="button"
          onClick={() => { setCreated(null); setForm({ ...form, departure_id: '', sender_name: '', sender_phone: '', recipient_name: '', recipient_phone: '', description: '', weight_kg: '', declared_value_fcfa: '' }); onSuccess?.(); }}
          className="w-full"
        >
          Terminer
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {message && <p className="text-xs text-red-700">{message}</p>}

      <div className="grid grid-cols-2 gap-3">
        <Field label="Trajet">
          <select className="input" value={routeId} onChange={(e) => { setRouteId(e.target.value); setForm({ ...form, departure_id: '' }); }}>
            <option value="">Choisir un trajet</option>
            {routes.map(r => <option key={r.id} value={r.id}>{r.code} · {r.origin_city} → {r.destination_city}</option>)}
          </select>
        </Field>
        <Field label="Départ" description="Optionnel — laissez vide si pas encore programmé">
          <select className="input" value={form.departure_id} disabled={!routeId} onChange={(e) => setForm({ ...form, departure_id: e.target.value })}>
            <option value="">{!routeId ? 'Choisissez un trajet d’abord' : 'Pas encore connu'}</option>
            {openDepartures.map(d => (
              <option key={d.id} value={d.id}>
                {new Date(d.departure_datetime).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {!form.departure_id && routeId && (
        <p className="text-[11px] text-ink-secondary bg-secondary border border-border rounded-lg px-3 py-2">
          Le colis sera enregistré sur la ligne, en attente d&apos;affectation à un départ — à faire plus tard depuis la fiche du colis.
        </p>
      )}

      {selectedDeparture && (
        cargoRemaining === null ? (
          <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            Ce véhicule n&apos;a pas de capacité fret configurée — impossible d&apos;enregistrer un colis sur ce départ.
          </p>
        ) : (
          <p className="text-[11px] text-ink-secondary">Capacité fret restante : {cargoRemaining} kg</p>
        )
      )}

      <div className="grid grid-cols-2 gap-3">
        <Field label="Nom de l'expéditeur">
          <input required className="input" value={form.sender_name} onChange={(e) => setForm({ ...form, sender_name: e.target.value })} />
        </Field>
        <Field label="Téléphone expéditeur">
          <input required className="input" value={form.sender_phone} onChange={(e) => setForm({ ...form, sender_phone: e.target.value })} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Nom du destinataire">
          <input required className="input" value={form.recipient_name} onChange={(e) => setForm({ ...form, recipient_name: e.target.value })} />
        </Field>
        <Field label="Téléphone destinataire">
          <input required className="input" value={form.recipient_phone} onChange={(e) => setForm({ ...form, recipient_phone: e.target.value })} />
        </Field>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Field label="Catégorie">
          <select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {CATEGORY_OPTIONS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </Field>
        <Field label="Poids (kg)">
          <input required type="number" min={0.1} step={0.1} className="input" value={form.weight_kg} onChange={(e) => setForm({ ...form, weight_kg: e.target.value })} />
        </Field>
        <Field label="Valeur déclarée (FCFA)">
          <input required type="number" min={0} className="input" value={form.declared_value_fcfa} onChange={(e) => setForm({ ...form, declared_value_fcfa: e.target.value })} />
        </Field>
      </div>

      <Field label="Description" description="Optionnel">
        <textarea className="input" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      </Field>

      <Field label="Qui paie le transport ?">
        <div className="flex gap-4 text-xs text-foreground">
          <label className="flex items-center gap-1.5">
            <input type="radio" checked={form.payment_responsibility === 'expediteur'} onChange={() => setForm({ ...form, payment_responsibility: 'expediteur' })} />
            Expéditeur (port payé)
          </label>
          <label className="flex items-center gap-1.5">
            <input type="radio" checked={form.payment_responsibility === 'destinataire'} onChange={() => setForm({ ...form, payment_responsibility: 'destinataire' })} />
            Destinataire (port dû)
          </label>
        </div>
      </Field>

      {quote && (
        <div className="text-xs rounded-lg px-3 py-2 bg-secondary text-foreground">
          Transport: {formatFCFA(quote.transport_fee_fcfa)} — Assurance: {formatFCFA(quote.insurance_fee_fcfa)} — <span className="font-bold text-foreground">Total: {formatFCFA(quote.total_fee_fcfa)}</span>
        </div>
      )}

      <Button type="submit" disabled={loading || !canSubmit} className="w-full">
        {loading ? 'Enregistrement...' : 'Enregistrer le colis'}
      </Button>
    </form>
  );
}

// ── Affecter un départ (colis 'a_affecter') ─────────────────────────────────
export function FormAssignDeparture({ parcel, onSuccess }: ColisFormsProps & { parcel: Parcel }) {
  const [departureId, setDepartureId] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const { data: departuresData } = useDepartures({ route_id: String(parcel.route_id), per_page: '50' });
  const openDepartures = useMemo(() => (departuresData?.data ?? [])
    .filter(d => d.status === 'scheduled' || d.status === 'boarding')
    .sort((a, b) => new Date(a.departure_datetime).getTime() - new Date(b.departure_datetime).getTime()),
    [departuresData]
  );
  const selectedDeparture = openDepartures.find(d => String(d.id) === departureId) ?? null;
  const cargoRemaining = selectedDeparture?.cargo_capacity_kg != null
    ? selectedDeparture.cargo_capacity_kg - (selectedDeparture.cargo_used_kg ?? 0)
    : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    try {
      await apiFetch(`/colis/${parcel.id}/assign-departure`, {
        method: 'PATCH',
        body: JSON.stringify({ departure_id: Number(departureId) }),
      } as RequestInit);
      onSuccess?.();
    } catch (err: any) {
      setMessage(err.message || 'Erreur lors de l\'affectation');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {message && <p className="text-xs text-red-700">{message}</p>}
      <Field label="Départ" description="Départs ouverts sur cette ligne uniquement">
        <select required className="input" value={departureId} onChange={(e) => setDepartureId(e.target.value)}>
          <option value="">{openDepartures.length ? 'Choisir un départ' : 'Aucun départ ouvert sur cette ligne'}</option>
          {openDepartures.map(d => (
            <option key={d.id} value={d.id}>
              {new Date(d.departure_datetime).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
            </option>
          ))}
        </select>
      </Field>

      {selectedDeparture && (
        cargoRemaining === null ? (
          <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            Ce véhicule n&apos;a pas de capacité fret configurée — impossible d&apos;affecter ce départ.
          </p>
        ) : (
          <p className="text-[11px] text-ink-secondary">Capacité fret restante : {cargoRemaining} kg (colis : {parcel.weight_kg} kg)</p>
        )
      )}

      <Button type="submit" disabled={loading || !departureId || cargoRemaining === null} className="w-full">
        {loading ? 'Affectation...' : 'Affecter ce départ'}
      </Button>
    </form>
  );
}

// ── Remettre un colis (retrait) ─────────────────────────────────────────────
export function FormReleaseParcel({ parcel, onSuccess }: ColisFormsProps & { parcel: Parcel }) {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    try {
      await apiFetch(`/colis/${parcel.id}/release`, {
        method: 'POST',
        body: JSON.stringify({ pickup_code: code }),
      } as RequestInit);
      onSuccess?.();
    } catch (err: any) {
      setMessage(err.message || 'Erreur lors du retrait');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {message && <p className="text-xs text-red-700">{message}</p>}
      {parcel.payment_responsibility === 'destinataire' && parcel.payment_status === 'pending' && (
        <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          Port dû — {formatFCFA(parcel.total_fee_fcfa)} à encaisser avant remise du colis.
        </p>
      )}
      <Field label="Code de retrait" description="Communiqué par l'expéditeur au destinataire — 6 chiffres">
        <input required maxLength={6} minLength={6} className="input font-[family-name:var(--font-mono)] tracking-widest" value={code} onChange={(e) => setCode(e.target.value)} />
      </Field>
      <Button type="submit" disabled={loading || code.length !== 6} className="w-full">
        {loading ? 'Vérification...' : 'Remettre le colis'}
      </Button>
    </form>
  );
}

// ── Annuler un colis ────────────────────────────────────────────────────────
export function FormCancelParcel({ parcel, onSuccess }: ColisFormsProps & { parcel: Parcel }) {
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    try {
      await apiFetch(`/colis/${parcel.id}/cancel`, {
        method: 'PATCH',
        body: JSON.stringify({ reason }),
      } as RequestInit);
      onSuccess?.();
    } catch (err: any) {
      setMessage(err.message || 'Erreur lors de l\'annulation');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {message && <p className="text-xs text-red-700">{message}</p>}
      <Field label="Motif de l'annulation" description="Obligatoire — minimum 5 caractères">
        <textarea required minLength={5} className="input" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
      <Button type="submit" variant="destructive" disabled={loading} className="w-full">
        {loading ? 'Annulation...' : 'Annuler le colis'}
      </Button>
    </form>
  );
}

// ── Marquer perdu / retourné (manager) ──────────────────────────────────────
export function FormParcelException({ parcel, onSuccess }: ColisFormsProps & { parcel: Parcel }) {
  const [status, setStatus] = useState<'retourne' | 'perdu'>('retourne');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    try {
      await apiFetch(`/colis/${parcel.id}/exception`, {
        method: 'PATCH',
        body: JSON.stringify({ status, reason }),
      } as RequestInit);
      onSuccess?.();
    } catch (err: any) {
      setMessage(err.message || 'Erreur');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {message && <p className="text-xs text-red-700">{message}</p>}
      <Field label="Statut">
        <select className="input" value={status} onChange={(e) => setStatus(e.target.value as 'retourne' | 'perdu')}>
          <option value="retourne">Retourné (non réclamé)</option>
          <option value="perdu">Perdu</option>
        </select>
      </Field>
      <Field label="Motif" description="Obligatoire — minimum 5 caractères">
        <textarea required minLength={5} className="input" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
      <Button type="submit" disabled={loading} className="w-full">
        {loading ? 'Envoi...' : 'Mettre à jour le statut'}
      </Button>
    </form>
  );
}
