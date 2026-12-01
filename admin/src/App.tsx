import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { PanelLayout } from './components/PanelLayout';
import { CheckpointFormPage } from './pages/CheckpointFormPage';
import { GameEditorPage } from './pages/GameEditorPage';
import { GamesListPage } from './pages/GamesListPage';
import { PlaceholderPage } from './pages/PlaceholderPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<PanelLayout />}>
          <Route index element={<GamesListPage />} />
          <Route
            path="games/:gameId/editor"
            element={<GameEditorPage />}
          />
          <Route
            path="games/:gameId/editor/checkpoints/:checkpointId"
            element={<CheckpointFormPage />}
          />
          <Route
            path="games/:gameId/lobbies"
            element={
              <PlaceholderPage title="Lobby" specSection="04-panel-admina — Lobby" />
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}