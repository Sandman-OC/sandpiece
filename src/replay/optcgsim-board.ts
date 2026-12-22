// Draws a game read from an OPTCGSim log on Sandpiece's own board: each step's
// zones in the board's snapshot shape, and the log's readable lines as the
// game log. Cards are Sandpiece's, found in its catalog by id; OPTCGSim's
// pictures are never used.
import type { CardZone, PlayerView, ProjectedCard, ProjectedPlayerState } from '@tcg/op-engine';
import type { CatalogCard } from '../catalog/catalog.ts';
import { turnHeading, type LogLine } from '../board/logWords.ts';
import type { Seat } from '../engine/adapter.ts';
import type { BoardSnapshot } from '../game/protocol.ts';
import { plainText, type Player, type SimCard, type SimGame, type SimSide, type SimStep } from './optcgsim.ts';
import type { ReplayStep } from './rebuild.ts';

/** Player 1 is the one the log calls [You], drawn at the bottom as in a game against the computer. */
const SEAT: Record<Player, Seat> = { 1: 'south', 2: 'north' };
const NAME: Record<Player, string> = { 1: 'You', 2: 'Opponent' };
export const OPPONENT = 'The opponent';

export interface SimReplay {
  steps: ReplayStep[];
  /** Every step's game log line, in order: the log at step i is the first i + 1. */
  lines: LogLine[];
}

type Battle = NonNullable<PlayerView['battle']>;

/** Sandpiece's card for an id, from its catalog; the page passes the board's lookup. */
export type CardLookup = (cardId: string | null) => Pick<CatalogCard, 'name' | 'power' | 'cost' | 'life'> | undefined;

function projected(c: SimCard, player: Player, zone: CardZone, step: SimStep, shown: boolean, catalogCard: CardLookup): ProjectedCard {
  const known = shown && c.id !== null;
  const printed = known ? catalogCard(c.id) : undefined;
  // Each DON!! given adds 1000 power during its owner's turn.
  let power = printed?.power != null ? printed.power + (step.active === player ? c.don * 1000 : 0) : null;
  const battle = step.battle;
  if (battle?.powers) {
    if (battle.attacker.player === player && battle.attacker.uid === c.uid) power = battle.powers.attack;
    if (battle.target.player === player && battle.target.uid === c.uid) power = battle.powers.defense;
  }
  return {
    instanceId: `sim-${c.uid}`,
    cardId: known ? c.id : null,
    name: known ? (printed?.name ?? c.id) : null,
    owner: SEAT[player],
    zone,
    rested: c.rested,
    attachedDon: c.don,
    lifeValue: printed?.life ?? null,
    power,
    cost: printed?.cost ?? null,
    attribute: null,
    hidden: !known,
  };
}

/**
 * One player's side. Player 1's hand is face up; the opponent's shows the
 * cards the log says player 1 could see, or all of them for Show all cards,
 * which also opens the opponent's Life.
 */
function side(step: SimStep, player: Player, showAll: boolean, lookup: CardLookup): ProjectedPlayerState {
  const s: SimSide = step.sides[player];
  const mine = player === 1;
  const card = (c: SimCard, zone: CardZone, shown: boolean) => projected(c, player, zone, step, shown, lookup);
  const leader = s.leader
    ? card(s.leader, 'leader', true)
    : card({ uid: 0, id: null, rested: false, don: 0, seenByYou: false }, 'leader', false);
  return {
    seat: SEAT[player],
    playerName: NAME[player],
    leader,
    handCount: s.hand.length,
    deckCount: s.deck,
    lifeCount: s.life.length,
    trash: s.trash.map((c) => card(c, 'trash', true)),
    stage: s.stage && card(s.stage, 'stage', true),
    characters: s.characters.map((c) => card(c, 'character', true)),
    hand: s.hand.map((c) => card(c, 'hand', mine || showAll || c.seenByYou)),
    life: s.life.map((c) => card(c, 'life', !mine && showAll)),
    deckTop: null,
    activeDon: s.donArea.filter((rested) => !rested).length,
    restedDon: s.donArea.filter((rested) => rested).length,
    donDeckCount: s.donDeck,
  };
}

function battleOf(step: SimStep): Battle | null {
  const b = step.battle;
  if (!b) return null;
  const attackerId = `sim-${b.attacker.uid}`;
  const targetId = `sim-${b.target.uid}`;
  return {
    id: `sim-battle-${b.attacker.uid}`,
    attackerId,
    originalTargetId: targetId,
    targetId,
    defendingSeat: SEAT[b.target.player],
    step: b.step,
    blockerId: b.step === 'block' ? targetId : null,
    counterCardIds: [],
    counterTotal: 0,
    attackPower: b.powers?.attack ?? 0,
    defensePower: b.powers?.defense ?? 0,
    damageRemaining: null,
    result: 'pending',
  };
}

function snapshot(step: SimStep, showAll: boolean, lookup: CardLookup): BoardSnapshot {
  const status = step.winner !== null ? 'finished' : step.turn === 0 ? 'setup' : 'active';
  const battle = step.result ? null : battleOf(step);
  const view: PlayerView = {
    viewer: SEAT[1],
    status,
    activeSeat: SEAT[step.active],
    turnNumber: Math.max(step.turn, 1),
    phase: status === 'finished' ? 'finished' : status === 'setup' ? 'setup' : battle ? 'battle' : 'main',
    winner: step.winner === null ? null : SEAT[step.winner],
    finishReason: null,
    players: { [SEAT[1]]: side(step, 1, false, lookup), [SEAT[2]]: side(step, 2, showAll, lookup) } as Record<Seat, ProjectedPlayerState>,
    prompts: [],
    decisions: [],
    battle,
    logs: [],
  };
  return {
    seat: SEAT[1],
    view,
    moves: [],
    computerToMove: false,
    turnsStarted: { [SEAT[1]]: step.turnsStarted[1], [SEAT[2]]: step.turnsStarted[2] } as Record<Seat, number>,
    refusal: null,
    battles: {},
  };
}

function logLine(step: SimStep, i: number, before: SimStep | undefined, catalogCard: CardLookup): LogLine {
  const { line } = step;
  let text = plainText(line);
  if (i === 0 && text.startsWith('Version is')) text = `Read from OPTCGSim ${text.replace(/^Version is\s*/, '')}.`;
  else if (line.actor) text = `${NAME[line.actor]}: ${text}`;
  let heading: string | null = null;
  if (i === 0) heading = 'Setup';
  else if (step.turn !== before?.turn) heading = turnHeading(step.turn, step.active === 1, step.turnsStarted[step.active], OPPONENT);
  const shown = line.cards.find((id) => catalogCard(id));
  // A line ending in ":result" is drawn as a battle's result, as the board's own are.
  return { id: `sim-${i}${step.result ? ':result' : ''}`, text, sourceCardId: shown ?? null, heading };
}

/** The game's steps on the board, with the opponent's side as the log let you see it and with every card shown. */
export function simReplay(game: SimGame, lookup: CardLookup): SimReplay {
  return {
    steps: game.steps.map((step) => ({
      snapshot: snapshot(step, false, lookup),
      computerSide: snapshot(step, true, lookup).view.players[SEAT[2]],
    })),
    lines: game.steps.map((step, i) => logLine(step, i, game.steps[i - 1], lookup)),
  };
}
