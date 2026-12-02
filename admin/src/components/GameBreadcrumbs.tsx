import { Fragment, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { getGame } from '@/api/games';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';

type Crumb = {
  label: string;
  to?: string;
};

export function GameBreadcrumbs() {
  const { gameId, lobbyId, checkpointId } = useParams();
  const location = useLocation();
  const [title, setTitle] = useState<string | null>(null);

  useEffect(() => {
    if (!gameId) {
      setTitle(null);
      return;
    }
    let cancelled = false;
    void getGame(gameId)
      .then((game) => {
        if (!cancelled) {
          setTitle(game.title);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTitle(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [gameId]);

  if (!gameId) {
    return null;
  }

  const path = location.pathname;
  const onEditor = path.includes('/editor');
  const onCheckpoint = Boolean(checkpointId);
  const onLobbies = path.includes('/lobbies');
  const onQueue = path.includes('/queue');
  const onLobbyDetail = Boolean(lobbyId) && !onQueue;
  const editorTo = `/games/${gameId}/editor`;
  const lobbiesTo = `/games/${gameId}/lobbies`;

  const crumbs: Crumb[] = [{ label: 'Gry', to: '/' }];
  if (title) {
    crumbs.push({ label: title, to: editorTo });
  }

  if (onCheckpoint) {
    crumbs.push({ label: 'Kreator', to: editorTo });
    crumbs.push({
      label: checkpointId === 'new' ? 'Nowy punkt' : 'Punkt',
    });
  } else if (onEditor) {
    crumbs.push({ label: 'Kreator' });
  } else if (onQueue && lobbyId) {
    crumbs.push({ label: 'Lobby', to: lobbiesTo });
    crumbs.push({
      label: 'Szczegóły',
      to: `/games/${gameId}/lobbies/${lobbyId}`,
    });
    crumbs.push({ label: 'Kolejka zdjęć' });
  } else if (onLobbyDetail) {
    crumbs.push({ label: 'Lobby', to: lobbiesTo });
    crumbs.push({ label: 'Szczegóły' });
  } else if (onLobbies) {
    crumbs.push({ label: 'Lobby' });
  }

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {crumbs.map((crumb, index) => {
          const isLast = index === crumbs.length - 1;
          return (
            <Fragment key={`${crumb.label}-${index}`}>
              {index > 0 ? <BreadcrumbSeparator /> : null}
              <BreadcrumbItem>
                {isLast || !crumb.to ? (
                  <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link to={crumb.to}>{crumb.label}</Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
