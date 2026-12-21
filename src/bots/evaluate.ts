// The hard bot's end-of-turn score: how good a position is for a seat once
// its turn has passed. Points are in the engine's power units, roughly what a
// 1000-power swing is worth.
import { projectStateForSeat, type MatchState } from '@tcg/op-engine';
import { otherSeat, type Seat } from '../engine/adapter.ts';

export const WIN_SCORE = 1_000_000;

// Life is worth more the less of it is left: the last points are the ones
// between a player and losing.
const LIFE_WORTH = [0, 5000, 9000, 12000, 14500, 16500, 18000];
const EXTRA_LIFE_WORTH = 1200;
// A card in hand is a card to play or about 1000 counter power to stop a hit.
const HAND_CARD = 900;
const CHARACTER_BASE = 1200;
const CHARACTER_COST = 350;
const CHARACTER_POWER = 0.25;
// A Character left rested at the end of its owner's turn can be attacked.
const RESTED_CHARACTER = 400;
// Pressing the other player's Life is weighed a little above guarding one's
// own, so even trades still move the game toward a finish.
const PRESSURE = 1.1;

function lifeWorth(life: number): number {
  const last = LIFE_WORTH.length - 1;
  return life <= last ? LIFE_WORTH[life]! : LIFE_WORTH[last]! + (life - last) * EXTRA_LIFE_WORTH;
}

export function evaluate(state: MatchState, seat: Seat): number {
  if (state.status === 'finished') {
    if (state.winner === seat) return WIN_SCORE;
    return state.winner === null ? 0 : -WIN_SCORE;
  }
  // The judge's projection gives each Character's power and cost with every
  // effect counted, as the board shows it.
  const view = projectStateForSeat(state, 'judge');
  const side = (s: Seat) => {
    const player = view.players[s];
    let board = 0;
    for (const character of player.characters) {
      if (!character) continue;
      board += CHARACTER_BASE + (character.cost ?? 0) * CHARACTER_COST + (character.power ?? 0) * CHARACTER_POWER;
      if (character.rested) board -= RESTED_CHARACTER;
    }
    return { life: lifeWorth(player.lifeCount), hand: player.handCount * HAND_CARD, board };
  };
  const me = side(seat);
  const them = side(otherSeat(seat));
  return me.life - them.life * PRESSURE + me.hand - them.hand + me.board - them.board;
}
