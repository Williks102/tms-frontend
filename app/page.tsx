import Link from 'next/link';
import { APP_FULL_NAME } from '@/lib/branding';
import { Ticket, Package, Receipt, MonitorPlay } from 'lucide-react';

const ACTIONS = [
  {
    href:  '/billets',
    icon:  Ticket,
    title: 'Acheter un billet',
    desc:  'Réservez votre trajet en ligne, siège attribué automatiquement',
    accent: 'border-primary/20 hover:border-primary/40',
    iconBg: 'bg-primary/10 text-primary',
  },
  {
    href:  '/suivi-colis',
    icon:  Package,
    title: 'Suivre un colis',
    desc:  'Entrez votre numéro de suivi pour connaître le statut de votre envoi',
    accent: 'border-amber-200 hover:border-amber-300',
    iconBg: 'bg-amber-50 text-amber-700',
  },
  {
    href:  '/mes-achats',
    icon:  Receipt,
    title: 'Mes achats',
    desc:  'Retrouvez vos billets et colis avec votre numéro de téléphone',
    accent: 'border-purple-200 hover:border-purple-300',
    iconBg: 'bg-purple-50 text-purple-700',
  },
  {
    href:  '/board',
    icon:  MonitorPlay,
    title: 'Départs / Arrivées',
    desc:  'Consultez le tableau des départs et arrivées en temps réel',
    accent: 'border-emerald-200 hover:border-emerald-300',
    iconBg: 'bg-emerald-50 text-emerald-700',
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 relative overflow-hidden">

      {/* Fond décoratif — même mécanique que /login */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl" />
        <svg className="absolute inset-0 w-full h-full opacity-[0.03]">
          <defs>
            <pattern id="dots" x="0" y="0" width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1" fill="#94a3b8" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#dots)" />
        </svg>
      </div>

      <div className="w-full max-w-2xl relative py-10">

        {/* Logo */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 mb-4">
            <span className="text-2xl font-black text-primary font-[family-name:var(--font-syne)]">T</span>
          </div>
          <h1 className="text-2xl font-black text-foreground font-[family-name:var(--font-syne)] tracking-tight">
            {APP_FULL_NAME}
          </h1>
          <p className="text-ink-secondary text-sm mt-1">Transport Management System</p>
        </div>

        {/* Actions publiques */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          {ACTIONS.map((action) => (
            <Link
              key={action.href}
              href={action.href}
              className={`bg-card border ${action.accent} rounded-2xl p-5 flex items-start gap-4 transition-all shadow-sm hover:shadow-md`}
            >
              <div className={`w-11 h-11 rounded-xl ${action.iconBg} flex items-center justify-center flex-shrink-0`}>
                <action.icon className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-foreground font-[family-name:var(--font-syne)]">{action.title}</p>
                <p className="text-xs text-ink-secondary mt-1 leading-relaxed">{action.desc}</p>
              </div>
            </Link>
          ))}
        </div>

        {/* Espace gestionnaire */}
        <div className="bg-card border border-border rounded-2xl p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-foreground font-[family-name:var(--font-syne)]">Espace gestionnaire</p>
            <p className="text-xs text-ink-secondary mt-0.5">Manager, RH, comptabilité, chauffeurs, guichet...</p>
          </div>
          <Link
            href="/login"
            className="flex-shrink-0 rounded-xl bg-primary hover:bg-primary-hover px-5 py-2.5 text-sm font-bold text-primary-foreground font-[family-name:var(--font-syne)] uppercase tracking-wider transition-all shadow-sm"
          >
            Se connecter
          </Link>
        </div>

        <p className="text-center text-[10px] text-ink-secondary mt-6 font-[family-name:var(--font-mono)]">
          TMS · Laravel 13 · Next.js 16 · Neon PostgreSQL
        </p>
      </div>
    </div>
  );
}
