import { Link, useParams } from 'react-router-dom';
import { Button } from '../components/Button';
import styles from './PlaceholderPage.module.css';

type PlaceholderPageProps = {
  title: string;
  specSection: string;
};

export function PlaceholderPage({ title, specSection }: PlaceholderPageProps) {
  const { gameId } = useParams();

  return (
    <article className={styles.card}>
      <h1>{title}</h1>
      <p className={styles.muted}>
        Sekcja <strong>{specSection}</strong>
        {gameId ? (
          <>
            {' '}
            dla gry{' '}
            <code className={styles.mono}>{gameId}</code>
          </>
        ) : null}{' '}
        — kolejny krok implementacji według spec.
      </p>
      <Link to="/">
        <Button variant="secondary">Wróć do listy gier</Button>
      </Link>
    </article>
  );
}