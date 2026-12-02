import { lazy, Suspense, type ComponentType } from 'react';
import { createBrowserRouter, createRoutesFromElements, Link, Route, RouterProvider, useParams } from 'react-router-dom';
import { AdminAccess } from './components/AdminAccess';
import { PanelLayout } from './components/PanelLayout';
import { GamesListPage } from './pages/GamesListPage';

const CheckpointFormPage = lazy(() => import('./pages/CheckpointFormPage').then(module => ({ default: module.CheckpointFormPage })));
const GameEditorPage = lazy(() => import('./pages/GameEditorPage').then(module => ({ default: module.GameEditorPage })));
const GameLobbiesPage = lazy(() => import('./pages/GameLobbiesPage').then(module => ({ default: module.GameLobbiesPage })));
const LobbyDetailPage = lazy(() => import('./pages/LobbyDetailPage').then(module => ({ default: module.LobbyDetailPage })));
const PhotoQueuePage = lazy(() => import('./pages/PhotoQueuePage').then(module => ({ default: module.PhotoQueuePage })));

function ScopedPage({ component: Page }: { component: ComponentType }) {
  const params = useParams();
  return <Page key={Object.values(params).join(':')} />;
}

const router = createBrowserRouter(createRoutesFromElements(
        <Route element={<PanelLayout />} errorElement={<main className="mx-auto flex max-w-lg flex-col gap-6 p-6"><h1>Nie udało się wyświetlić strony</h1><p>Spróbuj ponownie. Zapisane dane pozostają na serwerze.</p><a href="/">Wróć do listy gier</a></main>}>
          <Route index element={<GamesListPage />} />
          <Route
            path="games/:gameId/editor"
            element={<ScopedPage component={GameEditorPage} />}
          />
          <Route
            path="games/:gameId/editor/checkpoints/:checkpointId"
            element={<ScopedPage component={CheckpointFormPage} />}
          />
          <Route path="games/:gameId/lobbies" element={<ScopedPage component={GameLobbiesPage} />} />
          <Route
            path="games/:gameId/lobbies/:lobbyId"
            element={<ScopedPage component={LobbyDetailPage} />}
          />
          <Route
            path="games/:gameId/lobbies/:lobbyId/queue"
            element={<ScopedPage component={PhotoQueuePage} />}
          />
          <Route path="*" element={<div className="flex flex-col gap-6"><h1>Nie znaleziono strony</h1><p>Sprawdź adres lub wróć do listy gier.</p><Link to="/">Przejdź do listy gier</Link></div>} />
        </Route>
));

export default function App() {
  return <AdminAccess><Suspense fallback={<p className="p-6" role="status">Wczytywanie panelu…</p>}><RouterProvider router={router} /></Suspense></AdminAccess>;
}
