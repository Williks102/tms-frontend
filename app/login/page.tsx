'use client';

// ══════════════════════════════════════════════════════════════════════════
// app/login/page.tsx — Version finale avec cookie middleware
// ══════════════════════════════════════════════════════════════════════════

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { landingPageFor, isKnownRole } from '@/lib/pageAccess';
import { withCsrfHeader } from '@/lib/csrf';
import { saveUser, saveRoleToCookie } from '@/lib/auth';
import { APP_FULL_NAME } from '@/lib/branding';
import { Button } from '@/components/ui/button';
import { Eye, EyeOff, TriangleAlert, ArrowRight } from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace('/v1', '') || 'http://localhost:8000/api';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);
  const [showPass, setShowPass] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // Sanctum SPA (cookie httpOnly, voir correctif.md point 4) : un jeton
      // CSRF valide est obligatoire avant ce POST, sans quoi Laravel répond
      // 419 même avec des identifiants corrects. Ce n'est pas apiFetch/
      // apiFetchPublic (login n'a par définition encore aucune session), mais
      // le même helper CSRF partagé (lib/csrf.ts) est réutilisé ici.
      const headers = new Headers({ 'Content-Type': 'application/json', Accept: 'application/json' });
      await withCsrfHeader(headers, 'POST');

      const res = await fetch(`${API_URL}/login`, {
        method:      'POST',
        headers,
        credentials: 'include',
        body:        JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.message || 'Identifiants incorrects');
        setLoading(false);
        return;
      }

      // Plus de token à stocker — le cookie de session httpOnly est déjà
      // posé par Laravel dans la réponse ci-dessus. Seules des infos
      // d'affichage non sensibles (nom/rôle) sont gardées côté client.
      saveUser(data.user);
      saveRoleToCookie(data.user.role);

      const role = isKnownRole(data.user.role) ? data.user.role : undefined;
      router.push(landingPageFor(role));
      router.refresh();
    } catch {
      setError('Impossible de contacter le serveur. Vérifiez que Laravel tourne.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 relative overflow-hidden">

      {/* Fond décoratif */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-orange-500/5 rounded-full blur-3xl" />
        <svg className="absolute inset-0 w-full h-full opacity-[0.03]">
          <defs>
            <pattern id="dots" x="0" y="0" width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1" fill="#94a3b8" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#dots)" />
        </svg>
      </div>

      <div className="w-full max-w-sm relative">

        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 mb-4">
            <span className="text-2xl font-black text-primary font-[family-name:var(--font-syne)]">T</span>
          </div>
          <h1 className="text-2xl font-black text-foreground font-[family-name:var(--font-syne)] tracking-tight">
            {APP_FULL_NAME}
          </h1>
          <p className="text-ink-secondary text-sm mt-1">Transport Management System</p>
        </div>

        {/* Formulaire */}
        <div className="bg-card border border-border rounded-2xl p-6 shadow-2xl shadow-black/5">
          <h2 className="text-sm font-bold text-foreground mb-6 font-[family-name:var(--font-syne)] uppercase tracking-widest">
            Connexion
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] text-ink-secondary uppercase tracking-wider mb-1.5 font-[family-name:var(--font-syne)]">
                Adresse email
              </label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="manager@tms-ci.com"
                required
                autoFocus
                className="input rounded-xl py-3 font-[family-name:var(--font-mono)]"
              />
            </div>

            <div>
              <label className="block text-[11px] text-ink-secondary uppercase tracking-wider mb-1.5 font-[family-name:var(--font-syne)]">
                Mot de passe
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="input rounded-xl py-3 pr-11 font-[family-name:var(--font-mono)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-secondary hover:text-foreground transition-colors"
                  aria-label={showPass ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                <TriangleAlert className="w-4 h-4 text-red-700 flex-shrink-0" />
                <p className="text-xs text-red-700">{error}</p>
              </div>
            )}

            <Button
              type="submit"
              disabled={loading || !email || !password}
              className="w-full rounded-xl py-3 h-auto uppercase tracking-wider mt-2"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                  Connexion...
                </span>
              ) : 'Se connecter'}
            </Button>
          </form>

          {/* Comptes test — jamais en production (voir correctif.md point 8) :
              exclu du bundle par Next.js lui-même (dead-code elimination sur
              une condition NODE_ENV statique), pas juste masqué côté client. */}
          {process.env.NODE_ENV !== 'production' && (
            <div className="mt-6 pt-5 border-t border-border">
              <p className="text-[10px] text-ink-secondary uppercase tracking-widest mb-3 font-[family-name:var(--font-syne)]">
                Comptes de test (mot de passe: password)
              </p>
              <div className="space-y-2">
                {[
                  { role: 'Manager',    email: 'manager@tms-ci.com'    },
                  { role: 'Dispatcher', email: 'dispatcher@tms-ci.com' },
                  { role: 'DG',         email: 'dg@tms-ci.com'         },
                  { role: 'RH',         email: 'rh@tms-ci.com'         },
                  { role: 'Caissier',   email: 'caissier@tms-ci.com'   },
                  { role: 'Contrôleur', email: 'controleur@tms-ci.com' },
                  { role: 'Comptable',  email: 'comptable@tms-ci.com'  },
                  { role: 'Agent colis', email: 'colis@tms-ci.com'     },
                  { role: 'Agent fret', email: 'fret@tms-ci.com'       },
                  { role: 'Chauffeur',  email: 'ch-2022-001@tms-ci.com'},
                ].map(account => (
                  <button
                    key={account.email}
                    type="button"
                    onClick={() => { setEmail(account.email); setPassword('password'); }}
                    className="w-full flex items-center justify-between px-3 py-2.5 bg-secondary border border-border hover:border-slate-300 rounded-lg transition-all group"
                  >
                    <div className="text-left">
                      <p className="text-[11px] font-bold text-ink-secondary group-hover:text-foreground font-[family-name:var(--font-syne)]">
                        {account.role}
                      </p>
                      <p className="text-[10px] text-ink-secondary font-[family-name:var(--font-mono)]">
                        {account.email}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10px] text-ink-secondary group-hover:text-primary transition-colors">
                      Remplir <ArrowRight className="w-3 h-3" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <p className="text-center text-[10px] text-ink-secondary mt-5 font-[family-name:var(--font-mono)]">
          TMS v1.0 · Laravel 11 · Next.js 14 · Neon PostgreSQL
        </p>
      </div>
    </div>
  );
}
