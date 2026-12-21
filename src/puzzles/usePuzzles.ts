// The page's handle on the puzzle worker: the puzzle list, starting a
// puzzle, the player's commands and the answer line.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameCommand } from '../engine/adapter.ts';
import type { ModProblem } from '../mods/loader.ts';
import type { DescribedStep } from './describe.ts';
import type { PuzzleSnapshot } from './host.ts';
import type { FromPuzzleWorker, PuzzleEntry, ToPuzzleWorker } from './protocol.ts';

/** Milliseconds between the opponent's answers; ?pace=0 in the address makes them at once. */
function paceFromAddress(): number {
  const value = new URLSearchParams(location.search).get('pace');
  const pace = value === null ? NaN : Number(value);
  return Number.isFinite(pace) && pace >= 0 ? pace : 500;
}

export interface Puzzles {
  list: { puzzles: PuzzleEntry[]; problems: ModProblem[] } | null;
  key: string | null;
  snapshot: PuzzleSnapshot | null;
  /** Counts snapshots received, so a change can be waited for. */
  received: number;
  /** The answer line once asked for; 'working' while the solver finds it. */
  answer: DescribedStep[] | 'working' | null;
  error: string | null;
  start(key: string): void;
  play(command: GameCommand): void;
  askAnswer(): void;
  leave(): void;
}

export function usePuzzles(): Puzzles {
  const worker = useRef<Worker | null>(null);
  const [list, setList] = useState<Puzzles['list']>(null);
  const [key, setKey] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<PuzzleSnapshot | null>(null);
  const [received, setReceived] = useState(0);
  const [answer, setAnswer] = useState<Puzzles['answer']>(null);
  const [error, setError] = useState<string | null>(null);
  const current = useRef<string | null>(null);

  useEffect(() => {
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (event: MessageEvent<FromPuzzleWorker>) => {
      const message = event.data;
      if (message.type === 'list') setList({ puzzles: message.puzzles, problems: message.problems });
      else if (message.type === 'error') setError(message.message);
      // A snapshot or answer for a puzzle the player has left is dropped.
      else if (message.key !== current.current) return;
      else if (message.type === 'snapshot') {
        setSnapshot(message.snapshot);
        setReceived((n) => n + 1);
      } else setAnswer(message.steps);
    };
    w.onerror = (event) => setError(event.message || 'The puzzles stopped with an error.');
    worker.current = w;
    w.postMessage({ type: 'list' } satisfies ToPuzzleWorker);
    return () => {
      w.terminate();
      worker.current = null;
    };
  }, []);

  const send = useCallback((message: ToPuzzleWorker) => worker.current?.postMessage(message), []);
  const start = useCallback(
    (next: string) => {
      current.current = next;
      setKey(next);
      setError(null);
      setSnapshot(null);
      setAnswer(null);
      send({ type: 'start', key: next, pace: paceFromAddress() });
    },
    [send],
  );
  const play = useCallback((command: GameCommand) => send({ type: 'play', command }), [send]);
  const askAnswer = useCallback(() => {
    setAnswer((now) => now ?? 'working');
    send({ type: 'answer' });
  }, [send]);
  const leave = useCallback(() => {
    current.current = null;
    setKey(null);
    setSnapshot(null);
    setAnswer(null);
  }, []);

  return { list, key, snapshot, received, answer, error, start, play, askAnswer, leave };
}
