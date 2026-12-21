import { useEffect, useState } from 'react';
import { Play } from './board/Play.tsx';
import { catalog, cards, countByType } from './catalog/index.ts';
import type { CatalogCard } from './catalog/catalog.ts';
import { CardBrowser } from './ui/CardBrowser.tsx';
import { CardDetail } from './ui/CardDetail.tsx';
import { DeckBuilder } from './ui/DeckBuilder.tsx';
import './ui/ui.css';

const TYPE_LABELS: [string, string][] = [
  ['leader', 'Leaders'],
  ['character', 'Characters'],
  ['event', 'Events'],
  ['stage', 'Stages'],
];

type View = 'play' | 'cards' | 'decks';

// The view lives in the address's hash, so a reload or the back button keeps it.
function viewFromHash(): View | null {
  const hash = window.location.hash.slice(1);
  return hash === 'play' || hash === 'cards' || hash === 'decks' ? hash : null;
}

// The DON!! card is not a card a player looks up or puts in a deck. Cards
// read oldest set first, then by number; promotion cards, with no single
// release date, come last.
const browsable = catalog
  .filter((c) => c.type !== 'don')
  .sort((a, b) => (a.releaseDate ?? '9999').localeCompare(b.releaseDate ?? '9999') || a.id.localeCompare(b.id));

export function App() {
  const counts = countByType(cards);
  const [view, setView] = useState<View | null>(viewFromHash);
  const [open, setOpen] = useState<CatalogCard | null>(null);

  useEffect(() => {
    const onHash = () => setView(viewFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  return (
    <div className={view === 'play' ? 'app play-view' : view ? 'app wide' : 'app'}>
      <header className="app-header">
        <a href="#" className="brand">
          Sandpiece
        </a>
        <nav aria-label="Sections">
          <a href="#play" aria-current={view === 'play' ? 'page' : undefined}>
            Play
          </a>
          <a href="#cards" aria-current={view === 'cards' ? 'page' : undefined}>
            Cards
          </a>
          <a href="#decks" aria-current={view === 'decks' ? 'page' : undefined}>
            Decks
          </a>
        </nav>
      </header>
      {view === 'play' && <Play />}
      {view === 'cards' && (
        <main>
          <CardBrowser cards={browsable} onOpen={setOpen} />
          {open && <CardDetail card={open} onClose={() => setOpen(null)} />}
        </main>
      )}
      {view === 'decks' && (
        <main>
          <DeckBuilder catalog={browsable} />
        </main>
      )}
      {view === null && (
        <main className="shell">
          <h1>Sandpiece</h1>
          <p className="lead">A One Piece card game simulator to play against the computer.</p>
          <section aria-label="Card pool">
            <p data-testid="card-total">{cards.length.toLocaleString('en')} cards loaded</p>
            <ul className="counts">
              {TYPE_LABELS.map(([type, label]) => (
                <li key={type}>
                  <span className="count">{(counts[type] ?? 0).toLocaleString('en')}</span> {label}
                </li>
              ))}
            </ul>
          </section>
          <ul className="home-links">
            <li>
              <a href="#play">Play against the computer</a>
            </li>
            <li>
              <a href="#cards">Browse every card</a>
            </li>
            <li>
              <a href="#decks">Build a deck</a>
            </li>
          </ul>
        </main>
      )}
    </div>
  );
}
