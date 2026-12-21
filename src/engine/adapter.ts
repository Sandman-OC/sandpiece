// Sandpiece's one door into TCG Engines' One Piece engine. The board, the
// computer opponents and the practice modes talk to this module only, so a
// new engine pin changes one file.
//
// Every match is seeded: the engine draws all of its randomness (deck
// shuffles, Jo-Ken-Po timeouts, effect shuffles) from config.seed, so the
// same seed and the same moves replay the same game.
import {
  applyCommand,
  createMatch as engineCreateMatch,
  getLegalCommands,
  projectStateForSeat,
  type EngineCommand,
  type LegalCommandDescriptor,
  type MatchConfig,
  type MatchSeat,
  type MatchState,
  type PlayerView,
  type PromptState,
} from '@tcg/op-engine';
import { cardName, emitLog, getCardCounter, getCardForInstance } from '@tcg/op-engine-shared';
import { addModifier } from '@tcg/op-engine-state';
import { produce } from 'immer';
// Registers the cards newer than the engine pin before any match looks one up.
import '../sets/index.ts';

export type Seat = MatchSeat;
export const SEATS: readonly Seat[] = ['south', 'north'];
export const otherSeat = (seat: Seat): Seat => (seat === 'south' ? 'north' : 'south');

export interface DeckList {
  leader: string;
  /** Main deck card ids, one entry per copy. */
  main: string[];
  name?: string;
}

export interface MatchSetup {
  seed: string | number;
  players: Record<Seat, DeckList>;
  /**
   * Who goes first. Left out, the players settle it in setup with Jo-Ken-Po
   * (rock-paper-scissors), as the rules have it.
   */
  firstPlayer?: Seat;
}

export interface Match {
  readonly state: MatchState;
}

/** How a prompt asks for its answer when it is a pick of cards. */
export interface ChoiceSpec {
  promptId: string;
  kind: 'selectTargets' | 'selectCards' | 'orderCards' | 'costPayment';
  label: string;
  options: { id: string; label: string }[];
  min: number;
  max: number;
}

/**
 * An engine command, or a counter given to a card other than the one
 * attacked. Rule 7-1-3-1-1 lets a Character counter boost the defender's
 * Leader or any 1 of their Characters; the pinned engine always gives it to
 * the attacked card, so applyMove completes the rule itself.
 */
export type GameCommand = EngineCommand & { counterTargetId?: string };

export interface Move {
  /** Stable within one position; built from the command. */
  id: string;
  seat: Seat;
  label: string;
  command: GameCommand;
  /** Set on moves answering a pick-of-cards prompt; see chooseMove. */
  choice?: ChoiceSpec;
  /** A pick listed without asking the engine whether it accepts it; see LegalMoveOptions. */
  unchecked?: boolean;
}

export interface MoveResult {
  match: Match;
  accepted: boolean;
  reason: string | null;
}

// A selection prompt can allow thousands of subsets (several cards from a
// full trash, say), and some prompts add rules beyond their size such as a
// total-cost limit, which only the engine checks. legalMoves offers every
// accepted single pick (blockers, counter cards), but at most this many
// accepted selections of several cards; chooseMove takes any other.
export const MAX_SELECTION_MOVES = 8;
// How many candidate subsets to try while looking for those accepted ones.
// Each try is a full engine apply, which costs tens of milliseconds on a
// busy board, so this stays small.
const MAX_SELECTION_TRIES = 24;

export function createMatch(setup: MatchSetup): Match {
  const config: MatchConfig = {
    seed: setup.seed,
    firstPlayer: setup.firstPlayer ?? 'south',
    shuffleDecks: true,
    players: {
      south: playerConfig(setup.players.south, 'South'),
      north: playerConfig(setup.players.north, 'North'),
    },
  };
  let state = engineCreateMatch(config);
  if (setup.firstPlayer) state = settleFirstPlayer(state, setup.firstPlayer);
  return { state };
}

function playerConfig(deck: DeckList, fallbackName: string) {
  return { leaderCardId: deck.leader, mainDeck: [...deck.main], playerName: deck.name ?? fallbackName };
}

// With a chosen first player, play out Jo-Ken-Po so that seat wins the first
// round and takes the first turn: the engine has no other way into a match
// whose first player is already known.
function settleFirstPlayer(state: MatchState, first: Seat): MatchState {
  const second = otherSeat(first);
  const steps: EngineCommand[] = [
    { type: 'chooseJoKenPo', seat: first, choice: 'rock' },
    { type: 'chooseJoKenPo', seat: second, choice: 'scissors' },
    { type: 'chooseFirstPlayer', seat: first, firstPlayer: first },
  ];
  for (const command of steps) {
    const result = applyCommand(state, command);
    if (!result.accepted) throw new Error(`Could not settle the first player: ${result.reason}`);
    state = result.state;
  }
  return state;
}

export function isFinished(match: Match): boolean {
  return match.state.status === 'finished';
}

/** The seats that have a move to make now: one in play, both during setup. */
export function seatsToMove(match: Match): Seat[] {
  if (isFinished(match)) return [];
  const pending = match.state.promptQueue.find((p) => p.status === 'pending');
  if (pending) return pending.seat === 'judge' ? [] : [pending.seat];
  if (match.state.status === 'setup') return SEATS.filter((seat) => legalMoves(match, seat).length > 0);
  return [match.state.activeSeat];
}

/**
 * Every move the seat may make now, as engine commands. Conceding is left
 * out; it is always allowed and offered by the board on its own.
 */
export function legalMoves(match: Match, seat: Seat, options: LegalMoveOptions = {}): Move[] {
  const { state } = match;
  if (isFinished(match)) return [];
  if (waitsForFirstRedraw(state, seat)) return [];
  const descriptors = getLegalCommands(state, seat).filter(
    (d) => d.seat === seat && d.type !== 'concede',
  );
  const moves: Move[] = [];
  for (const d of descriptors) moves.push(...movesFor(state, seat, d, options));
  return moves;
}

export interface LegalMoveOptions {
  /**
   * Lists a pick-of-cards prompt's candidate picks without asking the engine
   * which it accepts, each marked unchecked. A caller that applies moves
   * anyway (the puzzle solver) learns that from applyMove at no extra cost,
   * and takes at most MAX_SELECTION_MOVES accepted picks of several cards
   * per prompt, in this order, to weigh the same moves the board offers.
   */
  uncheckedPicks?: boolean;
}

// Rule 5-2-1-6: the players decide on a redraw "beginning with the player
// going first". The engine takes the two decisions in any order, so the
// second player is held back here until the first has decided.
function waitsForFirstRedraw(state: MatchState, seat: Seat): boolean {
  const { setup } = state;
  const first = state.config.firstPlayer;
  return (
    state.status === 'setup' &&
    !setup.started &&
    setup.joKenPo.firstPlayerDecided &&
    seat !== first &&
    !setup.mulliganDecided[first]
  );
}

function move(seat: Seat, label: string, command: GameCommand, choice?: ChoiceSpec, unchecked?: boolean): Move {
  return { id: moveId(command), seat, label, command, ...(choice ? { choice } : {}), ...(unchecked ? { unchecked } : {}) };
}

export function moveId(command: GameCommand): string {
  return JSON.stringify(command, Object.keys(command).sort());
}

function movesFor(state: MatchState, seat: Seat, d: LegalCommandDescriptor, options: LegalMoveOptions): Move[] {
  switch (d.type) {
    case 'chooseJoKenPo': {
      const choice = d.options?.[0]?.value as 'rock' | 'paper' | 'scissors';
      return [move(seat, d.label, { type: 'chooseJoKenPo', seat, choice })];
    }
    case 'chooseFirstPlayer': {
      const firstPlayer = d.targetIds?.[0] as Seat;
      return [move(seat, d.label, { type: 'chooseFirstPlayer', seat, firstPlayer })];
    }
    case 'mulligan':
    case 'keepHand':
    case 'startGame':
    case 'endTurn':
      return [move(seat, d.label, { type: d.type, seat })];
    case 'playCard': {
      const instanceId = d.sourceId!;
      if (d.slotChoices === undefined) return [move(seat, d.label, { type: 'playCard', seat, instanceId })];
      // Rule 3-7-6-1: with no open slot the engine lists the play with no
      // slot, takes it, and then asks which Character to trash.
      if (d.slotChoices.length === 0) {
        return [move(seat, `${d.label}, trashing a Character`, { type: 'playCard', seat, instanceId })];
      }
      return d.slotChoices.map((slotIndex) =>
        move(seat, d.slotChoices!.length > 1 ? `${d.label} in slot ${slotIndex + 1}` : d.label, {
          type: 'playCard',
          seat,
          instanceId,
          slotIndex,
        }),
      );
    }
    case 'attachDon':
      return [move(seat, d.label, { type: 'attachDon', seat, targetId: d.sourceId!, amount: 1 })];
    case 'declareAttack':
      return (d.targetIds ?? []).map((targetId) =>
        move(seat, `${d.label} at ${targetLabel(state, targetId)}`, {
          type: 'declareAttack',
          seat,
          attackerId: d.sourceId!,
          targetId,
        }),
      );
    case 'activateEffect':
      return [
        move(seat, d.label, { type: 'activateEffect', seat, sourceInstanceId: d.sourceId!, trigger: 'activateMain' }),
      ];
    case 'resolvePrompt': {
      const prompt = state.promptQueue.find((p) => p.id === d.promptId && p.status === 'pending');
      return prompt ? promptMoves(state, seat, prompt, options) : [];
    }
    default:
      return [];
  }
}

function targetLabel(state: MatchState, instanceId: string): string {
  const instance = state.cards[instanceId];
  if (!instance) return instanceId;
  return instance.zone === 'leader' ? 'the Leader' : instance.cardId;
}

function promptMoves(state: MatchState, seat: Seat, prompt: PromptState, options: LegalMoveOptions): Move[] {
  const base = { type: 'resolvePrompt' as const, seat, promptId: prompt.id };
  const intent = prompt.resolutionContext?.intent;
  // The block prompt's No block option declines just as choosing no blocker
  // does; offering both would list one decision twice.
  const enabled = prompt.options.filter((o) => o.enabled !== false && !(intent === 'battleBlocker' && o.id === 'skip'));
  if (prompt.resolutionContext?.intent === 'loopIterations' || prompt.choiceKind === 'chooseNumber') {
    // A loop the rules let a player repeat: offer stopping now or once more.
    return [0, 1].map((iterations) => move(seat, `${prompt.label}: ${iterations}`, { ...base, iterations }));
  }
  switch (prompt.choiceKind) {
    case 'selectTargets':
    case 'selectCards':
    case 'costPayment':
    case 'orderCards': {
      const spec: ChoiceSpec = {
        promptId: prompt.id,
        kind: prompt.choiceKind,
        label: prompt.label,
        options: enabled.map((o) => ({ id: o.id, label: o.label })),
        min: prompt.minSelections,
        max: prompt.maxSelections,
      };
      const moves = selectionMoves(state, seat, prompt, spec, options.uncheckedPicks ?? false);
      return intent === 'battleCounter' ? [...moves, ...counterTargetMoves(state, seat, moves)] : moves;
    }
    default:
      // confirm, chooseOption and prompts with no choice kind: one move per option.
      return enabled.map((o) => move(seat, `${prompt.label}: ${o.label}`, { ...base, optionId: o.id }));
  }
}

function selectionMoves(state: MatchState, seat: Seat, prompt: PromptState, spec: ChoiceSpec, unchecked: boolean): Move[] {
  const ids = spec.options.map((o) => o.id);
  const single = spec.max <= 1;
  const candidates: string[][] =
    spec.kind === 'orderCards'
      ? [ids, [...ids].reverse()]
      : [...subsets(ids, spec.min, Math.min(spec.max, ids.length), single ? ids.length + 1 : MAX_SELECTION_TRIES)];
  const moves: Move[] = [];
  const seen = new Set<string>();
  for (const selectedIds of candidates) {
    if (!single && !unchecked && moves.length >= MAX_SELECTION_MOVES) break;
    const command: EngineCommand = { type: 'resolvePrompt', seat, promptId: prompt.id, selectedIds };
    const id = moveId(command);
    if (seen.has(id)) continue;
    seen.add(id);
    const label = selectedIds.length === 0 ? `${spec.label}: none` : `${spec.label}: ${selectedIds.length} chosen`;
    if (unchecked) {
      moves.push(move(seat, label, command, spec, true));
      continue;
    }
    const result = applyCommand(state, command);
    if (!result.accepted) continue;
    rememberApplied(state, id, result.state);
    moves.push(move(seat, label, command, spec));
  }
  return moves;
}

/** The Character counters in moves, each given instead to a card of the defender's that is not attacked. */
function counterTargetMoves(state: MatchState, seat: Seat, moves: Move[]): Move[] {
  const battle = state.battle;
  if (!battle) return [];
  const extra: Move[] = [];
  for (const m of moves) {
    const counterId = m.command.type === 'resolvePrompt' ? m.command.selectedIds?.[0] : undefined;
    if (!counterId || !isCharacterCounter(state, counterId)) continue;
    for (const targetId of counterTargets(state, seat)) {
      if (targetId === battle.targetId) continue;
      const counter = getCardCounter(state, counterId);
      const label = `${m.label}: +${counter} to ${targetLabel(state, targetId)}`;
      extra.push(move(seat, label, { ...m.command, counterTargetId: targetId }, m.choice, m.unchecked));
    }
  }
  return extra;
}

function isCharacterCounter(state: MatchState, instanceId: string): boolean {
  const instance = state.cards[instanceId];
  return (
    instance?.zone === 'hand' &&
    getCardForInstance(state, instanceId).cardType === 'character' &&
    getCardCounter(state, instanceId) > 0
  );
}

/** The cards a counter may boost: the seat's Leader and its Characters. */
function counterTargets(state: MatchState, seat: Seat): string[] {
  const player = state.players[seat];
  return [player.leaderInstanceId, ...player.characterArea.filter((id): id is string => Boolean(id))];
}

/**
 * Gives a Character counter's power to counterTargetId for this battle
 * instead of to the attacked card. The engine adds the counter to the
 * battle's total as it takes the counter card, and may finish the battle in
 * the same step, so the total is lowered by that much first and the power
 * goes to the chosen card as a modifier that ends with the battle.
 */
function counterElsewhere(state: MatchState, command: GameCommand): MatchState | string {
  const { counterTargetId, ...plain } = command;
  if (plain.type !== 'resolvePrompt' || !counterTargetId) return 'Not a counter.';
  const battle = state.battle;
  const prompt = state.promptQueue.find((p) => p.id === plain.promptId && p.status === 'pending');
  const counterId = plain.selectedIds?.length === 1 ? plain.selectedIds[0]! : null;
  if (!battle || prompt?.resolutionContext?.intent !== 'battleCounter' || prompt.seat !== plain.seat) {
    return 'A counter can only be given during your Counter step.';
  }
  if (!counterId || !isCharacterCounter(state, counterId)) return 'Only a Character counter can be given to another card.';
  if (!counterTargets(state, plain.seat).includes(counterTargetId)) {
    return 'A counter can only be given to your Leader or one of your Characters.';
  }
  return produce(state, (draft) => {
    const s = draft as MatchState;
    const counter = getCardCounter(s, counterId);
    s.battle!.counterTotal -= counter;
    addModifier(s, counterId, counterTargetId, {
      type: 'power',
      value: counter,
      duration: 'thisBattle',
      expiresAtTurn: null,
      expiresAtBattleId: s.battle!.id,
      expiresOnTurnStartOfSeat: null,
    });
    emitLog(
      s,
      plain.seat,
      `${cardName(getCardForInstance(s, counterId))} gives ${cardName(getCardForInstance(s, counterTargetId))} +${counter} power during this battle.`,
      { sourceInstanceId: counterId, targetIds: [counterTargetId], visibility: 'public' },
    );
  });
}

/** Subsets of ids sized min..max, smallest first, at most limit of them. */
function* subsets(ids: string[], min: number, max: number, limit: number): Generator<string[]> {
  let produced = 0;
  for (let size = Math.max(0, min); size <= max; size++) {
    const pick: number[] = Array.from({ length: size }, (_, i) => i);
    while (true) {
      yield pick.map((i) => ids[i]!);
      if (++produced >= limit) return;
      let i = size - 1;
      while (i >= 0 && pick[i] === ids.length - size + i) i--;
      if (i < 0) break;
      pick[i]!++;
      for (let j = i + 1; j < size; j++) pick[j] = pick[j - 1]! + 1;
    }
  }
}

// The states selectionMoves reached while it checked which picks the engine
// accepts, so applying one of those picks next costs no second engine run.
// The engine is deterministic, so the kept state is the one applyCommand
// would return; a state's entries go when the state itself is let go.
const applied = new WeakMap<MatchState, Map<string, MatchState>>();

function rememberApplied(state: MatchState, id: string, next: MatchState) {
  let byId = applied.get(state);
  if (!byId) applied.set(state, (byId = new Map()));
  byId.set(id, next);
}

/** Answers a pick-of-cards prompt with any selection; the engine judges it. */
export function chooseMove(spec: ChoiceSpec, seat: Seat, selectedIds: string[]): EngineCommand {
  return { type: 'resolvePrompt', seat, promptId: spec.promptId, selectedIds };
}

/** Applies a move or any engine command. A refused one leaves the match as it was. */
export function applyMove(match: Match, moveOrCommand: Move | GameCommand): MoveResult {
  const given = 'command' in moveOrCommand ? moveOrCommand.command : moveOrCommand;
  const { counterTargetId, ...command } = given;
  if ((command.type === 'mulligan' || command.type === 'keepHand') && waitsForFirstRedraw(match.state, command.seat)) {
    return { match, accepted: false, reason: 'The player going first decides on a redraw first.' };
  }
  const known = counterTargetId === undefined ? applied.get(match.state)?.get(moveId(command as GameCommand)) : undefined;
  if (known) return { match: { state: known }, accepted: true, reason: null };
  let state = match.state;
  if (counterTargetId !== undefined && counterTargetId !== state.battle?.targetId) {
    const adjusted = counterElsewhere(state, given);
    if (typeof adjusted === 'string') return { match, accepted: false, reason: adjusted };
    state = adjusted;
  }
  const result = applyCommand(state, command as EngineCommand);
  if (!result.accepted) return { match, accepted: false, reason: result.reason };
  return { match: { state: result.state }, accepted: true, reason: null };
}

/**
 * What one seat may know: its own hand, both boards, trash and counts, never
 * the other hand, either deck's order or face-down Life. Computer opponents
 * get only this.
 */
export function playerView(match: Match, seat: Seat): PlayerView {
  return projectStateForSeat(match.state, seat);
}

/**
 * Everything on the table, hands and Life included, as the engine's judge
 * sees it. Only the replay viewer shows this, when asked to show all cards; a
 * live game's page and its computer opponent never get it.
 */
export function judgeView(match: Match): PlayerView {
  return projectStateForSeat(match.state, 'judge');
}

/** Pending prompts only the engine's judge can settle (effects it cannot run). */
export function judgePrompts(match: Match): PromptState[] {
  return match.state.promptQueue.filter((p) => p.status === 'pending' && p.seat === 'judge');
}

/** Settles judge prompts the engine raised for effects it cannot run, as its own bot harness does. */
export function settleJudgePrompts(match: Match): Match {
  let state = match.state;
  for (const prompt of judgePrompts({ state })) {
    const result = applyCommand(state, {
      type: 'judgeResolvePrompt',
      seat: 'judge',
      promptId: prompt.id,
      note: 'Settled automatically.',
    });
    if (result.accepted) state = result.state;
  }
  return { state };
}
