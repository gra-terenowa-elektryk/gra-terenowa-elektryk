import { useState, type ReactNode } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { GameBreadcrumbs } from '@/components/GameBreadcrumbs';
import { setAdminToken } from '@/api/auth';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Button } from './Button';

type PanelLayoutProps = {
  children?: ReactNode;
};

export function PanelLayout({ children }: PanelLayoutProps) {
  const [logoutOpen, setLogoutOpen] = useState(false);
  return (
    <div className="flex min-h-svh flex-col bg-oat">
      <a href="#main-content" className="skip-link">Przejdź do treści</a>
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-b border-oat-line bg-oat-raised px-[var(--padding-page)] py-4 md:flex md:flex-wrap md:justify-between">
        <Link
          to="/"
          className="order-1 text-base font-semibold text-forest no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <span className="block text-lg">Gra terenowa</span><span className="block text-sm font-normal text-forest-muted">Panel organizatora</span>
        </Link>
        <div className="order-3 col-span-2 min-w-0 md:order-2"><GameBreadcrumbs /></div>
        <Button className="order-2 md:order-3" variant="ghost" onClick={() => setLogoutOpen(true)}>Wyloguj</Button>
      </header>
      <main id="main-content" tabIndex={-1} className="mx-auto min-w-0 w-full max-w-[1280px] flex-1 p-[var(--padding-page)]">
        {children ?? <Outlet />}
      </main>
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-oat-line px-[var(--padding-page)] py-3 text-sm text-forest-muted">
        <div className="flex items-center gap-3">
          <img
            src="/erasmus-school-logo.jpg"
            alt="Logo Zespołu Szkół Zawodowych im. Marii Skłodowskiej-Curie w Płocku"
            className="h-12 w-12 shrink-0 rounded-lg bg-white p-0.5 object-contain"
            loading="lazy"
          />
          <span className="max-w-xs text-xs">
            Projekt realizowany w ramach programu Erasmus+.
          </span>
        </div>
        <span>Przygotuj trasę → opublikuj grę → otwórz lobby → zaproś drużyny</span>
      </footer>
      <ConfirmDialog
        open={logoutOpen}
        onOpenChange={setLogoutOpen}
        title="Wylogować się?"
        description="Przy następnym wejściu panel zapyta o token organizatora."
        confirmLabel="Wyloguj"
        onConfirm={() => setAdminToken('')}
      />
    </div>
  );
}
