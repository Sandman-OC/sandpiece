// Words for a solver line's moves: a pick of cards names the cards picked,
// and the opponent's seat is called the opponent.
import type { Move } from '../engine/adapter.ts';
import type { LineStep } from './solver.ts';
import { PLAYER } from './position.ts';

export function describeMove(move: Move): string {
  const c = move.command;
  let text = move.label;
  if (c.type === 'resolvePrompt' && move.choice && Array.isArray(c.selectedIds)) {
    const ids = c.selectedIds as string[];
    const names = ids.map((id) => move.choice!.options.find((o) => o.id === id)?.label ?? 'a card');
    const counter = text.match(/: \+\d+ to .+$/)?.[0] ?? '';
    text = `${move.choice.label.replace(/[.:]\s*$/, '')}: ${names.length === 0 ? 'none' : names.join(', ')}${counter.replace(/^:/, ',')}`;
  }
  return text.replace(/\bNorth\b/g, 'The opponent').replace(/\bSouth\b/g, 'You');
}

export interface DescribedStep {
  yours: boolean;
  text: string;
}

export function describeLine(line: LineStep[]): DescribedStep[] {
  return line.map((step) => ({ yours: step.seat === PLAYER, text: describeMove(step.move) }));
}
