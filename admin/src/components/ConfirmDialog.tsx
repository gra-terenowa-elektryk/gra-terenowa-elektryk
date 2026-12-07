/**
 * ConfirmDialog
 *
 * Modal potwierdzenia oparty o AlertDialog (Radix). Blokuje zamknięcie przy busy,
 * opcjonalny błąd i ton przycisku potwierdzenia (primary | danger).
 */
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import type { ReactNode } from 'react';
import { DuoButton } from './DuoButton';

type ConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  busy?: boolean;
  error?: string | null;
  tone?: 'danger' | 'primary';
  children?: ReactNode;
};

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  onConfirm,
  busy,
  error,
  tone = 'danger',
  children,
}: ConfirmDialogProps) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!busy) onOpenChange(next);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        {error ? (
          <p role="alert" className="m-0 border-l-2 border-duo-red-dark pl-3 text-forest">
            {error}
          </p>
        ) : null}
        <AlertDialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <AlertDialogCancel disabled={busy}>Anuluj</AlertDialogCancel>
          <DuoButton
            type="button"
            variant={tone === 'primary' ? 'primary' : 'danger'}
            size="sm"
            disabled={busy}
            onClick={onConfirm}
          >
            {confirmLabel}
          </DuoButton>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}