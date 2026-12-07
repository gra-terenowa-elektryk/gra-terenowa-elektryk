/**
 * Badge
 *
 * Etykieta statusu inline (np. szkic / opublikowana) w listach i kartach.
 */
import { cva, type VariantProps } from 'class-variance-authority';
import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-md border px-2 py-0.5 text-sm font-medium',
  {
    variants: {
      variant: {
        default: 'border-oat-line bg-oat-sunken text-forest',
        secondary: 'border-transparent bg-oat-sunken text-forest',
        outline: 'border-oat-line bg-transparent text-forest',
        destructive: 'border-transparent bg-destructive text-on-tomato',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

type BadgeProps = HTMLAttributes<HTMLSpanElement> &
  VariantProps<typeof badgeVariants>;

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
