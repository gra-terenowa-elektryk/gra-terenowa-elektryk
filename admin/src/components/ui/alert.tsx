/**
 * Alert
 *
 * Komunikat informacyjny lub destructive (CVA) — błędy list, walidacja formularzy.
 */
import { cva, type VariantProps } from 'class-variance-authority';
import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const alertVariants = cva(
  'relative w-full rounded-lg border p-4 text-sm',
  {
    variants: {
      variant: {
        default: 'border-oat-line bg-oat-raised text-forest',
        destructive: 'border-tomato bg-oat-raised text-forest',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

function Alert({
  className,
  variant,
  ...props
}: HTMLAttributes<HTMLDivElement> & VariantProps<typeof alertVariants>) {
  return (
    <div
      role="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  );
}

function AlertTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3 className={cn('mb-1 font-medium text-forest', className)} {...props} />
  );
}

function AlertDescription({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('text-sm text-forest-muted', className)} {...props} />
  );
}

export { Alert, AlertTitle, AlertDescription };
