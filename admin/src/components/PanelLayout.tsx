/**
 * PanelLayout
 *
 * Szablon panelu organizatora: nagłówek z brandingiem, okruszki, treść (Outlet),
 * stopka Erasmus+ oraz wylogowanie z potwierdzeniem.
 */
import { Compass } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { setAdminToken } from '@/api/auth';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { GameBreadcrumbs } from '@/components/GameBreadcrumbs';
import { DuoButton } from './DuoButton';

type PanelLayoutProps = {
  children?: ReactNode;
};

export function PanelLayout({ children }: PanelLayoutProps) {
  const [logoutOpen, setLogoutOpen] = useState(false);
  return (
    <div className="flex min-h-svh flex-col bg-oat text-slate-900">
      <a href="#main-content" className="skip-link">
        Przejdź do treści
      </a>
      <header className="sticky top-0 z-40 border-b-2 border-oat-line bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-[var(--padding-page)] py-3">
          <Link
            to="/"
            className="flex min-w-0 items-center gap-2.5 font-display text-lg font-extrabold tracking-tight text-slate-900 no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2E8600] text-white">
              <Compass className="h-5 w-5" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block truncate">Gra terenowa</span>
              <span className="block text-xs font-bold text-slate-500">
                Panel organizatora
              </span>
            </span>
          </Link>
          <div className="order-3 w-full min-w-0 lg:order-2 lg:w-auto lg:flex-1 lg:px-4">
            <GameBreadcrumbs />
          </div>
          <DuoButton
            className="order-2 lg:order-3"
            variant="ghost"
            size="sm"
            onClick={() => setLogoutOpen(true)}
          >
            Wyloguj
          </DuoButton>
        </div>
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto min-w-0 w-full max-w-7xl flex-1 px-[var(--padding-page)] py-6 sm:py-8"
      >
        {children ?? <Outlet />}
      </main>
      <footer className="mt-auto flex flex-col items-start justify-between gap-4 border-t-2 border-oat-line bg-white px-[var(--padding-page)] py-6 text-xs text-slate-500 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <img
            src="/erasmus-school-logo.png"
            alt="Logo Zespołu Szkół Zawodowych im. Marii Skłodowskiej-Curie w Płocku"
            className="h-8 w-8 shrink-0 rounded-full border border-slate-200 bg-white object-contain p-0.5"
            loading="lazy"
          />
          <span className="max-w-md">
            Projekt realizowany w ramach programu Erasmus+ · ZSZ im. M.
            Skłodowskiej-Curie w Płocku
          </span>
        </div>
        <span>
          Przygotuj trasę · Opublikuj grę · Otwórz lobby · Zaproś drużyny
        </span>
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