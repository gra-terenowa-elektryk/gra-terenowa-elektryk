/**
 * GameBreadcrumbs
 *
 * Okruszki nawigacji w panelu: trasa URL + dynamiczny tytuł gry z API.
 */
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
  const [cached, setCached] = useState<{ gameId: string; title: string } | null>(null);
  const title = cached && cached.gameId === gameId ? cached.title : null;

  useEffect(() => {
    if (!gameId) {
      return;
    }
    let cancelled = false;
    void getGame(gameId)
      .then((game) => {
        if (!cancelled) {
          setCached({ gameId, title: game.title });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCached(null);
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
                    <Link to={crumb.to} className="inline-block max-w-[min(45vw,18rem)] truncate py-3" title={crumb.label}>{crumb.label}</Link>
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
