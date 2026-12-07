/**
 * UiButton
 *
 * Prymityw shadcn (CVA) ze stylami tactile Duo. W kodzie panelu preferuj DuoButton.
 */
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'duo-btn inline-flex items-center justify-center gap-2 font-display text-sm font-bold tracking-tight whitespace-nowrap rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-duo-blue-dark focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'min-h-[46px] border-2 border-[#2E8600] border-b-4 border-b-[#1F5E00] bg-[#2E8600] px-5 py-2.5 text-white hover:bg-[#359800]',
        secondary:
          'min-h-[46px] border-2 border-slate-200 border-b-4 border-b-slate-300 bg-white px-5 py-2.5 text-slate-800 hover:bg-slate-50',
        ghost:
          'min-h-[46px] border-2 border-transparent bg-transparent px-5 py-2.5 text-slate-700 hover:bg-slate-100',
        destructive:
          'min-h-[46px] border-2 border-[#D92D20] border-b-4 border-b-[#A11D13] bg-[#D92D20] px-5 py-2.5 text-white hover:bg-[#E53528]',
        outline:
          'min-h-[46px] border-2 border-slate-200 border-b-4 border-b-slate-300 bg-white px-5 py-2.5 text-slate-800 hover:bg-slate-50',
        link: 'min-h-0 border-0 bg-transparent p-0 font-sans font-medium text-duo-blue-dark underline-offset-4 hover:underline',
      },
      size: {
        default: '',
        sm: 'min-h-[40px] rounded-xl px-3.5 py-2 text-xs',
        lg: 'min-h-[54px] px-6 py-3 text-base',
        icon: 'size-12 min-h-12',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  };

function Button({
  className,
  variant,
  size,
  asChild = false,
  type = 'button',
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      type={asChild ? undefined : type}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
export type { ButtonProps };