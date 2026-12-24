// The Replays page (#replays): every kept game against the computer, newest
// first, the games of an OPTCGSim log opened here, and the viewer
// (#replays/<id>) that steps through one on the board.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Board } from '../board/Board.tsx';
import { catalogCard } from '../board/cards.ts';
import { COMPUTER_SEAT } from '../game/host.ts';
import { LEVELS } from '../game/computer.ts';
import type { BoardSnapshot } from '../game/protocol.ts';
import type { LogLine } from '../board/logWords.ts';
import { readOptcgsimLog, type SimGame, type SimLog } from './optcgsim.ts';
import { OPPONENT, simReplay } from './optcgsim-board.ts';
import { checkSimGame, type SimFlag, type SimRule } from './optcgsim-checks.ts';
import type { ReplayStep } from './rebuild.ts';
import { DealtListText } from '../board/DealtList.tsx';
import { yourMatchups, type WonLost } from './matchups.ts';
import { parseRecord, shareText, type GameRecord } from './record.ts';
import { flagged, reviewDone, reviewSentence, reviewSummary, ruleSentence, type Mark, type Review, type ReviewDepth } from './review.ts';
import { useReview, type ReviewState } from './useReview.ts';
import { deleteReplay, getReplay, KEPT, listReplays, saveReplay, starReplay } from './storage.ts';
import type { FromReplayWorker } from './worker.ts';
import '../board/board.css';
import './replays.css';

/** The viewer's address for a game of the open OPTCGSim log: #replays/optcgsim-<game number>. */
const SIM_PREFIX = 'optcgsim-';
// The open OPTCGSim log is kept for this tab only, so a reload keeps it open
// but it is never saved with the replays.
const SIM_KEY = 'sandpiece:optcgsim-log';

interface SimFile {
  name: string;
  log: SimLog;
}

function keptSimFile(): SimFile | null {
  try {
    const kept = sessionStorage.getItem(SIM_KEY);
    if (!kept) return null;
    const { name, text } = JSON.parse(kept) as { name: string; text: string };
    return { name, log: readOptcgsimLog(text) };
  } catch {
    return null;
  }
}

export function Replays({ id }: { id: string | null }) {
  // A file opened here is watched even when the browser cannot keep it.
  const [opened, setOpened] = useState<GameRecord | null>(null);
  const [simFile, setSimFile] = useState<SimFile | null>(keptSimFile);
  const simGame = id?.startsWith(SIM_PREFIX) ? (simFile?.log.games[Number(id.slice(SIM_PREFIX.length)) - 1] ?? null) : undefined;
  const record = useMemo(
    () => (id === null || simGame !== undefined ? null : opened?.id === id ? opened : getReplay(id)),
    [id, opened, simGame],
  );
  const open = (next: GameRecord) => {
    setOpened(next);
    location.hash = `#replays/${next.id}`;
  };
  const openSim = (name: string, text: string) => {
    const log = readOptcgsimLog(text);
    try {
      sessionStorage.setItem(SIM_KEY, JSON.stringify({ name, text }));
    } catch {
      // Still open in this page when the tab cannot keep it.
    }
    setSimFile({ name, log });
  };
  if (id === null) return <ReplayList onOpen={open} simFile={simFile} onOpenSim={openSim} />;
  if (simGame) return <SimViewer key={id} game={simGame} />;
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
  const url = URL.createObjectURL(new Blob([shareText(record)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName(record);
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

const simLeader = (game: SimGame, player: 1 | 2) => {
  const id = game.leaders[player];
  return (id && catalogCard(id)?.name) ?? id ?? 'Leader not named';
};

interface ReplayListProps {
  onOpen: (record: GameRecord) => void;
  simFile: SimFile | null;
  /** Reads an OPTCGSim log's text; throws with a sentence when it is not one. */
  onOpenSim: (name: string, text: string) => void;
}

function ReplayList({ onOpen, simFile, onOpenSim }: ReplayListProps) {
  const [records, setRecords] = useState(() => listReplays());
  const [deleting, setDeleting] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [dropping, setDropping] = useState(false);
  const file = useRef<HTMLInputElement | null>(null);
  const simInput = useRef<HTMLInputElement | null>(null);
  const reload = () => setRecords(listReplays());

  const readSim = async (chosen: File | undefined) => {
    if (!chosen) return;
    try {
      onOpenSim(chosen.name, await chosen.text());
      setProblem(null);
    } catch (error) {
      setProblem((error as Error).message);
    }
  };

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
    <main
      className={dropping ? 'shell replays dropping' : 'shell replays'}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes('Files')) return;
        event.preventDefault();
        setDropping(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropping(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDropping(false);
        void readSim(event.dataTransfer.files[0]);
      }}
    >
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
      <p className="replay-file">
        <button type="button" onClick={() => simInput.current?.click()}>
          Open an OPTCGSim log
        </button>
        <input
          ref={simInput}
          type="file"
          accept=".log,.txt,text/plain"
          hidden
          aria-label="OPTCGSim log"
          onChange={(event) => {
            const input = event.target;
            void readSim(input.files?.[0]).finally(() => {
              input.value = '';
            });
          }}
        />
        <span className="muted">
          Or drop one on this page. OPTCGSim saves them in its <span className="mono">{'CombatLogs\\AutoSaved'}</span> folder;
          this browser reads the file and sends it nowhere.
        </span>
      </p>
      {problem && (
        <p className="replay-problem" role="alert">
          {problem}
        </p>
      )}
      {simFile && (
        <section className="sim-file">
          <h2>
            OPTCGSim log <span className="mono">{simFile.name}</span>
          </h2>
          <ul className="replay-list" aria-label="Games in the OPTCGSim log">
            {simFile.log.games.map((game) => (
              <li key={game.number} className="replay-row" data-sim-game={game.number}>
                <a className="replay-open" href={`#replays/${SIM_PREFIX}${game.number}`}>
                  <span className="replay-leaders">
                    {simLeader(game, 1)} vs {simLeader(game, 2)}
                  </span>
                  <span className="replay-facts">
                    <span>
                      Game {game.number} of {simFile.log.games.length}
                    </span>
                    <span>OPTCGSim {game.version}</span>
                    <span className={game.ending.winner ? 'replay-result' : 'replay-result unfinished'}>{game.ending.text}</span>
                    <span>
                      {game.turns} turn{game.turns === 1 ? '' : 's'}
                    </span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <MatchupTable records={records} />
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
                    {record.suggested && (
                      <span className="replay-suggested" data-testid="replay-suggested" title="Suggested plays were shown in this game">
                        With suggestions
                      </span>
                    )}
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

/** Your won and lost against each Leader the computer played in the kept replays, level by level. */
function MatchupTable({ records }: { records: readonly GameRecord[] }) {
  const rows = useMemo(() => yourMatchups(records), [records]);
  if (rows.length === 0) return null;
  const levels = LEVELS.filter((level) => rows.some((row) => row.levels[level.id]));
  const cell = (wl: WonLost | undefined) => (wl ? `${wl.won}–${wl.lost}` : '');
  return (
    <section className="matchups">
      <h2>Your matchups</h2>
      <table aria-label="Your matchups">
        <thead>
          <tr>
            <th scope="col">Computer's Leader</th>
            {levels.map((level) => (
              <th key={level.id} scope="col">
                {level.name}
              </th>
            ))}
            <th scope="col">All</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.leader} data-leader={row.leader}>
              <th scope="row">
                {catalogCard(row.leader)?.name ?? row.leader} <span className="mono muted">{row.leader}</span>
              </th>
              {levels.map((level) => (
                <td key={level.id}>{cell(row.levels[level.id])}</td>
              ))}
              <td>{cell(row.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="help muted">Won–lost against each Leader the computer played, from these replays. Draws and unfinished games are left out.</p>
    </section>
  );
}

type Rebuilt ={ steps: ReplayStep[]; stopped: string | null } | { error: string };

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
  const review = useReview(record);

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
  return (
    <StepViewer
      steps={steps}
      stopped={stopped}
      opponent="The computer"
      {...(record.computerList ? { note: <DealtListText dealt={record.computerList} /> } : {})}
      review={(at, go) => <ReviewBar state={review} at={at} go={go} />}
    />
  );
}

/** A game read from an OPTCGSim log, on the same board and replay bar. */
function SimViewer({ game }: { game: SimGame }) {
  const { steps, lines } = useMemo(() => simReplay(game, catalogCard), [game]);
  const flags = useMemo(() => checkSimGame(game, catalogCard), [game]);
  if (steps.length === 0) {
    return (
      <main className="shell replays">
        <h1>Replays</h1>
        <p role="alert">{game.stopped ?? 'This game of the log has nothing to show.'}</p>
        <a href="#replays">All replays</a>
      </main>
    );
  }
  return (
    <StepViewer
      steps={steps}
      stopped={game.stopped}
      opponent={OPPONENT}
      lines={lines}
      review={(at, go) => <SimChecks flags={flags} at={at} go={go} />}
    />
  );
}

interface StepViewerProps {
  steps: ReplayStep[];
  stopped: string | null;
  opponent: string;
  /** Each step's game log line, for a replay whose log is not the engine's. */
  lines?: LogLine[];
  /** Shown under the replay controls, such as which tournament list the computer played. */
  note?: ReactNode;
  /** The review's controls and its word on the step shown, for the side panel of a replay that can be reviewed. */
  review?: (at: number, go: (to: number) => void) => ReactNode;
}

function StepViewer({ steps, stopped, opponent, lines, note, review }: StepViewerProps) {
  const [at, setAt] = useState(0);
  const [showAll, setShowAll] = useState(false);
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
      {note}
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
          opponent,
          controls: (
            <a className="replay-back" href="#replays">
              All replays
            </a>
          ),
          dialog: null,
          replay: {
            before: at > 0 ? steps[at - 1]!.snapshot : null,
            bar,
            ...(review ? { side: review(at, go) } : {}),
            ...(lines ? { log: { lines: lines.slice(0, at + 1), newLines: new Set([lines[at]!.id]) } } : {}),
          },
        }}
      />
    </div>
  );
}

const MARK_WORDS: Record<Mark, string> = { best: 'Best', close: 'Close', costly: 'Costly' };
const DEPTHS: { depth: ReviewDepth; name: string; time: string }[] = [
  { depth: 'quick', name: 'Quick', time: 'about 5 minutes' },
  { depth: 'deep', name: 'Deep', time: 'about 20 minutes' },
];

function summaryText(review: Review): string {
  const counts = reviewSummary(review);
  const rules = review.moves.filter((m) => m.rule).length;
  const marks = `Best ${counts.best}, Close ${counts.close}, Costly ${counts.costly}`;
  return rules ? `${marks}; ${rules} missed a rule check` : marks;
}

/**
 * The review at the head of the side panel: the Review button and its two depths,
 * the review's progress, its summary, Previous and Next flagged, and what
 * the review says of the move that reached the step shown.
 */
function ReviewBar({ state, at, go }: { state: ReviewState; at: number; go: (to: number) => void }) {
  const [choosing, setChoosing] = useState(false);
  const { review, running, error } = state;
  // A move made at step m is shown reaching step m + 1.
  const shownAt = (move: number) => move + 1;
  const flags = review ? review.moves.filter(flagged).map((m) => shownAt(m.move)) : [];
  const here = review?.moves.find((m) => shownAt(m.move) === at);
  const depthName = (depth: ReviewDepth) => DEPTHS.find((d) => d.depth === depth)!.name;

  const controls = running ? (
    <>
      <span className="review-progress" data-testid="review-progress" aria-live="polite">
        {depthName(review?.depth ?? 'quick')} review: {review ? `${review.moves.length} of ${review.total} decisions` : 'setting up…'}
      </span>
      {review && <progress max={review.total || 1} value={review.moves.length} aria-label="Review progress" />}
      <button type="button" onClick={state.stop}>
        Stop
      </button>
    </>
  ) : choosing ? (
    <span className="review-depths" role="group" aria-label="Review depth">
      {DEPTHS.map(({ depth, name, time }) => {
        const goesOn = review?.depth === depth && !reviewDone(review);
        return (
          <button
            key={depth}
            type="button"
            onClick={() => {
              setChoosing(false);
              state.start(depth);
            }}
          >
            {goesOn ? `Continue ${name.toLowerCase()} review` : `${name} review`} <span className="muted">({time})</span>
          </button>
        );
      })}
      <button type="button" onClick={() => setChoosing(false)}>
        Cancel
      </button>
    </span>
  ) : (
    <button type="button" onClick={() => setChoosing(true)}>
      {review ? 'Review again…' : 'Review…'}
    </button>
  );

  return (
    <section className="replay-review" aria-label="Review">
      <h2>Review</h2>
      <div className="review-controls">
        {controls}
        {review && review.moves.length > 0 && (
          <>
            <span className="review-summary" data-testid="review-summary">
              {summaryText(review)}
              {!reviewDone(review) && !running && (
                <span className="muted">
                  {' '}
                  ({review.moves.length} of {review.total} reviewed)
                </span>
              )}
            </span>
            <FlagButtons flags={flags} at={at} go={go} />
          </>
        )}
      </div>
      {here && (
        <p className={`review-note mark-${here.mark ?? 'none'}${flagged(here) ? ' flagged' : ''}`} data-testid="review-note">
          <strong className="review-mark">{here.mark ? MARK_WORDS[here.mark] : 'Not weighed'}</strong> {here.playedText}.
          {here.betterText && <> Better: {here.betterText}.</>} {reviewSentence(here)}
        </p>
      )}
      {error && (
        <p className="replay-stopped" role="alert">
          The review stopped: {error}
        </p>
      )}
    </section>
  );
}

/** Previous flagged and Next flagged: the nearest flagged step before and after the one shown. */
function FlagButtons({ flags, at, go }: { flags: readonly number[]; at: number; go: (to: number) => void }) {
  const previous = [...flags].reverse().find((step) => step < at);
  const next = flags.find((step) => step > at);
  return (
    <>
      <button type="button" onClick={() => previous !== undefined && go(previous)} disabled={previous === undefined}>
        Previous flagged
      </button>
      <button type="button" onClick={() => next !== undefined && go(next)} disabled={next === undefined}>
        Next flagged
      </button>
    </>
  );
}

const SIM_RULE_NAMES: Record<SimRule, [one: string, more: string]> = {
  'attack-into-stronger': ['attack into more power', 'attacks into more power'],
  'counter-on-failing-attack': ['counter not needed', 'counters not needed'],
  'block-declined': ['[Blocker] not used', '[Blocker]s not used'],
  'turn-end-with-play': ['turn ended with a play left', 'turns ended with a play left'],
};

function simSummary(flags: readonly SimFlag[]): string {
  if (flags.length === 0) return 'Nothing flagged';
  const counts = new Map<SimRule, number>();
  for (const f of flags) counts.set(f.rule, (counts.get(f.rule) ?? 0) + 1);
  const parts = [...counts].map(([rule, n]) => `${n} ${SIM_RULE_NAMES[rule][n === 1 ? 0 : 1]}`);
  return `Flagged ${flags.length}: ${parts.join(', ')}`;
}

/**
 * An OPTCGSim game's review at the head of the side panel: the rule checks
 * of your choices, worked out when the game opens, with Previous and Next
 * flagged and what the log showed at a flagged step.
 */
function SimChecks({ flags, at, go }: { flags: readonly SimFlag[]; at: number; go: (to: number) => void }) {
  const steps = [...new Set(flags.map((f) => f.step))];
  const here = flags.filter((f) => f.step === at);
  return (
    <section className="replay-review" aria-label="Review">
      <h2>Review</h2>
      <div className="review-controls">
        <span className="review-summary" data-testid="review-summary">
          {simSummary(flags)}
        </span>
        {flags.length > 0 && <FlagButtons flags={steps} at={at} go={go} />}
      </div>
      <p className="review-scope muted">Rule checks only: no search weighs other plays in a log.</p>
      {here.map((flag) => (
        <p key={flag.rule} className="review-note mark-none flagged" data-testid="review-note">
          <strong className="review-mark">Flagged</strong> {ruleSentence(flag.rule)} {flag.text}
        </p>
      ))}
    </section>
  );
}
