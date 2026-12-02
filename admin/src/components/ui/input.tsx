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
        'flex min-h-12 w-full rounded-md border border-input bg-oat-sunken px-4 py-2 text-base text-forest transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-forest-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-55 aria-invalid:border-tomato',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
