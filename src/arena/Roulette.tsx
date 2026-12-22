// The arena's Decks mode: one built-in level pilots both seats, the player
// picks the decks, and each game pair draws two of them from the seed. The
// games are shared out across one worker per spare processor, and the
// results read as a grid of each deck's record against each other.
import { useEffect, useMemo, useRef, useState } from 'react';
import { catalog } from '../catalog/index.ts';
import { loadDecks, MAIN_DECK_SIZE, mainCount } from '../deck/index.ts';
import type { ArenaDeck, ArenaGame } from './arena.ts';
import type { DeckChoice, DeckGroup, FromArenaWorker, RouletteRun, ToArenaWorker } from './protocol.ts';
import { rouletteGrid, rouletteWorkerCount, tournamentRecord, ROULETTE_LEVELS, type RouletteLevel, type Score } from './roulette.ts';

const percent = (x: number) => `${Math.round(x * 100)}%`;
const LEVEL_NAMES: Record<RouletteLevel, string> = { medium: 'Medium', hard: 'Hard' };
const cardName = (id: string) => catalog.find((c) => c.id === id)?.name ?? id;

/** The deck builder's saved decks that have a Leader and a full main deck. */
function savedDecks(): ArenaDeck[] {
  let decks;
  try {
    decks = loadDecks(localStorage);
  } catch {
    return [];
  }
  return decks.flatMap((d) =>
    d.leader && mainCount(d) === MAIN_DECK_SIZE
      ? [{ key: `saved/${d.id}`, name: d.name, deck: { leader: d.leader, main: d.main.flatMap((e) => Array<string>(e.count).fill(e.cardId)) } }]
      : [],
  );
}

const GROUPS: { group: DeckGroup; title: string }[] = [
  { group: 'gauntlet', title: 'The gauntlet' },
  { group: 'ready', title: 'Ready-made decks' },
  { group: 'mods', title: "Mods' decks" },
  { group: 'saved', title: 'Your saved decks' },
];

/** Kept mounted while Bots mode is shown, so a run goes on and its results wait; it draws nothing then. */
export function Roulette({ choices, shown: visible }: { choices: DeckChoice[]; shown: boolean }) {
  const saved = useMemo(savedDecks, []);
  const all = useMemo<DeckChoice[]>(
    () => [...choices, ...saved.map((d) => ({ key: d.key, name: d.name, leader: d.deck.leader, group: 'saved' as const }))],
    [choices, saved],
  );
  const [picked, setPicked] = useState<string[]>(() => choices.filter((c) => c.group === 'gauntlet').map((c) => c.key));
  const [level, setLevel] = useState<RouletteLevel>('medium');
  const [games, setGames] = useState(56);
  const [seed, setSeed] = useState('roulette-1');
  const [shown, setShown] = useState<RouletteRun | null>(null);
  const [played, setPlayed] = useState<ArenaGame[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pool = useRef<Worker[]>([]);
  const runId = useRef(0);

  useEffect(
    () => () => {
      pool.current.forEach((w) => w.terminate());
      pool.current = [];
    },
    [],
  );

  const toggle = (key: string, on: boolean) => setPicked((now) => (on ? (now.includes(key) ? now : [...now, key]) : now.filter((k) => k !== key)));

  const start = (event: React.FormEvent) => {
    event.preventDefault();
    const id = ++runId.current;
    const run: RouletteRun = { level, games, seed, decks: picked, saved: saved.filter((d) => picked.includes(d.key)) };
    const count = rouletteWorkerCount(navigator.hardwareConcurrency || 1, games);
    while (pool.current.length < count) pool.current.push(new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'sandpiece-arena' }));
    setPlayed([]);
    setError(null);
    setShown(run);
    setRunning(true);
    let next = 0;
    let finished = 0;
    const workers = pool.current.slice(0, count);
    const feed = (w: Worker) => {
      if (next < games) w.postMessage({ type: 'play', game: next++, id } satisfies ToArenaWorker);
    };
    for (const w of workers) {
      w.onmessage = (event: MessageEvent<FromArenaWorker>) => {
        const message = event.data;
        if (message.type === 'list' || (message.id !== null && message.id !== runId.current)) return;
        if (message.type === 'error') {
          setError(message.message);
          setRunning(false);
          runId.current++;
          return;
        }
        if (message.type !== 'game') return;
        setPlayed((now) => [...now, message.game].sort((x, y) => x.game - y.game));
        if (++finished === games) setRunning(false);
        feed(w);
      };
      w.onerror = (event) => {
        setError(event.message || 'An arena worker stopped with an error.');
        setRunning(false);
      };
      w.postMessage({ type: 'deal', run, id } satisfies ToArenaWorker);
      feed(w);
    }
  };
  const stop = () => {
    for (const w of pool.current) w.postMessage({ type: 'stop' } satisfies ToArenaWorker);
    runId.current++;
    setRunning(false);
  };

  if (!visible) return null;
  return (
    <>
      <form className="arena-form roulette-form" onSubmit={start}>
        <label>
          Pilot
          <select value={level} onChange={(e) => setLevel(e.target.value as RouletteLevel)}>
            {ROULETTE_LEVELS.map((l) => (
              <option key={l} value={l}>
                {LEVEL_NAMES[l]}
              </option>
            ))}
          </select>
          <span className="muted bot-description">Plays both seats. Pro is not offered: it takes hours to play one.</span>
        </label>
        <div className="roulette-numbers">
          <label>
            Games
            <input
              type="number"
              min={2}
              max={1000}
              step={2}
              value={games}
              onChange={(e) => setGames(Math.max(2, Math.min(1000, 2 * Math.round((Number(e.target.value) || 2) / 2))))}
            />
          </label>
          <label>
            Seed
            <input type="text" value={seed} onChange={(e) => setSeed(e.target.value)} />
          </label>
        </div>
        <DeckPicker all={all} picked={picked} toggle={toggle} setPicked={setPicked} />
        <div className="arena-buttons">
          <button type="submit" className="primary" disabled={running || picked.length < 2}>
            Play the games
          </button>
          {running && (
            <button type="button" onClick={stop}>
              Stop
            </button>
          )}
          <button type="button" onClick={() => setPicked([])} disabled={running || picked.length === 0}>
            Clear the picks
          </button>
          <span className="muted" data-testid="roulette-picked">
            {picked.length < 2 ? 'Pick at least two decks.' : `${picked.length} decks picked.`}
          </span>
        </div>
      </form>

      {error && <p role="alert">The arena stopped: {error}</p>}
      {shown && <RouletteResults run={shown} games={played} running={running} all={all} />}
    </>
  );
}

interface PickerProps {
  all: DeckChoice[];
  picked: string[];
  toggle: (key: string, on: boolean) => void;
  setPicked: (keys: string[]) => void;
}

function DeckPicker({ all, picked, toggle, setPicked }: PickerProps) {
  const fieldLeaders = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of all) if (c.group === 'field') counts.set(c.leader, (counts.get(c.leader) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  }, [all]);
  const [leader, setLeader] = useState('');
  const check = (c: DeckChoice) => (
    <label key={c.key} className="roulette-deck">
      <input type="checkbox" checked={picked.includes(c.key)} onChange={(e) => toggle(c.key, e.target.checked)} />
      {c.name}
    </label>
  );
  const ofLeader = all.filter((c) => c.leader === leader && (c.group === 'types' || c.group === 'field'));
  return (
    <div className="roulette-picker">
      {GROUPS.map(({ group, title }) => {
        const decks = all.filter((c) => c.group === group);
        if (decks.length === 0 && group !== 'saved') return null;
        const keys = decks.map((d) => d.key);
        return (
          <fieldset key={group}>
            <legend>{title}</legend>
            {decks.length === 0 ? (
              <p className="muted">No saved deck has a Leader and 50 cards yet.</p>
            ) : (
              <>
                <button type="button" className="small" onClick={() => setPicked([...new Set([...picked, ...keys])])}>
                  Pick all {decks.length}
                </button>
                {decks.map(check)}
              </>
            )}
          </fieldset>
        );
      })}
      <fieldset className="roulette-field">
        <legend>Tournament decks by Leader</legend>
        <label>
          Leader
          <select value={leader} onChange={(e) => setLeader(e.target.value)}>
            <option value="">Choose</option>
            {fieldLeaders.map(([id, n]) => (
              <option key={id} value={id}>
                {cardName(id)} {id} ({n} lists)
              </option>
            ))}
          </select>
        </label>
        {leader && (
          <>
            {ofLeader.some((c) => c.group === 'types') ? (
              <p className="muted">Its deck types, each played as the list closest to the rest of its type:</p>
            ) : (
              <p className="muted">Too few lists to split into deck types.</p>
            )}
            {ofLeader.filter((c) => c.group === 'types').map(check)}
            <details>
              <summary>Its {ofLeader.filter((c) => c.group === 'field').length} lists</summary>
              {ofLeader.filter((c) => c.group === 'field').map(check)}
            </details>
          </>
        )}
      </fieldset>
      {picked.length > 0 && (
        <details className="roulette-picked">
          <summary>Picked: {picked.length}</summary>
          <ul>
            {picked.map((key) => (
              <li key={key}>
                {all.find((c) => c.key === key)?.name ?? key}{' '}
                <button type="button" className="small" onClick={() => toggle(key, false)} aria-label={`Remove ${all.find((c) => c.key === key)?.name ?? key}`}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function ScoreText({ score }: { score: Score }) {
  const decided = score.wins + score.losses;
  return decided === 0 ? <span className="muted">no decided game</span> : <>{percent(score.rate)}</>;
}

function RouletteResults({ run, games, running, all }: { run: RouletteRun; games: ArenaGame[]; running: boolean; all: DeckChoice[] }) {
  const decks = run.decks.map((key) => {
    const c = all.find((d) => d.key === key);
    return { key, name: c?.name ?? key, deck: { leader: c?.leader ?? '', main: [] } };
  });
  const grid = rouletteGrid(games, decks);
  const order = grid.ranking;
  const number = new Map(order.map((s, i) => [s.key, i + 1]));
  return (
    <section className="arena-results" aria-label="Results">
      <p className="muted" role="status" data-testid="arena-progress">
        {running ? `Playing: ${games.length} of ${run.games} games played…` : `${games.length} of ${run.games} games played.`}
      </p>
      <p className="roulette-note">
        Bot results show how decks do with a bot piloting them: {LEVEL_NAMES[run.level]} plays both seats. A deck a person
        plays well can do better or worse.
      </p>

      <h2>Ranking</h2>
      <table className="arena-games roulette-ranking" data-testid="roulette-ranking">
        <thead>
          <tr>
            <th>#</th>
            <th>Deck</th>
            <th>Won</th>
            <th>Lost</th>
            <th>Win rate</th>
            <th>95% interval</th>
          </tr>
        </thead>
        <tbody>
          {order.map((s, i) => (
            <tr key={s.key}>
              <td>{i + 1}</td>
              <td>{s.name}</td>
              <td>{s.wins}</td>
              <td>{s.losses}</td>
              <td>
                <ScoreText score={s} />
              </td>
              <td>{s.wins + s.losses > 0 ? `${percent(s.interval[0])} to ${percent(s.interval[1])}` : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Each deck against each other</h2>
      <p className="muted">
        Each row is one deck's record against the deck numbered at the top of the column, with its 95% interval. Where both
        Leaders met at recent tournaments, the line below is their real record there, from Limitless's match results, with
        any lists of those Leaders.
      </p>
      <div className="roulette-grid-wrap">
        <table className="roulette-grid" data-testid="roulette-grid">
          <thead>
            <tr>
              <th />
              {order.map((s) => (
                <th key={s.key} title={s.name}>
                  {number.get(s.key)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {order.map((row) => (
              <tr key={row.key}>
                <th scope="row">
                  {number.get(row.key)}. {row.name}
                </th>
                {order.map((column) => {
                  if (column.key === row.key) return <td key={column.key} className="roulette-self" />;
                  const cell = grid.cells[row.key]![column.key]!;
                  const decided = cell.wins + cell.losses;
                  const real = tournamentRecord(row.leader, column.leader);
                  const realDecided = real ? real.wins + real.losses : 0;
                  const tone = decided === 0 ? '' : cell.rate > 0.5 ? 'ahead' : cell.rate < 0.5 ? 'behind' : 'even';
                  return (
                    <td key={column.key} className={`roulette-cell ${tone}`}>
                      {decided === 0 ? (
                        <span className="muted">–</span>
                      ) : (
                        <>
                          <strong>{percent(cell.rate)}</strong>
                          <span className="roulette-count">
                            {cell.wins}–{cell.losses}
                          </span>
                          <span className="roulette-interval">
                            {percent(cell.interval[0])}–{percent(cell.interval[1])}
                          </span>
                        </>
                      )}
                      {real && realDecided > 0 && (
                        <span className="roulette-real" title={`Real tournament record: ${real.wins} won, ${real.losses} lost`}>
                          Real {percent(real.rate)} of {realDecided}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {games.length > 0 && (
        <details>
          <summary>Every game</summary>
          <table className="arena-games">
            <thead>
              <tr>
                <th>Game</th>
                <th>First</th>
                <th>Second</th>
                <th>Winner</th>
                <th>Turns</th>
              </tr>
            </thead>
            <tbody>
              {games.map((g) => (
                <tr key={g.game}>
                  <td>{g.game + 1}</td>
                  <td>{g.decks[g.first]}</td>
                  <td>{g.decks[g.first === 'south' ? 'north' : 'south']}</td>
                  <td>{g.winnerSeat === null ? 'None' : g.decks[g.winnerSeat]}</td>
                  <td>{g.turns}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </section>
  );
}
