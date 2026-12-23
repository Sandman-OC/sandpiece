// Playing against the computer: the setup screen, then the board.
import { useState } from 'react';
import { fieldLeaders } from '../field/deal.ts';
import type { GameSettings } from '../game/protocol.ts';
import { useGame } from '../game/useGame.ts';
import { Board } from './Board.tsx';
import { defaultSettings, randomSeed, Setup } from './Setup.tsx';
import './board.css';

const SAVED = 'sandpiece:last-game';

// The last game's choices come back next time, with a fresh seed.
function savedSettings(): GameSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED) ?? 'null') as GameSettings | null;
    // A Leader whose lists a field refresh dropped has nothing to deal.
    const computer = saved?.computer;
    const dealable = computer?.kind !== 'field' || fieldLeaders().some((l) => l.leader === computer.leaderId);
    if (saved?.player && saved.computer && dealable) return { ...defaultSettings(), ...saved, seed: randomSeed() };
  } catch {
    // A damaged entry is replaced by the next game's choices.
  }
  return defaultSettings();
}

export function Play() {
  const game = useGame();
  const [settings, setSettings] = useState<GameSettings | null>(null);
  const [choosing, setChoosing] = useState(true);

  const start = (next: GameSettings) => {
    localStorage.setItem(SAVED, JSON.stringify(next));
    setSettings(next);
    setChoosing(false);
    game.start(next);
  };

  let content;
  if (choosing || !settings) {
    content = (
      <Setup
        initial={settings ? { ...settings, seed: randomSeed() } : savedSettings()}
        onStart={start}
        {...(settings ? { onCancel: () => setChoosing(false) } : {})}
      />
    );
  } else if (game.error) {
    content = (
      <main className="play-setup">
        <p role="alert">The game stopped: {game.error}</p>
        <button type="button" onClick={() => setChoosing(true)}>
          New game
        </button>
      </main>
    );
  } else if (!game.snapshot) {
    content = (
      <main className="play-setup">
        <p className="muted">Shuffling…</p>
      </main>
    );
  } else {
    content = (
      <Board
        snapshot={game.snapshot}
        received={game.received}
        onPlay={game.play}
        onRestart={() => game.start(settings)}
        suggestions={!!settings.suggestions}
        onSuggestions={(on) => {
          const next = { ...settings, suggestions: on };
          localStorage.setItem(SAVED, JSON.stringify(next));
          setSettings(next);
          game.setSuggestions(on);
        }}
        coach={game.coach}
        onNewGame={() => setChoosing(true)}
        computerList={game.computerList}
        {...(game.recordId ? { onWatchReplay: () => (location.hash = `#replays/${game.recordId}`) } : {})}
      />
    );
  }
  return <div className="play">{content}</div>;
}
