/**
 * TextArea
 *
 * Wieloliniowe pole formularza z etykietą, podpowiedzią i komunikatem błędu.
 */
import type { TextareaHTMLAttributes } from 'react';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

type TextAreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  error?: string;
  hint?: string;
};

export function TextArea({
  label,
  error,
  hint,
  id,
  className,
  ...rest
}: TextAreaProps) {
  const fieldId = id ?? rest.name;
  const errorId = error && fieldId ? `${fieldId}-error` : undefined;
  const hintId = hint && fieldId && !error ? `${fieldId}-hint` : undefined;
  const describedBy =
    [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <Label htmlFor={fieldId}>{label}</Label>
      <Textarea
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...rest}
      />
      {hint && !error ? (
        <p id={hintId} className="m-0 text-sm text-forest-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="m-0 border-l-2 border-tomato pl-2 text-sm text-forest" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
