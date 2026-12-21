// What a computer opponent is given about a match: the engine's state with
// everything its seat could not see taken out.
//
// The engine's own player view (adapter.playerView) is made for drawing the
// board and leaves out the bookkeeping a bot needs to play lines forward:
// effect durations, once-per-turn flags, pending effects and the battle in
// progress. So a bot gets the state itself, masked:
//
// - every card the seat cannot see keeps its place and instance id but its
//   card id becomes HIDDEN_CARD: the other hand, both decks, face-down Life;
// - the other player's deck list and the match seed are removed, since the
//   seed decides every future shuffle and draw;
// - histories that name hidden cards (logs, commands, most events) are cut to
//   what the rules read and anyone at the table saw, and the engine's
//   continuous-cost cache loses its key and its hidden cards' values;
// - the other player's pending prompts keep their shape but lose their words
//   and any option naming a hidden card; their finished prompts go.
//
// Instance ids give nothing away: the engine numbers them in shuffled deck
// order, and the shuffle does not depend on which cards are in the deck.
// test/bots.test.ts checks that two matches differing only in the other
// player's hidden cards give identical seat views.
import type { CardInstance, MatchState, PromptState } from '@tcg/op-engine';
import { otherSeat, type Match, type Seat } from './adapter.ts';

export const HIDDEN_CARD = 'hidden';
/** Stands in for the removed seed; a bot sets its own before simulating. */
export const HIDDEN_SEED = 'hidden';

export interface SeatView {
  seat: Seat;
  /** The engine state with every card the seat cannot see masked. */
  state: MatchState;
}

/** The engine's own visibility rule (projection.ts canSeeCard) for one seat. */
export function canSee(seat: Seat, instance: CardInstance): boolean {
  if (instance.publicKnowledge || instance.zone === 'leader' || instance.zone === 'character') return true;
  return instance.zone === 'hand' && instance.controller === seat;
}

export function seatView(match: Match, seat: Seat): SeatView {
  // structuredClone also drops the engine's frozen flags, so a bot can edit
  // its copy when it fills in the hidden cards.
  const state = structuredClone(match.state) as MatchState;
  const other = otherSeat(seat);
  const hidden = new Set<string>();
  for (const [id, instance] of Object.entries(state.cards)) {
    if (canSee(seat, instance)) continue;
    hidden.add(id);
    instance.cardId = HIDDEN_CARD;
    instance.usedEffectKeys = [];
  }

  state.config.seed = HIDDEN_SEED;
  state.config.players[other] = { ...state.config.players[other], mainDeck: [] };
  delete state.setup.joKenPo.hiddenChoices[other];

  const hiddenSource = (id: string | null) => id !== null && hidden.has(id);
  // Rules read "a Character was K.O.'d" (this turn, or for continuous costs,
  // ever); a K.O. happens on the board, in front of both players.
  state.eventHistory = state.eventHistory
    .filter((event) => event.type === 'characterKod' && event.visibility === 'public')
    .map((event) => (hiddenSource(event.sourceInstanceId) ? { ...event, sourceCardId: null } : event));
  // The engine's continuous-cost cache is keyed by a copy of every card,
  // hidden ones included, and holds the cost and power of hand cards. Its
  // key is cleared, which only makes a simulation work the values out again,
  // and hidden cards' entries go.
  if (state.continuousCosts) {
    state.continuousCosts = { ...withoutKeys(state.continuousCosts, hidden), fingerprint: '' };
  }
  state.logHistory = [];
  state.commandHistory = [];
  state.capabilityHistory = state.capabilityHistory.map((issue) =>
    hiddenSource(issue.sourceInstanceId) ? { ...issue, sourceCardId: null } : issue,
  );
  // The other player's finished prompts go: which of their hand cards a
  // counter or cost prompt listed would say what those cards are.
  state.promptQueue = state.promptQueue
    .filter((prompt) => prompt.seat === seat || prompt.status === 'pending')
    .map((prompt) => (prompt.seat === seat ? prompt : maskPrompt(prompt, hidden)));
  return { seat, state };
}

function maskPrompt(prompt: PromptState, hidden: ReadonlySet<string>): PromptState {
  return {
    ...prompt,
    label: '',
    details: '',
    sourceCardId: prompt.sourceInstanceId && hidden.has(prompt.sourceInstanceId) ? null : prompt.sourceCardId,
    // An option naming a hidden card says the card fits the prompt, so it
    // goes; the rest keep the value the engine resolves them by.
    options: prompt.options
      .filter((option) => !hidden.has(option.id) && !(option.targetId !== undefined && hidden.has(option.targetId)))
      .map((option) => ({ ...option, label: '' })),
    context: {},
  };
}

/** A copy without any object entry keyed by one of the given ids, at any depth. */
function withoutKeys<T>(value: T, ids: ReadonlySet<string>): T {
  if (Array.isArray(value)) return value.map((item) => withoutKeys(item, ids)) as T;
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !ids.has(key))
      .map(([key, item]) => [key, withoutKeys(item, ids)]),
  ) as T;
}
