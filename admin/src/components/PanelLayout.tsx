import type { ReactNode } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import styles from './PanelLayout.module.css';

type PanelLayoutProps = {
  children?: ReactNode;
};

export function PanelLayout({ children }: PanelLayoutProps) {
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <p className={styles.brand}>Gra terenowa</p>
        <nav className={styles.nav} aria-label="Główna nawigacja">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              [styles.navLink, isActive ? styles.navLinkActive : ''].join(' ')
            }
          >
            Gry
          </NavLink>
        </nav>
      </header>
      <main className={styles.main}>{children ?? <Outlet />}</main>
    </div>
  );
}