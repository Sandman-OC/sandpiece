// A searching bot's plan for the rest of its turn. Searching costs the engine
// about 25 milliseconds a simulated command, so hard and pro search once and
// then play the best line's next moves, for as long as the game goes as the
// line foresaw. Each planned move carries a fingerprint of what the seat
// could see when the line reached it; when the real game shows anything else
// (a counter the line did not expect, a card drawn that the guess dealt
// differently), the bot searches again.
import type { EngineCommand, MatchState } from '@tcg/op-engine';
import type { Seat } from '../engine/adapter.ts';
import { canSee } from '../engine/seat-view.ts';

export interface PlanStep {
  /** publicSignature of the position the command is played in. */
  signature: string;
  command: EngineCommand;
}

/**
 * What a seat can see of a position, as a short hash. It reads a filled-in
 * guess and the seat's own masked view alike, because cards the seat cannot
 * see count only by where they are.
 */
export function publicSignature(state: MatchState, seat: Seat): string {
  const cards = Object.values(state.cards)
    .sort((a, b) => (a.instanceId < b.instanceId ? -1 : 1))
    .map((c) =>
      canSee(seat, c)
        ? [c.instanceId, c.cardId, c.zone, c.zoneIndex, c.rested, c.attachedDon, c.faceUp, c.usedEffectKeys]
        : [c.instanceId, c.zone],
    );
  const players = (['south', 'north'] as const).map((s) => {
    const p = state.players[s];
    return [p.activeDon, p.restedDon, p.donDeckCount, p.deck.length, p.hand.length, p.life.length, p.trash.length];
  });
  const prompts = state.promptQueue
    .filter((p) => p.status === 'pending' && p.seat === seat)
    .map((p) => [p.id, p.choiceKind ?? '', (p.options ?? []).map((o) => o.id)]);
  // Modifiers (power and cost changes until end of turn and the like) are
  // public, as the seat view leaves them. They count by what they do, not by
  // id: a second copy of a flag does nothing more, and the engine adds one
  // each time some effects are activated again (EB04-016).
  const modifiers = [
    ...new Set(
      Object.values(state.modifiers).map((m, i) => {
        const { id: _id, ...rest } = m;
        return JSON.stringify(m.type === 'flag' ? rest : [i, rest]);
      }),
    ),
  ].sort();
  const text = JSON.stringify([state.turnNumber, state.phase, state.activeSeat, state.battle ?? null, cards, players, prompts, modifiers]);
  // FNV-1a, twice with different seeds, to keep collisions out of reach.
  let a = 0x811c9dc5;
  let b = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    a = Math.imul(a ^ ch, 0x01000193);
    b = Math.imul(b ^ ch, 0x01000193) ^ (b >>> 13);
  }
  return `${(a >>> 0).toString(16)}${(b >>> 0).toString(16)}`;
}
