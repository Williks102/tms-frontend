import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold whitespace-nowrap',
  {
    variants: {
      variant: {
        default: 'bg-primary/10 text-primary border-primary/20',
        success: 'bg-success/10 text-emerald-700 border-success/20',
        destructive: 'bg-destructive/10 text-destructive border-destructive/20',
        secondary: 'bg-secondary text-ink-secondary border-border',
        outline: 'bg-transparent text-foreground border-border',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant, className }))} {...props} />;
}

export { Badge, badgeVariants };
