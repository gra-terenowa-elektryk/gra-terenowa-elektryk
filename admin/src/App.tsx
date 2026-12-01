import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { PanelLayout } from './components/PanelLayout';
import { CheckpointFormPage } from './pages/CheckpointFormPage';
import { GameEditorPage } from './pages/GameEditorPage';
import { GamesListPage } from './pages/GamesListPage';
import { GameLobbiesPage } from './pages/GameLobbiesPage';
import { LobbyDetailPage } from './pages/LobbyDetailPage';
import { PhotoQueuePage } from './pages/PhotoQueuePage';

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
          <Route path="games/:gameId/lobbies" element={<GameLobbiesPage />} />
          <Route
            path="games/:gameId/lobbies/:lobbyId"
            element={<LobbyDetailPage />}
          />
          <Route
            path="games/:gameId/lobbies/:lobbyId/queue"
            element={<PhotoQueuePage />}
          />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}