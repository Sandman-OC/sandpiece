// The Replays page (#replays): every kept game against the computer, newest
// first, and the viewer (#replays/<id>) that steps through one on the board.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Board } from '../board/Board.tsx';
import { catalogCard } from '../board/cards.ts';
import { COMPUTER_SEAT } from '../game/host.ts';
import { LEVELS } from '../game/computer.ts';
import type { BoardSnapshot } from '../game/protocol.ts';
import type { ReplayStep } from './rebuild.ts';
import { parseRecord, type GameRecord } from './record.ts';
import { deleteReplay, getReplay, KEPT, listReplays, saveReplay, starReplay } from './storage.ts';
import type { FromReplayWorker } from './worker.ts';
import '../board/board.css';
import './replays.css';

export function Replays({ id }: { id: string | null }) {
  // A file opened here is watched even when the browser cannot keep it.
  const [opened, setOpened] = useState<GameRecord | null>(null);
  const record = useMemo(() => (id === null ? null : opened?.id === id ? opened : getReplay(id)), [id, opened]);
  const open = (next: GameRecord) => {
    setOpened(next);
    location.hash = `#replays/${next.id}`;
  };
  if (id === null) return <ReplayList onOpen={open} />;
  if (!record) {
    return (
      <main className="shell replays">
        <h1>Replays</h1>
        <p role="alert">This replay is not kept in this browser.</p>
        <a href="#replays">All replays</a>
      </main>
    );
  }
  return <ReplayViewer key={record.id} record={record} />;
}

const leaderName = (deck: GameRecord['decks']['player']) => catalogCard(deck.leader)?.name ?? deck.leader;

function resultText(record: GameRecord): string {
  if (!record.result) return 'Unfinished';
  return { player: 'You won', computer: 'The computer won', draw: 'Draw' }[record.result.winner];
}

function fileName(record: GameRecord): string {
  const d = new Date(record.startedAt);
  const two = (n: number) => String(n).padStart(2, '0');
  return `sandpiece-replay-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.json`;
}

function download(record: GameRecord) {
  const { starred: _starred, ...shared } = record;
  const url = URL.createObjectURL(new Blob([JSON.stringify(shared)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName(record);
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function ReplayList({ onOpen }: { onOpen: (record: GameRecord) => void }) {
  const [records, setRecords] = useState(() => listReplays());
  const [deleting, setDeleting] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const file = useRef<HTMLInputElement | null>(null);
  const reload = () => setRecords(listReplays());

  const openFile = async (input: HTMLInputElement) => {
    const chosen = input.files?.[0];
    if (!chosen) return;
    try {
      const record = parseRecord(await chosen.text());
      setProblem(null);
      try {
        saveReplay(record);
      } catch {
        // Watched without being kept when the browser's storage refuses it.
      }
      onOpen(record);
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      // Cleared only once read: WebKit can drop a read whose input was emptied
      // first. Cleared at all so choosing the same file again still opens it.
      input.value = '';
    }
  };

  return (
    <main className="shell replays">
      <h1>Replays</h1>
      <p className="lead">
        Every game against the computer is kept in this browser: the newest {KEPT}, and any you star.
      </p>
      <p className="replay-file">
        <button type="button" onClick={() => file.current?.click()}>
          Open a replay file
        </button>
        <input
          ref={file}
          type="file"
          accept=".json,application/json"
          hidden
          aria-label="Replay file"
          onChange={(event) => {
            void openFile(event.target);
          }}
        />
      </p>
      {problem && (
        <p className="replay-problem" role="alert">
          {problem}
        </p>
      )}
      {records.length === 0 ? (
        <p className="muted">No replays yet. Play a game against the computer and it is kept here.</p>
      ) : (
        <ul className="replay-list" aria-label="Kept replays">
          {records.map((record) => {
            const level = LEVELS.find((l) => l.id === record.settings.level)?.name ?? record.settings.level;
            const date = new Date(record.startedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
            return (
              <li key={record.id} className="replay-row" data-replay-id={record.id}>
                <a className="replay-open" href={`#replays/${record.id}`}>
                  <span className="replay-leaders">
                    {leaderName(record.decks.player)} vs {leaderName(record.decks.computer)}
                  </span>
                  <span className="replay-facts">
                    <span>{date}</span>
                    <span>{level}</span>
                    <span className={record.result ? 'replay-result' : 'replay-result unfinished'}>{resultText(record)}</span>
                    <span>
                      {record.turns} turn{record.turns === 1 ? '' : 's'}
                    </span>
                  </span>
                </a>
                {deleting === record.id ? (
                  <span className="replay-actions" role="group" aria-label="Delete this replay?">
                    <span>Delete?</span>
                    <button
                      type="button"
                      className="danger"
                      onClick={() => {
                        deleteReplay(record.id);
                        setDeleting(null);
                        reload();
                      }}
                    >
                      Delete
                    </button>
                    <button type="button" onClick={() => setDeleting(null)}>
                      Keep
                    </button>
                  </span>
                ) : (
                  <span className="replay-actions">
                    <button
                      type="button"
                      aria-pressed={!!record.starred}
                      aria-label={record.starred ? 'Starred: kept past the newest 50' : 'Star to keep'}
                      className={record.starred ? 'replay-star starred' : 'replay-star'}
                      onClick={() => {
                        starReplay(record.id, !record.starred);
                        reload();
                      }}
                    >
                      {record.starred ? '★' : '☆'}
                    </button>
                    <button type="button" onClick={() => download(record)}>
                      Download
                    </button>
                    <button type="button" onClick={() => setDeleting(record.id)}>
                      Delete…
                    </button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

type Rebuilt = { steps: ReplayStep[]; stopped: string | null } | { error: string };

/** Rebuilds the record in a worker of its own. */
function useRebuilt(record: GameRecord): Rebuilt | null {
  const [rebuilt, setRebuilt] = useState<Rebuilt | null>(null);
  useEffect(() => {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (event: MessageEvent<FromReplayWorker>) => {
      const message = event.data;
      setRebuilt(message.type === 'ready' ? { steps: message.steps, stopped: message.stopped } : { error: message.message });
    };
    worker.onerror = (event) => setRebuilt({ error: event.message || 'The replay could not be set up.' });
    worker.postMessage({ type: 'open', record });
    return () => worker.terminate();
  }, [record]);
  return rebuilt;
}

/** The turn a step is in; setup, which the engine counts as turn 1, is turn 0 here. */
function turnOf(steps: ReplayStep[], at: number): number {
  const { view } = steps[at]!.snapshot;
  return view.status === 'setup' ? 0 : view.turnNumber;
}

/** The step a turn begins at, for any step in it. */
function turnStart(steps: ReplayStep[], at: number): number {
  const turn = turnOf(steps, at);
  while (at > 0 && turnOf(steps, at - 1) === turn) at--;
  return at;
}

function ReplayViewer({ record }: { record: GameRecord }) {
  const rebuilt = useRebuilt(record);
  const [at, setAt] = useState(0);
  const [showAll, setShowAll] = useState(false);

  if (!rebuilt) {
    return (
      <div className="play">
        <main className="play-setup">
          <p className="muted">Setting up the replay…</p>
        </main>
      </div>
    );
  }
  const steps = 'error' in rebuilt ? [] : rebuilt.steps;
  const stopped = 'error' in rebuilt ? rebuilt.error : rebuilt.stopped;
  if (steps.length === 0) {
    return (
      <main className="shell replays">
        <h1>Replays</h1>
        <p role="alert">{stopped}</p>
        <a href="#replays">All replays</a>
      </main>
    );
  }

  const last = steps.length - 1;
  const go = (to: number) => setAt(Math.max(0, Math.min(last, to)));
  const shown = (i: number): BoardSnapshot => {
    const { snapshot, computerSide } = steps[i]!;
    if (!showAll) return snapshot;
    return { ...snapshot, view: { ...snapshot.view, players: { ...snapshot.view.players, [COMPUTER_SEAT]: computerSide } } };
  };
  const turnBack = () => {
    const start = turnStart(steps, at);
    go(start < at ? start : at > 0 ? turnStart(steps, at - 1) : 0);
  };
  const turnOn = () => {
    const turn = turnOf(steps, at);
    let next = at;
    while (next < last && turnOf(steps, next) === turn) next++;
    go(next);
  };

  const bar = (
    <nav className="replay-bar" aria-label="Replay controls">
      <div className="replay-steps">
        <button type="button" onClick={() => go(0)} disabled={at === 0}>
          Start
        </button>
        <button type="button" onClick={turnBack} disabled={at === 0}>
          Turn back
        </button>
        <button type="button" onClick={() => go(at - 1)} disabled={at === 0}>
          Move back
        </button>
        <span className="replay-step" data-testid="replay-step" aria-live="polite">
          Step {at} of {last}
        </span>
        <button type="button" className="primary" onClick={() => go(at + 1)} disabled={at === last}>
          Move on
        </button>
        <button type="button" onClick={turnOn} disabled={at === last}>
          Turn on
        </button>
        <button type="button" onClick={() => go(last)} disabled={at === last}>
          End
        </button>
        <label className="replay-switch">
          <input type="checkbox" role="switch" checked={showAll} onChange={(event) => setShowAll(event.target.checked)} />
          Show all cards
        </label>
      </div>
      {stopped && (
        <p className="replay-stopped" role="alert">
          {stopped}
        </p>
      )}
    </nav>
  );

  return (
    <div className="play">
      <Board
        snapshot={shown(at)}
        received={at}
        onPlay={() => {}}
        chrome={{
          opponent: 'The computer',
          controls: (
            <a className="replay-back" href="#replays">
              All replays
            </a>
          ),
          dialog: null,
          replay: { before: at > 0 ? steps[at - 1]!.snapshot : null, bar },
        }}
      />
    </div>
  );
}
