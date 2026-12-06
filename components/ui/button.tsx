'use client';

import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-semibold font-[family-name:var(--font-syne)] transition-colors disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        // Une seule couleur de bouton plein dans tout le système (le bleu de
        // marque) : "confirmer" n'est pas visuellement différent d'une autre
        // action principale. Les variantes servent à distinguer le POIDS de
        // l'action (pleine / contour / discrète), jamais sa couleur — sauf
        // "destructive", seule exception volontaire pour un repère de
        // sécurité, traité en contour rouge plutôt qu'en remplissage plein
        // pour ne pas réintroduire une deuxième couleur de bouton plein.
        default: 'bg-primary text-primary-foreground hover:bg-primary-hover',
        success: 'bg-primary text-primary-foreground hover:bg-primary-hover',
        destructive: 'border border-destructive bg-transparent text-destructive hover:bg-destructive/10',
        outline: 'border border-border bg-transparent text-foreground hover:bg-secondary',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-slate-700/60',
        ghost: 'bg-transparent text-ink-secondary hover:bg-secondary hover:text-foreground',
        link: 'bg-transparent text-primary-hover underline-offset-4 hover:underline p-0 h-auto min-h-0',
      },
      size: {
        // Cible tactile par défaut (44px) — voir docs/audit-interface.md d'amanistore.
        default: 'h-11 px-4 text-sm',
        sm: 'h-9 px-3 text-xs',
        icon: 'h-11 w-11',
        // Minimum WCAG 2.5.8 (24px) — exception pour les icônes d'action
        // imbriquées dans des lignes de tableau dense (voir .btn-compact).
        compact: 'btn-compact h-6 w-6 p-0 text-[10px]',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
