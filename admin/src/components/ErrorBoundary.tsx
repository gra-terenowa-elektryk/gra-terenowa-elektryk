/**
 * ErrorBoundary
 *
 * Łapie błędy renderowania React i pokazuje komunikat z linkiem do listy gier.
 */
import { Component, type ReactNode } from 'react';

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <main className="mx-auto flex max-w-lg flex-col gap-6 p-6"><h1>Nie udało się wyświetlić panelu</h1><p>Odśwież stronę i spróbuj ponownie. Zapisane dane pozostają na serwerze.</p><a href="/">Wróć do listy gier</a></main>;
    return this.props.children;
  }
}
