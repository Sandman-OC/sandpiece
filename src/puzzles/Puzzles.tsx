// Lethal puzzles: the list of every mod's puzzles, then one puzzle on the
// board. The player wins this turn or fails; a hint and the answer line are
// there on request.
import { useEffect, useState } from 'react';
import { Board, type BoardChrome } from '../board/Board.tsx';
import type { DescribedStep } from './describe.ts';
import type { PuzzleEntry } from './protocol.ts';
import { usePuzzles, type Puzzles as PuzzlesHandle } from './usePuzzles.ts';
import '../board/board.css';
import './puzzles.css';

const SOLVED = 'sandpiece:solved-puzzles';

function readSolved(): Set<string> {
  try {
    const saved = JSON.parse(localStorage.getItem(SOLVED) ?? '[]') as unknown;
    return new Set(Array.isArray(saved) ? saved.filter((k): k is string => typeof k === 'string') : []);
  } catch {
    // A damaged entry starts the record again.
    return new Set();
  }
}

export function Puzzles() {
  const puzzles = usePuzzles();
  const [solved, setSolved] = useState(readSolved);
  const status = puzzles.snapshot?.status;

  useEffect(() => {
    if (status !== 'solved' || !puzzles.key || solved.has(puzzles.key)) return;
    const next = new Set(solved).add(puzzles.key);
    localStorage.setItem(SOLVED, JSON.stringify([...next]));
    setSolved(next);
  }, [status, puzzles.key, solved]);

  const entries = puzzles.list?.puzzles ?? [];
  const entry = entries.find((p) => p.key === puzzles.key) ?? null;

  let content;
  if (puzzles.error) {
    content = (
      <main className="play-setup puzzle-list">
        <p role="alert">The puzzle stopped: {puzzles.error}</p>
        <button type="button" onClick={puzzles.leave}>
          Back to the puzzles
        </button>
      </main>
    );
  } else if (!entry) {
    content = <PuzzleList puzzles={puzzles} solved={solved} />;
  } else if (!puzzles.snapshot) {
    content = (
      <main className="play-setup">
        <p className="muted">Setting up the board…</p>
      </main>
    );
  } else {
    const next = entries[entries.indexOf(entry) + 1] ?? null;
    content = (
      <PuzzleBoard
        puzzles={puzzles}
        entry={entry}
        next={next}
        onNext={() => next && puzzles.start(next.key)}
      />
    );
  }
  return <div className="play">{content}</div>;
}

function PuzzleList({ puzzles, solved }: { puzzles: PuzzlesHandle; solved: Set<string> }) {
  if (!puzzles.list) {
    return (
      <main className="play-setup puzzle-list">
        <h1>Lethal puzzles</h1>
        <p className="muted">Loading the mods…</p>
      </main>
    );
  }
  const { puzzles: entries, problems } = puzzles.list;
  return (
    <main className="play-setup puzzle-list">
      <h1>Lethal puzzles</h1>
      <p className="muted">
        Win this turn. The opponent answers every attack as well as it can. {solved.size} of {entries.length} solved.
      </p>
      <ol className="puzzles" aria-label="Puzzles">
        {entries.map((p) => (
          <li key={p.key} className="puzzle-item">
            <div className="puzzle-text">
              <h2>
                {p.title}
                {solved.has(p.key) && (
                  <span className="solved-mark" data-testid="solved-mark">
                    Solved
                  </span>
                )}
              </h2>
              <p>{p.summary}</p>
              <p className="muted puzzle-meta">
                Difficulty {p.difficulty} of 5 · {p.modName}
                {p.showOpponentHand ? ' · Opponent’s hand shown' : ''}
              </p>
            </div>
            <button type="button" className="primary" onClick={() => puzzles.start(p.key)}>
              Play
            </button>
          </li>
        ))}
      </ol>
      {problems.length > 0 && (
        <section className="mod-problems" aria-label="Mod problems">
          <h2>Mod problems</h2>
          <p className="muted">These files were left out until they are fixed.</p>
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

interface PuzzleBoardProps {
  puzzles: PuzzlesHandle;
  entry: PuzzleEntry;
  next: PuzzleEntry | null;
  onNext: () => void;
}

function PuzzleBoard({ puzzles, entry, next, onNext }: PuzzleBoardProps) {
  const [open, setOpen] = useState<'hint' | 'answer' | null>(null);
  const snapshot = puzzles.snapshot!;
  const restart = () => {
    setOpen(null);
    puzzles.start(entry.key);
  };
  const showAnswer = () => {
    setOpen('answer');
    puzzles.askAnswer();
  };

  const controls = (
    <>
      <p className="puzzle-name" data-testid="puzzle-title">
        {entry.title}
      </p>
      <button type="button" aria-pressed={open === 'hint'} onClick={() => setOpen(open === 'hint' ? null : 'hint')}>
        Hint
      </button>
      <button type="button" aria-pressed={open === 'answer'} onClick={() => (open === 'answer' ? setOpen(null) : showAnswer())}>
        Answer
      </button>
      <button type="button" onClick={restart}>
        Restart
      </button>
      <button type="button" onClick={puzzles.leave}>
        Puzzles
      </button>
    </>
  );

  let dialog: BoardChrome['dialog'] = null;
  if (open === 'answer') {
    dialog = {
      label: 'Answer',
      content: (
        <>
          <h2>Answer</h2>
          <AnswerLine answer={puzzles.answer} />
          <div className="prompt-options">
            <button type="button" className="primary" onClick={restart}>
              Try it
            </button>
            <button type="button" onClick={() => setOpen(null)}>
              Close
            </button>
          </div>
        </>
      ),
    };
  } else if (snapshot.status === 'solved') {
    dialog = {
      label: 'Puzzle solved',
      content: (
        <>
          <h2>Solved</h2>
          <p data-testid="puzzle-result">You won this turn.</p>
          <div className="prompt-options">
            {next && (
              <button type="button" className="primary" onClick={onNext}>
                Next puzzle
              </button>
            )}
            <button type="button" onClick={puzzles.leave}>
              Puzzles
            </button>
          </div>
        </>
      ),
    };
  } else if (snapshot.status === 'failed') {
    dialog = {
      label: 'Puzzle failed',
      content: (
        <>
          <h2>Not this time</h2>
          <p data-testid="puzzle-result">The turn ended without a win.</p>
          <div className="prompt-options">
            <button type="button" className="primary" onClick={restart}>
              Try again
            </button>
            <button type="button" onClick={showAnswer}>
              Show the answer
            </button>
          </div>
        </>
      ),
    };
  } else if (open === 'hint') {
    dialog = {
      label: 'Hint',
      content: (
        <>
          <h2>Hint</h2>
          <p data-testid="puzzle-hint">{entry.hint}</p>
          <div className="prompt-options">
            <button type="button" onClick={() => setOpen(null)}>
              Close
            </button>
          </div>
        </>
      ),
    };
  }

  return (
    <Board
      snapshot={snapshot}
      received={puzzles.received}
      onPlay={puzzles.play}
      chrome={{ opponent: 'The opponent', controls, dialog }}
    />
  );
}

function AnswerLine({ answer }: { answer: DescribedStep[] | 'working' | null }) {
  if (answer === null || answer === 'working') return <p className="muted">Working out a winning line…</p>;
  if (answer.length === 0) return <p>The solver found no winning line.</p>;
  return (
    <ol className="answer-line" data-testid="answer-line">
      {answer.map((step, i) => (
        <li key={i} className={step.yours ? 'yours' : 'theirs'}>
          {step.yours ? step.text : <span className="muted">{step.text}</span>}
        </li>
      ))}
    </ol>
  );
}
