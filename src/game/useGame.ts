// The page's handle on the game worker: start a game, send the player's
// commands, and receive snapshots of the player's view.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameCommand } from '../engine/adapter.ts';
import type { FromWorker, GameSettings, Snapshot, ToWorker } from './protocol.ts';

/** Milliseconds between computer moves; ?pace=0 in the address plays them at once. */
function paceFromAddress(): number {
  const value = new URLSearchParams(location.search).get('pace');
  const pace = value === null ? NaN : Number(value);
  return Number.isFinite(pace) && pace >= 0 ? pace : 500;
}

export interface Game {
  snapshot: Snapshot | null;
  /** Counts snapshots received, so a change can be waited for. */
  received: number;
  error: string | null;
  start(settings: GameSettings): void;
  play(command: GameCommand): void;
}

export function useGame(): Game {
  const worker = useRef<Worker | null>(null);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [received, setReceived] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (event: MessageEvent<FromWorker>) => {
      const message = event.data;
      if (message.type === 'snapshot') {
        setSnapshot(message.snapshot);
        setReceived((n) => n + 1);
      } else setError(message.message);
    };
    w.onerror = (event) => setError(event.message || 'The game stopped with an error.');
    worker.current = w;
    return () => {
      w.terminate();
      worker.current = null;
    };
  }, []);

  const send = useCallback((message: ToWorker) => worker.current?.postMessage(message), []);
  const start = useCallback(
    (settings: GameSettings) => {
      setError(null);
      setSnapshot(null);
      send({ type: 'start', settings, pace: paceFromAddress() });
    },
    [send],
  );
  const play = useCallback((command: GameCommand) => send({ type: 'play', command }), [send]);

  return { snapshot, received, error, start, play };
}
