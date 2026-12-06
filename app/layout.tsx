// app/layout.tsx — version finale avec logout
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { Syne, JetBrains_Mono } from 'next/font/google';
import { PAGE_ACCESS, isKnownRole } from '@/lib/pageAccess';
import { APP_NAME, APP_REGION, APP_SHORT_CODE } from '@/lib/branding';
import {
  LayoutDashboard, CalendarRange, Bus, UserRound, Fuel, TriangleAlert, Ticket,
  Users, Calculator, Package, Truck, ShieldCheck, ClipboardList, Car, Wallet,
  Camera, Lock, type LucideIcon,
} from 'lucide-react';
import './globals.css';

const syne = Syne({
  subsets:  ['latin'],
  variable: '--font-syne',
  weight:   ['400', '600', '700', '800'],
});

const jetbrains = JetBrains_Mono({
  subsets:  ['latin'],
  variable: '--font-mono',
  weight:   ['400', '500'],
});

export const metadata: Metadata = {
  title:       `${APP_NAME} — Transport Management System`,
  description: `Tableau de bord opérationnel — ${APP_REGION}`,
};

// ── Composant sidebar (Server Component) ──────────────────────────────────
async function Sidebar() {
  const cookieStore = await cookies();
  const roleRaw     = cookieStore.get('tms_role')?.value;
  const role        = isKnownRole(roleRaw) ? roleRaw : undefined;

  const allNavLinks: { href: string; icon: LucideIcon; label: string }[] = [
    { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard'  },
    { href: '/planning',  icon: CalendarRange,   label: 'Planning'   },
    { href: '/vehicles',  icon: Bus,             label: 'Véhicules'  },
    { href: '/drivers',   icon: UserRound,       label: 'Chauffeurs' },
    { href: '/fuel',      icon: Fuel,            label: 'Carburant'  },
    { href: '/incidents', icon: TriangleAlert,   label: 'Incidents'  },
    { href: '/tickets',   icon: Ticket,          label: 'Billets'    },
    { href: '/hr',            icon: Users,          label: 'RH'           },
    { href: '/comptabilite',  icon: Calculator,     label: 'Comptabilité' },
    { href: '/colis',         icon: Package,        label: 'Colis'        },
    { href: '/fret',          icon: Truck,          label: 'Fret'         },
    { href: '/audit',         icon: ShieldCheck,    label: 'Audit'        },
    { href: '/mes-saisies',   icon: ClipboardList,  label: 'Mes saisies'  },
    { href: '/driver',        icon: Car,            label: 'Mon espace'   },
    { href: '/caisse',        icon: Wallet,         label: 'Ma caisse'    },
    { href: '/controle',      icon: Camera,         label: 'Contrôle'     },
    { href: '/super-admin',   icon: Lock,           label: 'Super Admin'  },
  ];

  const navLinks = allNavLinks.filter(
    link => !role || (PAGE_ACCESS[link.href]?.includes(role) ?? true)
  );

  return (
    <aside className="w-56 h-full flex-shrink-0 border-r border-border bg-card flex flex-col">
      {/* Logo */}
      <div className="h-14 flex items-center px-4 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center flex-shrink-0">
            <span className="text-primary-foreground text-xs font-black font-[family-name:var(--font-syne)]">T</span>
          </div>
          <div>
            <p className="text-xs font-black text-foreground tracking-wider font-[family-name:var(--font-syne)]">
              {APP_SHORT_CODE}
            </p>
            <p className="text-[9px] text-ink-secondary font-[family-name:var(--font-mono)]">
              Transport Management
            </p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-4 px-2 space-y-1 overflow-y-auto">
        {navLinks.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all text-ink-secondary hover:text-foreground hover:bg-secondary"
          >
            <item.icon className="w-[18px] h-[18px] flex-shrink-0" strokeWidth={1.75} />
            <span className="font-[family-name:var(--font-syne)] font-semibold">
              {item.label}
            </span>
          </a>
        ))}
      </nav>

      {/* Footer sidebar avec notifications + logout */}
      <div className="p-3 border-t border-border space-y-2">
        <NotificationBell />
        <LogoutButton />
      </div>
    </aside>
  );
}

// ── Composants clients (bell + logout) ──────────────────────────────────────
// Séparés pour pouvoir utiliser 'use client' sans contaminer le layout entier
import LogoutButton from '@/components/LogoutButton';
import NotificationBell from '@/components/notifications/NotificationBell';
import AppShell from '@/components/AppShell';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${syne.variable} ${jetbrains.variable}`}>
      <body className="bg-background text-foreground antialiased">
        {/* AppShell masque la sidebar sur /login (page publique, pas de rôle à afficher).
            print:hidden — les billets imprimables sont portés (portal) directement sous <body>,
            en dehors de ce wrapper, pour rester visibles à l'impression. */}
        <AppShell sidebar={<Sidebar />}>
          {children}
        </AppShell>
      </body>
    </html>
  );
}
