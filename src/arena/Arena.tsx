// The bot arena: pick two bots, play seeded games between them in a worker,
// and read their win rates as the games finish. Its Decks mode (Roulette.tsx)
// has one level pilot picked decks against each other instead.
import { useEffect, useRef, useState } from 'react';
import type { ModProblem } from '../mods/loader.ts';
import { aSeat, tally, type ArenaGame, type Entrant } from './arena.ts';
import type { ArenaRun, DeckChoice, FromArenaWorker, ToArenaWorker } from './protocol.ts';
import { Roulette } from './Roulette.tsx';
import './arena.css';

const percent = (x: number) => `${Math.round(x * 100)}%`;

export function Arena() {
  const worker = useRef<Worker | null>(null);
  const [entrants, setEntrants] = useState<Entrant[] | null>(null);
  const [deckCount, setDeckCount] = useState(0);
  const [choices, setChoices] = useState<DeckChoice[]>([]);
  const [mode, setMode] = useState<'bots' | 'decks'>('bots');
  const [problems, setProblems] = useState<ModProblem[]>([]);
  const [run, setRun] = useState<ArenaRun>({ a: 'level/medium', b: 'level/easy', games: 10, seed: 'arena-1' });
  const [shown, setShown] = useState<ArenaRun | null>(null);
  const [games, setGames] = useState<ArenaGame[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const runId = useRef(0);

  useEffect(() => {
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (event: MessageEvent<FromArenaWorker>) => {
      const message = event.data;
      if (message.type === 'list') {
        setEntrants(message.entrants);
        setDeckCount(message.decks.length);
        setChoices(message.choices);
        setProblems(message.problems);
        return;
      }
      if (message.id !== null && message.id !== runId.current) return;
      if (message.type === 'game') setGames((now) => [...now, message.game]);
      else if (message.type === 'done') setRunning(false);
      else {
        setError(message.message);
        setRunning(false);
      }
    };
    w.onerror = (event) => setError(event.message || 'The arena stopped with an error.');
    w.postMessage({ type: 'list' } satisfies ToArenaWorker);
    worker.current = w;
    return () => {
      w.terminate();
      worker.current = null;
    };
  }, []);

  const start = (event: React.FormEvent) => {
    event.preventDefault();
    runId.current++;
    setGames([]);
    setError(null);
    setShown(run);
    setRunning(true);
    worker.current?.postMessage({ type: 'run', run, id: runId.current } satisfies ToArenaWorker);
  };
  const stop = () => {
    worker.current?.postMessage({ type: 'stop' } satisfies ToArenaWorker);
    runId.current++;
    setRunning(false);
  };

  const name = (key: string) => entrants?.find((e) => e.key === key)?.name ?? key;
  const label = (key: string, other: string) => (key === other ? `${name(key)} A` : name(key));

  return (
    <main className="arena">
      <h1>Bot arena</h1>
      <div className="arena-modes" role="group" aria-label="Arena mode">
        <button type="button" aria-pressed={mode === 'bots'} onClick={() => setMode('bots')}>
          Bots
        </button>
        <button type="button" aria-pressed={mode === 'decks'} onClick={() => setMode('decks')}>
          Decks
        </button>
      </div>
      {mode === 'bots' ? (
        <p className="muted">
          Seeded games between two bots, each seeing only its own seat. Games come in pairs: the same decks and seed with the
          bots swapping seats, so each bot plays each deck and goes first once.
        </p>
      ) : (
        <p className="muted">
          A deck roulette: one level plays both seats, and each pair of games draws two of the decks you pick from the seed,
          each deck going first once. It shows which decks beat which with a bot at the wheel.
        </p>
      )}
      {!entrants ? (
        <p className="muted">Loading the bots…</p>
      ) : (
        <Roulette choices={choices} shown={mode === 'decks'} />
      )}
      {entrants && mode === 'bots' && (
        <form className="arena-form" onSubmit={start}>
          <BotSelect label="Bot A" value={run.a} entrants={entrants} onChange={(a) => setRun({ ...run, a })} />
          <BotSelect label="Bot B" value={run.b} entrants={entrants} onChange={(b) => setRun({ ...run, b })} />
          <label>
            Games
            <input
              type="number"
              min={2}
              max={400}
              step={2}
              value={run.games}
              onChange={(e) => setRun({ ...run, games: Math.max(2, Math.min(400, Number(e.target.value) || 2)) })}
            />
          </label>
          <label>
            Seed
            <input type="text" value={run.seed} onChange={(e) => setRun({ ...run, seed: e.target.value })} />
          </label>
          <div className="arena-buttons">
            <button type="submit" className="primary" disabled={running}>
              Play the games
            </button>
            {running && (
              <button type="button" onClick={stop}>
                Stop
              </button>
            )}
          </div>
          <p className="muted arena-decks">Dealt from {deckCount} decks: the six ready-made decks and every mod's decks.</p>
        </form>
      )}

      {mode === 'bots' && error && <p role="alert">The arena stopped: {error}</p>}

      {mode === 'bots' && shown && <Results run={shown} games={games} running={running} label={label} name={name} />}

      {problems.length > 0 && (
        <section className="mod-problems" aria-label="Mod problems">
          <h2>Mod problems</h2>
          <ul>
            {problems.map((p, i) => (
              <li key={i}>
                <span className="mono">{p.file}</span>: {p.message}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

function BotSelect(props: { label: string; value: string; entrants: Entrant[]; onChange: (key: string) => void }) {
  const sources = [...new Set(props.entrants.map((e) => e.source))];
  return (
    <label>
      {props.label}
      <select value={props.value} onChange={(e) => props.onChange(e.target.value)}>
        {sources.map((source) => (
          <optgroup key={source} label={source}>
            {props.entrants
              .filter((e) => e.source === source)
              .map((e) => (
                <option key={e.key} value={e.key}>
                  {e.name}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
      <span className="muted bot-description">{props.entrants.find((e) => e.key === props.value)?.description}</span>
    </label>
  );
}

interface ResultsProps {
  run: ArenaRun;
  games: ArenaGame[];
  running: boolean;
  label: (key: string, other: string) => string;
  name: (key: string) => string;
}

function Results({ run, games, running, label, name }: ResultsProps) {
  const t = tally(games);
  const a = label(run.a, run.b);
  const b = run.a === run.b ? `${name(run.b)} B` : name(run.b);
  const decided = t.aWins + t.bWins;
  return (
    <section className="arena-results" aria-label="Results">
      <p className="muted" role="status" data-testid="arena-progress">
        {running ? `Playing game ${games.length + 1} of ${run.games}…` : `${games.length} of ${run.games} games played.`}
      </p>
      <div className="arena-score" data-testid="arena-score">
        <span>
          {a} <strong>{t.aWins}</strong>
        </span>
        <span>
          {b} <strong>{t.bWins}</strong>
        </span>
        <span className="muted">No winner {t.undecided}</span>
      </div>
      {decided > 0 && (
        <>
          {/* A's share of the decided games, and below it the 95% interval around that share. */}
          <svg className="arena-bar" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
            <rect x="0" y="0" width="100" height="6" className="bar-b" />
            <rect x="0" y="0" width={t.rate * 100} height="6" className="bar-a" />
            <rect x={t.interval[0] * 100} y="8" width={(t.interval[1] - t.interval[0]) * 100} height="2" className="bar-interval" />
          </svg>
          <p data-testid="arena-rate">
            {a} wins {percent(t.rate)} of {decided} decided games; 95% interval {percent(t.interval[0])} to {percent(t.interval[1])}.
          </p>
        </>
      )}
      {t.forfeits.length > 0 && (
        <p className="arena-forfeits">
          {t.forfeits.length} game{t.forfeits.length === 1 ? '' : 's'} lost by a bot's answer it may not give:{' '}
          {name(t.forfeits[0]!.bot)} {t.forfeits[0]!.reason}.
        </p>
      )}
      {games.length > 0 && (
        <details>
          <summary>Every game</summary>
          <table className="arena-games">
            <thead>
              <tr>
                <th>Game</th>
                <th>{a}'s deck</th>
                <th>{b}'s deck</th>
                <th>Winner</th>
                <th>Turns</th>
              </tr>
            </thead>
            <tbody>
              {games.map((g) => {
                const seatA = aSeat(g.game);
                const seatB = seatA === 'south' ? 'north' : 'south';
                return (
                  <tr key={g.game}>
                    <td>{g.game + 1}</td>
                    <td>{g.decks[seatA]}</td>
                    <td>{g.decks[seatB]}</td>
                    <td>{g.winnerSeat === null ? 'None' : g.winnerSeat === seatA ? a : b}</td>
                    <td>{g.turns}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </details>
      )}
    </section>
  );
}
