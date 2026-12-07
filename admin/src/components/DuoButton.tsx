/**
 * DuoButton
 *
 * Przycisk akcji w stylu tactile Duo (obramowanie 3D, font display).
 * Warianty: primary, blue, danger, destructive, gold, secondary, ghost.
 * Rozmiary: sm, md (domyślny), lg. Obsługa asChild (np. React Router Link).
 */
import { Slot } from '@radix-ui/react-slot';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

type ButtonVariant =
  | 'primary'
  | 'blue'
  | 'danger'
  | 'destructive'
  | 'gold'
  | 'secondary'
  | 'ghost';

type DuoButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  asChild?: boolean;
  children: ReactNode;
};

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#2E8600] hover:bg-[#359800] text-white border-2 border-[#2E8600] border-b-4 border-b-[#1F5E00]',
  blue: 'bg-[#0B74B8] hover:bg-[#0D83CF] text-white border-2 border-[#0B74B8] border-b-4 border-b-[#075487]',
  danger:
    'bg-[#D92D20] hover:bg-[#E53528] text-white border-2 border-[#D92D20] border-b-4 border-b-[#A11D13]',
  destructive:
    'bg-[#D92D20] hover:bg-[#E53528] text-white border-2 border-[#D92D20] border-b-4 border-b-[#A11D13]',
  gold: 'bg-[#FFD028] hover:bg-[#FFDA52] text-[#5C3A00] border-2 border-[#E5A500] border-b-4 border-b-[#CC9100]',
  secondary:
    'bg-white hover:bg-slate-50 text-slate-800 border-2 border-slate-200 border-b-4 border-b-slate-300',
  ghost:
    'bg-transparent hover:bg-slate-100 text-slate-700 border-2 border-transparent',
};

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'min-h-[40px] px-3.5 py-2 text-xs rounded-xl',
  md: 'min-h-[46px] px-5 py-2.5 text-sm rounded-2xl',
  lg: 'min-h-[54px] px-6 py-3 text-base rounded-2xl',
};

export function DuoButton({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  asChild = false,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: DuoButtonProps) {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      type={asChild ? undefined : type}
      disabled={disabled}
      className={cn(
        'duo-btn inline-flex cursor-pointer items-center justify-center gap-2 font-display text-sm font-bold tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-duo-blue-dark focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 disabled:transform-none',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {children}
    </Comp>
  );
}