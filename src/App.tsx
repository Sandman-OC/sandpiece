import { useEffect, useState } from 'react';
import { Play } from './board/Play.tsx';
import { Puzzles } from './puzzles/Puzzles.tsx';
import { Arena } from './arena/Arena.tsx';
import { Replays } from './replay/Replays.tsx';
import { catalog, cards, countByType } from './catalog/index.ts';
import type { CatalogCard } from './catalog/catalog.ts';
import { CardBrowser } from './ui/CardBrowser.tsx';
import { CardDetail } from './ui/CardDetail.tsx';
import { DeckBuilder } from './ui/DeckBuilder.tsx';
import { InstallGuide } from './ui/InstallGuide.tsx';
import { Guide } from './guide/Guide.tsx';
import { readGuideHash } from './guide/guide.ts';
import './ui/ui.css';

const TYPE_LABELS: [string, string][] = [
  ['leader', 'Leaders'],
  ['character', 'Characters'],
  ['event', 'Events'],
  ['stage', 'Stages'],
];

type View = 'play' | 'puzzles' | 'arena' | 'replays' | 'cards' | 'decks' | 'guide' | 'install';
const VIEWS: View[] = ['play', 'puzzles', 'arena', 'replays', 'cards', 'decks', 'guide', 'install'];

// The view lives in the address's hash, so a reload or the back button keeps
// it; #replays/<id> is one replay open in the viewer, and #guide/<Leader>/<deck>
// one deck's guide.
function viewFromHash(): View | null {
  const hash = window.location.hash.slice(1).split('/')[0];
  return VIEWS.find((v) => v === hash) ?? null;
}

function replayFromHash(): string | null {
  const [view, id] = window.location.hash.slice(1).split('/');
  return view === 'replays' && id ? decodeURIComponent(id) : null;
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
  const [replay, setReplay] = useState<string | null>(replayFromHash);
  const [open, setOpen] = useState<CatalogCard | null>(null);
  const [guide, setGuide] = useState(() => readGuideHash(window.location.hash));

  useEffect(() => {
    const onHash = () => {
      setView(viewFromHash());
      setReplay(replayFromHash());
      setGuide(readGuideHash(window.location.hash));
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  return (
    <div
      className={
        view === 'play' || view === 'puzzles' || (view === 'replays' && replay)
          ? 'app play-view'
          : view && view !== 'install' && view !== 'replays'
            ? 'app wide'
            : 'app'
      }
    >
      <header className="app-header">
        <a href="#" className="brand">
          Sandpiece
        </a>
        <nav aria-label="Sections">
          <a href="#play" aria-current={view === 'play' ? 'page' : undefined}>
            Play
          </a>
          <a href="#puzzles" aria-current={view === 'puzzles' ? 'page' : undefined}>
            Puzzles
          </a>
          <a href="#arena" aria-current={view === 'arena' ? 'page' : undefined}>
            Arena
          </a>
          <a href="#replays" aria-current={view === 'replays' ? 'page' : undefined}>
            Replays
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
      {view === 'puzzles' && <Puzzles />}
      {view === 'arena' && <Arena />}
      {view === 'replays' && <Replays id={replay} />}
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
      {view === 'guide' && <Guide leader={guide.leader} deck={guide.deck} />}
      {view === 'install' && <InstallGuide />}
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
              <a href="#puzzles">Solve lethal puzzles</a>
            </li>
            <li>
              <a href="#arena">Match bots in the arena</a>
            </li>
            <li>
              <a href="#cards">Browse every card</a>
            </li>
            <li>
              <a href="#decks">Build a deck</a>
            </li>
            <li>
              <a href="#guide">Read a deck guide</a>
            </li>
            <li>
              <a href="#install">Install on your phone</a>
            </li>
          </ul>
        </main>
      )}
    </div>
  );
}
