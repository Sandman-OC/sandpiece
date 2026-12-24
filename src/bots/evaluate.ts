// A searching bot's end-of-turn score: how good a position is for a seat once
// its turn has passed. Points are in the engine's power units, roughly what a
// 1000-power swing is worth.
//
// The score's weights are a parameter. Easy, Medium, Hard and pro-sampling
// read HARD_WEIGHTS, which never change, so Hard stays a fixed yardstick;
// Pro reads PRO_WEIGHTS, tuned by self-play (scripts/tune-score.ts).
import { projectStateForSeat, type MatchState } from '@tcg/op-engine';
import { getCardCounter, getKeywords } from '@tcg/op-engine-shared';
import { otherSeat, type Seat } from '../engine/adapter.ts';

export const WIN_SCORE = 1_000_000;

export interface ScoreWeights {
  /**
   * What each Life card adds, the first card (the one between a player and
   * losing) first, then the second and so on; Life past the list adds
   * extraLife each.
   */
  lifeSteps: readonly number[];
  extraLife: number;
  /** A card in hand: a card to play, or counter power to stop a hit. */
  handCard: number;
  /** Each 1000 of counter power on the Characters in hand, on top of handCard. */
  counter: number;
  characterBase: number;
  /** Per point of a Character's cost, every effect counted. */
  characterCost: number;
  /** Per point of a Character's power, every effect counted. */
  characterPower: number;
  /** Taken off a Character left rested at the end of its owner's turn, which can be attacked. */
  rested: number;
  /** An active Character with [Blocker], which can take an attack. */
  blocker: number;
  /** Each active DON!!, which can pay for a Counter Event in the other player's turn. */
  activeDon: number;
  /**
   * How much more the other player's Life weighs than one's own. Above 1,
   * even trades still move the game toward a finish.
   */
  pressure: number;
}

/** The score as it stood before Pro's was tuned; every level but Pro reads it. */
export const HARD_WEIGHTS: ScoreWeights = {
  lifeSteps: [5000, 4000, 3000, 2500, 2000, 1500],
  extraLife: 1200,
  handCard: 900,
  counter: 0,
  characterBase: 1200,
  characterCost: 350,
  characterPower: 0.25,
  rested: 400,
  blocker: 0,
  activeDon: 0,
  pressure: 1.1,
};

/**
 * Pro's score, fitted to the results of 998 Medium self-play games by
 * `npm run tune:score -- --games 1000` (scripts/tune-score.ts). On the
 * positions of the held-out fifth of those games its log loss is 0.516,
 * against 0.610 for HARD_WEIGHTS. The fit gives [Blocker]s no worth.
 */
export const PRO_WEIGHTS: ScoreWeights = {
  lifeSteps: [5038, 4426, 3350, 2571, 2002, 1505],
  extraLife: 1200,
  handCard: 616,
  counter: 472,
  characterBase: 1033,
  characterCost: 344,
  characterPower: 0.219,
  rested: 492,
  blocker: 0,
  activeDon: 466,
  pressure: 1.046,
};

/** What the score reads of one seat's side of the board. */
export interface SideFeatures {
  life: number;
  hand: number;
  /** Counter power on the Characters in hand, in thousands. */
  handCounter: number;
  characters: number;
  /** Characters' cost and power summed, every effect counted. */
  cost: number;
  power: number;
  rested: number;
  /** Active Characters with [Blocker]. */
  blockers: number;
  activeDon: number;
}

/**
 * Both seats' features, the seat's own first. Counters and [Blocker]s are
 * read only when `full`, as a score whose weights for them are zero skips
 * them. The state is a guess filled in from the seat's view (sample.ts), so
 * the other player's hand here is the guess's, never their real one.
 */
export function features(state: MatchState, seat: Seat, full = true): [SideFeatures, SideFeatures] {
  // The judge's projection gives each Character's power and cost with every
  // effect counted, as the board shows it.
  const view = projectStateForSeat(state, 'judge');
  const side = (s: Seat): SideFeatures => {
    const player = view.players[s];
    const f: SideFeatures = { life: player.lifeCount, hand: player.handCount, handCounter: 0, characters: 0, cost: 0, power: 0, rested: 0, blockers: 0, activeDon: player.activeDon };
    for (const character of player.characters) {
      if (!character) continue;
      f.characters++;
      f.cost += character.cost ?? 0;
      f.power += character.power ?? 0;
      if (character.rested) f.rested++;
      else if (full && character.instanceId && getKeywords(state, character.instanceId).has('blocker')) f.blockers++;
    }
    if (full) for (const id of state.players[s].hand) f.handCounter += getCardCounter(state, id) / 1000;
    return f;
  };
  return [side(seat), side(otherSeat(seat))];
}

function lifeWorth(life: number, w: ScoreWeights): number {
  let worth = 0;
  for (let i = 0; i < life; i++) worth += w.lifeSteps[i] ?? w.extraLife;
  return worth;
}

/** The score of an unfinished position from its features. */
export function scoreFeatures([me, them]: readonly [SideFeatures, SideFeatures], w: ScoreWeights): number {
  const hand = (f: SideFeatures) => f.hand * w.handCard + f.handCounter * w.counter;
  const board = (f: SideFeatures) =>
    f.characters * w.characterBase + f.cost * w.characterCost + f.power * w.characterPower - f.rested * w.rested + f.blockers * w.blocker;
  // The terms add up in the order the score had before its weights were a
  // parameter, so HARD_WEIGHTS gives Hard the very same numbers: the other
  // player's Life times pressure is not a whole number, and adding it in
  // another order moves the last digits and can break a tie another way.
  return (
    lifeWorth(me.life, w) -
    lifeWorth(them.life, w) * w.pressure +
    hand(me) -
    hand(them) +
    board(me) -
    board(them) +
    me.activeDon * w.activeDon -
    them.activeDon * w.activeDon
  );
}

export function evaluate(state: MatchState, seat: Seat, w: ScoreWeights = HARD_WEIGHTS): number {
  if (state.status === 'finished') {
    if (state.winner === seat) return WIN_SCORE;
    return state.winner === null ? 0 : -WIN_SCORE;
  }
  return scoreFeatures(features(state, seat, w.counter !== 0 || w.blocker !== 0), w);
}
