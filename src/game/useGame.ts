// The page's handle on the game worker: start a game, send the player's
// commands, and receive snapshots of the player's view. The game's record
// comes with each snapshot and is saved here, as the worker has no local storage.
import { useCallback, useEffect, useRef, useState } from 'react';
import { botWorkerCount, startBotWorkers } from '../bots/pool.ts';
import type { GameCommand } from '../engine/adapter.ts';
import type { DealtList } from '../field/deal.ts';
import { saveReplay } from '../replay/storage.ts';
import type { Coach } from './coach.ts';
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
  /** The saved replay of the game being played; null until it is saved. */
  recordId: string | null;
  /** The tournament list the computer was dealt, when its deck is one; for the game-over dialog. */
  computerList: DealtList | null;
  /** What the Suggestions panel shows; null while it is off. */
  coach: Coach | null;
  start(settings: GameSettings): void;
  play(command: GameCommand): void;
  /** Turns the Suggestions panel on or off for the game being played. */
  setSuggestions(on: boolean): void;
}

export function useGame(): Game {
  const worker = useRef<Worker | null>(null);
  const bots = useRef<{ terminate(): void } | null>(null);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [received, setReceived] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [recordId, setRecordId] = useState<string | null>(null);
  const [computerList, setComputerList] = useState<DealtList | null>(null);
  const [coach, setCoach] = useState<Coach | null>(null);

  useEffect(() => {
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (event: MessageEvent<FromWorker>) => {
      const message = event.data;
      if (message.type === 'snapshot') {
        setSnapshot(message.snapshot);
        setReceived((n) => n + 1);
      } else if (message.type === 'coach') {
        setCoach(message.coach);
      } else if (message.type === 'record') {
        setComputerList(message.record.computerList ?? null);
        // Storage can refuse a save, as in a private window; the game plays
        // on, and the game-over dialog then offers no replay.
        try {
          saveReplay(message.record);
          setRecordId(message.record.id);
        } catch {
          setRecordId(null);
        }
      } else setError(message.message);
    };
    w.onerror = (event) => setError(event.message || 'The game stopped with an error.');
    worker.current = w;
    return () => {
      w.terminate();
      worker.current = null;
      bots.current?.terminate();
      bots.current = null;
    };
  }, []);

  const send = useCallback((message: ToWorker) => worker.current?.postMessage(message), []);
  const start = useCallback(
    (settings: GameSettings) => {
      setError(null);
      setSnapshot(null);
      setRecordId(null);
      setComputerList(null);
      setCoach(null);
      bots.current?.terminate();
      bots.current = null;
      // Pro's search is split across bot workers the page starts, one per
      // spare processor; with one, the game worker searches itself. The
      // Suggestions panel's search runs on the same workers, at least one.
      const count = botWorkerCount(navigator.hardwareConcurrency || 1);
      const servesComputer = settings.level === 'pro' && count > 1;
      if (servesComputer || settings.suggestions) {
        const started = startWorkers(count, servesComputer);
        worker.current?.postMessage({ type: 'start', settings, pace: paceFromAddress(), botPorts: started.ports } satisfies ToWorker, started.ports);
      } else {
        send({ type: 'start', settings, pace: paceFromAddress() });
      }
    },
    [send],
  );
  const play = useCallback((command: GameCommand) => send({ type: 'play', command }), [send]);
  const setSuggestions = useCallback(
    (on: boolean) => {
      if (!on) setCoach(null);
      if (on && !bots.current) {
        const started = startWorkers(botWorkerCount(navigator.hardwareConcurrency || 1), false);
        worker.current?.postMessage({ type: 'suggestions', on, botPorts: started.ports } satisfies ToWorker, started.ports);
      } else send({ type: 'suggestions', on });
    },
    [send],
  );

  // A fault in workers searching the computer's moves stops the game, which
  // cannot go on without them; in workers serving only the Suggestions panel
  // it shows in the panel, and turning the panel off and on starts new ones.
  function startWorkers(count: number, servesComputer: boolean) {
    const started = startBotWorkers(count, (message) => {
      if (bots.current !== started) return;
      if (servesComputer) {
        setError(message);
        return;
      }
      started.terminate();
      bots.current = null;
      send({ type: 'suggestionsFailed', message });
    });
    bots.current = started;
    return started;
  }

  return { snapshot, received, error, recordId, computerList, coach, start, play, setSuggestions };
}
