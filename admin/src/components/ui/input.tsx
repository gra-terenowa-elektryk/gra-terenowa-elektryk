/**
 * Input
 *
 * Natywny input tekstowy ze stylami formularza panelu (obramowanie, focus Duo).
 */
import type { InputHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

function Input({
  className,
  type,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      type={type}
      className={cn(
        'flex min-h-12 w-full rounded-xl border-2 border-input bg-oat-sunken px-4 py-2 text-sm font-medium text-forest transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-forest-muted focus-visible:border-duo-blue-dark focus-visible:bg-white focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-55 aria-invalid:border-duo-red-dark',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
