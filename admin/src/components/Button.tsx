import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Button as UiButton } from '@/components/ui/button';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  children: ReactNode;
  asChild?: boolean;
};

function uiVariant(
  variant: ButtonVariant,
): 'default' | 'secondary' | 'ghost' | 'destructive' {
  switch (variant) {
    case 'primary':
      return 'default';
    case 'secondary':
      return 'secondary';
    case 'ghost':
      return 'ghost';
    case 'destructive':
      return 'destructive';
    default: {
      const _exhaustive: never = variant;
      return _exhaustive;
    }
  }
}

export function Button({
  variant = 'secondary',
  className,
  children,
  type = 'button',
  asChild,
  ...rest
}: ButtonProps) {
  return (
    <UiButton
      type={asChild ? undefined : type}
      variant={uiVariant(variant)}
      className={className}
      asChild={asChild}
      {...rest}
    >
      {children}
    </UiButton>
  );
}
