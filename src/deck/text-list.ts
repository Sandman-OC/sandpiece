// The deck list text most One Piece card game tools share: one card a line,
// its copies, an "x" and its number, as in 4xOP01-016. The Leader is the
// line whose card is a Leader, written 1xOP01-001.
import type { CardIndex } from './card-index.ts';
import { type Deck, type DeckEntry } from './deck.ts';

export interface ImportProblem {
  line: number;
  text: string;
  reason: string;
}

export interface ImportResult {
  leader: string | null;
  main: DeckEntry[];
  problems: ImportProblem[];
}

// "4xOP01-016", "4 x OP01-016", "4 OP01-016" and "OP01-016" (one copy); a
// name or note after the number is ignored, as some tools add the card name.
const LINE = /^(?:(\d+)\s*[xX×]?\s*)?([A-Za-z]+\d*-\d+[A-Za-z0-9_]*)\b/;

export function parseDeckList(text: string, cards: CardIndex): ImportResult {
  const problems: ImportProblem[] = [];
  const counts = new Map<string, number>();
  const leaders: string[] = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) return;
    const match = LINE.exec(line);
    if (!match) {
      problems.push({ line: i + 1, text: line, reason: 'Not a card line; expected a count and a card number, as in 4xOP01-016.' });
      return;
    }
    const count = match[1] === undefined ? 1 : Number(match[1]);
    const card = cards.get(match[2]!);
    if (!card) {
      problems.push({ line: i + 1, text: line, reason: `No card ${match[2]!.toUpperCase()} in the card pool.` });
      return;
    }
    if (count < 1) {
      problems.push({ line: i + 1, text: line, reason: 'The count must be 1 or more.' });
      return;
    }
    if (card.type === 'leader') {
      for (let n = 0; n < count; n++) leaders.push(card.id);
      return;
    }
    counts.set(card.id, (counts.get(card.id) ?? 0) + count);
  });
  // A second Leader stays in the deck as a main-deck entry, where the
  // legality check names it, rather than being dropped without a word.
  const [leader = null, ...extraLeaders] = leaders;
  for (const id of extraLeaders) counts.set(id, (counts.get(id) ?? 0) + 1);
  return { leader, main: [...counts].map(([cardId, count]) => ({ cardId, count })), problems };
}

/** The deck as text: the Leader first, then the main deck by card number. */
export function formatDeckList(deck: Pick<Deck, 'leader' | 'main'>): string {
  const lines: string[] = [];
  if (deck.leader) lines.push(`1x${deck.leader}`);
  const main = [...deck.main].sort((a, b) => a.cardId.localeCompare(b.cardId));
  for (const entry of main) lines.push(`${entry.count}x${entry.cardId}`);
  return lines.join('\n');
}
