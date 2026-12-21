/// <reference lib="webworker" />
// Puzzles run here, off the page: loading the mods checks every puzzle on
// the engine, and the solver weighs the opponent's answers.
import { siteMods } from '../mods/index.ts';
import { PuzzleHost } from './host.ts';
import type { FromPuzzleWorker, ToPuzzleWorker } from './protocol.ts';

declare const self: DedicatedWorkerGlobalScope;

let host: PuzzleHost | null = null;
let key = '';
let pace = 0;
let timer: ReturnType<typeof setTimeout> | null = null;

function post(message: FromPuzzleWorker) {
  self.postMessage(message);
}

function publish() {
  if (host) post({ type: 'snapshot', key, snapshot: host.snapshot() });
}

// The opponent answers one prompt per tick, pace milliseconds apart, so the
// player can follow each answer on the board and in the log.
function scheduleOpponent() {
  if (timer !== null) clearTimeout(timer);
  timer = null;
  const current = host;
  if (!current || !current.opponentToMove()) return;
  timer = setTimeout(() => {
    timer = null;
    if (host !== current) return;
    try {
      current.stepOpponent();
    } catch (error) {
      post({ type: 'error', message: String((error as Error)?.message ?? error) });
      return;
    }
    publish();
    scheduleOpponent();
  }, pace);
}

async function handle(message: ToPuzzleWorker) {
  if (message.type === 'list') {
    const set = await siteMods();
    post({
      type: 'list',
      puzzles: set.puzzles.map((p) => ({
        key: p.key,
        modName: p.mod.name,
        file: p.file,
        title: p.puzzle.title,
        summary: p.puzzle.summary,
        difficulty: p.puzzle.difficulty,
        hint: p.puzzle.hint,
        showOpponentHand: p.puzzle.showOpponentHand,
      })),
      problems: set.problems,
    });
    return;
  }
  if (message.type === 'start') {
    const set = await siteMods();
    const loaded = set.puzzles.find((p) => p.key === message.key);
    if (!loaded) throw new Error(`There is no puzzle ${message.key}.`);
    pace = message.pace;
    key = loaded.key;
    host = new PuzzleHost(loaded.puzzle);
  } else if (message.type === 'answer') {
    if (host) post({ type: 'answer', key, steps: host.answer() });
    return;
  } else if (host) {
    host.play(message.command);
  }
  publish();
  scheduleOpponent();
}

// Messages are handled in the order they came, one at a time, so a move sent
// while the mods are still loading waits for its puzzle to start.
let queue: Promise<void> = Promise.resolve();
self.onmessage = (event: MessageEvent<ToPuzzleWorker>) => {
  queue = queue.then(() =>
    handle(event.data).catch((error: unknown) => post({ type: 'error', message: String((error as Error)?.message ?? error) })),
  );
};
