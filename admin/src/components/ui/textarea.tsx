/**
 * Textarea
 *
 * Wieloliniowe pole tekstowe dla formularzy kreatora i punktów trasy.
 */
import type { TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        'flex min-h-24 w-full rounded-md border border-input bg-oat-sunken px-4 py-2 text-base text-forest transition-colors placeholder:text-forest-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-55 aria-invalid:border-tomato',
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
