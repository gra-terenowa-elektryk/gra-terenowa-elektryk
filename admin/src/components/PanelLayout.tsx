import type { ReactNode } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { GameBreadcrumbs } from '@/components/GameBreadcrumbs';

type PanelLayoutProps = {
  children?: ReactNode;
};

export function PanelLayout({ children }: PanelLayoutProps) {
  return (
    <div className="flex min-h-svh flex-col bg-oat">
      <header className="flex flex-wrap items-center justify-between gap-2 bg-oat-raised px-[var(--padding-page)] py-4 shadow-[var(--shadow-raised)]">
        <Link
          to="/"
          className="text-base font-semibold text-forest no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          Gra terenowa
        </Link>
        <GameBreadcrumbs />
      </header>
      <main className="mx-auto w-full max-w-[1280px] flex-1 p-[var(--padding-page)]">
        {children ?? <Outlet />}
      </main>
    </div>
  );
}
