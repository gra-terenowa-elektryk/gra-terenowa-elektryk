/**
 * Breadcrumb
 *
 * Nawigacja okruszkowa; składane w GameBreadcrumbs dla kontekstu gry.
 */
import { Slot } from '@radix-ui/react-slot';
import { ChevronRight } from 'lucide-react';
import type { ComponentPropsWithoutRef } from 'react';
import { cn } from '@/lib/utils';

function Breadcrumb({ ...props }: ComponentPropsWithoutRef<'nav'>) {
  return <nav aria-label="Nawigacja okruszkowa" {...props} />;
}

function BreadcrumbList({ className, ...props }: ComponentPropsWithoutRef<'ol'>) {
  return (
    <ol
      className={cn(
        'flex flex-wrap items-center gap-1 text-sm text-forest-muted',
        className,
      )}
      {...props}
    />
  );
}

function BreadcrumbItem({ className, ...props }: ComponentPropsWithoutRef<'li'>) {
  return (
    <li className={cn('inline-flex items-center gap-1', className)} {...props} />
  );
}

function BreadcrumbLink({
  className,
  asChild,
  ...props
}: ComponentPropsWithoutRef<'a'> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : 'a';
  return (
    <Comp
      className={cn(
        'text-forest transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        className,
      )}
      {...props}
    />
  );
}

function BreadcrumbPage({
  className,
  ...props
}: ComponentPropsWithoutRef<'span'>) {
  return (
    <span
      aria-current="page"
      className={cn('font-medium text-forest', className)}
      {...props}
    />
  );
}

function BreadcrumbSeparator({
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<'li'>) {
  return (
    <li
      role="presentation"
      aria-hidden="true"
      className={cn('text-forest-muted', className)}
      {...props}
    >
      {children ?? <ChevronRight className="size-4" />}
    </li>
  );
}

export {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
};
