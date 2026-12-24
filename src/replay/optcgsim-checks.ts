// Rule checks on a game read from an OPTCGSim log, for player 1 ([You]).
// A log lists card moves, not the engine's moves, so no search can weigh
// another play here; these checks read only what the log wrote: its attack,
// block, counter and battle lines, the zones optcgsim.ts rebuilt from its
// moves and the catalog's printed costs, types and [Blocker]s.
//
// - attack-into-stronger: your attack's power, your own boosts in the battle
//   included, below the target's before the opponent answered it;
// - counter-on-failing-attack: a counter of yours on an attack that failed
//   without it;
// - block-declined: an attack that hit your Leader while a [Blocker] of yours
//   stood and could have become its target;
// - turn-end-with-play: your turn ended with as many active DON!! as the
//   printed cost of a Character or Stage in your hand.
//
// A check the log cannot settle is skipped, never guessed: a blocked attack
// (the log gives the blocker's power, not the first target's), a counter
// whose amount no line gives, an attack or turn in which a line or the
// attacker's text speaks of [Blocker] or [Unblockable], a hand card the log
// never named, a full Character area or a Stage already out. Events are not
// checked at a turn's end: a [Main] Event's effect may have had nothing to
// take, which the log cannot show.
import type { CatalogCard } from '../catalog/catalog.ts';
import type { SenseRule } from '../bots/sense.ts';
import { type Player, type SimCard, type SimGame, type SimLine, type SimStep } from './optcgsim.ts';

/** The rule checks of a replay review that a log can settle, named as the review names them. */
export type SimRule = Extract<SenseRule, 'attack-into-stronger' | 'counter-on-failing-attack' | 'block-declined' | 'turn-end-with-play'>;

export interface SimFlag {
  /** The step of the game the flag is shown at: the attack, the counter, the hit or the End Turn line. */
  step: number;
  rule: SimRule;
  /** What the log showed, in one or two sentences. */
  text: string;
}

export type CheckLookup = (cardId: string | null) => Pick<CatalogCard, 'name' | 'type' | 'cost' | 'effectText'> | undefined;

const MAX_CHARACTERS = 5;

/** "Rocks Pirates [OP17-056]: Buff Rocks D. Xebec [OP17-039] 2000 for the Combat": who changed whose power, by how much. */
function buffOf(line: SimLine): { source: string | undefined; target: string; amount: number } | null {
  const buff = line.text.match(/: Buff .+ (-?\d+)(?: for the Combat)?$/);
  const target = line.cards[line.cards.length - 1];
  if (!buff || !target || line.cards.length < 2) return null;
  return { source: line.cards[0], target, amount: Number(buff[1]) };
}

const name = (lookup: CheckLookup, id: string | null) => (id && lookup(id)?.name) ?? id ?? 'a card';
const speaksOfBlockers = (text: string) => /Blocker|Unblockable/i.test(text);
const hasBlocker = (text: string | null | undefined) => !!text && /(^|\n)\s*\[Blocker\]/.test(text);

interface Battle {
  /** The steps from the attack line to the result line, both included. */
  from: number;
  to: number;
  attacker: Player;
  attackerId: string;
  /** The first target's card id, and the blocker's when one blocked. */
  targetId: string;
  blocked: boolean;
  powers: { attack: number; defense: number } | null;
  /** The step of the battle line ("A [p] vs B [q]"). */
  versusStep: number | null;
  result: 'fails' | 'hit' | 'destroyed' | null;
  /** The defender's changes to the attacker's and the target's power, from their Buff lines. */
  defenderOnAttacker: number;
  defenderOnTarget: number;
  /** Each counter the defender activated, with its amount when a Buff line gives one. */
  counters: { step: number; id: string; amount: number | null }[];
}

function battles(game: SimGame): Battle[] {
  const found: Battle[] = [];
  let open: Battle | null = null;
  game.steps.forEach((step, i) => {
    const { line } = step;
    const text = line.text;
    if (/ attacking /.test(text) && line.actor && step.battle?.step === 'declare') {
      open = {
        from: i,
        to: i,
        attacker: line.actor,
        attackerId: line.cards[0]!,
        targetId: line.cards[line.cards.length - 1]!,
        blocked: false,
        powers: null,
        versusStep: null,
        result: null,
        defenderOnAttacker: 0,
        defenderOnTarget: 0,
        counters: [],
      };
      found.push(open);
      return;
    }
    const b = open as Battle | null;
    if (!b) return;
    b.to = i;
    const defender = b.attacker === 1 ? 2 : 1;
    if (/ Blocks$/.test(text) && line.actor === defender && line.cards[0]) {
      b.blocked = true;
      b.targetId = line.cards[0];
    } else if (/: Activate Counter$/.test(text) && line.actor === defender && line.cards[0]) {
      b.counters.push({ step: i, id: line.cards[0], amount: null });
    } else if (step.battle?.powers && !b.powers && /\]\[-?\d+\] vs .+\]\[-?\d+\]$/.test(text)) {
      b.powers = { ...step.battle.powers };
      b.versusStep = i;
    } else if (step.result) {
      b.result = text === 'Attack Fails' ? 'fails' : / hit for \d+ damage$/.test(text) ? 'hit' : 'destroyed';
      open = null;
    } else if (line.actor === defender) {
      const buff = buffOf(line);
      if (!buff) return;
      // A defender raises its own card and lowers the attacker; a counter's Buff line follows its Activate Counter line.
      const counter = b.counters[b.counters.length - 1];
      if (buff.amount > 0 && buff.target === b.targetId) {
        b.defenderOnTarget += buff.amount;
        if (counter && counter.amount === null && counter.id === buff.source && counter.step === i - 1) counter.amount = buff.amount;
      } else if (buff.amount < 0 && buff.target === b.attackerId) {
        b.defenderOnAttacker += buff.amount;
      }
    }
  });
  return found;
}

/** The lines of the turn a step is in, as text. */
function turnText(game: SimGame, at: number): string[] {
  const turn = game.steps[at]!.turn;
  return game.steps.filter((s) => s.turn === turn).map((s) => s.line.text);
}

function attackIntoStronger(b: Battle, me: Player, lookup: CheckLookup): SimFlag | null {
  if (b.attacker !== me || b.blocked || !b.powers || b.result === null) return null;
  const attack = b.powers.attack - b.defenderOnAttacker;
  const defense = b.powers.defense - b.defenderOnTarget;
  if (attack >= defense) return null;
  const answered = b.defenderOnTarget || b.defenderOnAttacker ? ' before the opponent answered' : '';
  return {
    step: b.from,
    rule: 'attack-into-stronger',
    text: `${name(lookup, b.attackerId)} had ${attack} power against ${name(lookup, b.targetId)}'s ${defense}${answered}; the log's battle line reads ${b.powers.attack} vs ${b.powers.defense}.`,
  };
}

function counterOnFailing(b: Battle, me: Player, lookup: CheckLookup): SimFlag | null {
  if (b.attacker === me || !b.powers || b.result !== 'fails' || b.counters.length === 0) return null;
  if (b.counters.some((c) => c.amount === null)) return null;
  const amounts = b.counters.map((c) => c.amount!);
  const all = amounts.reduce((n, a) => n + a, 0);
  const { attack, defense } = b.powers;
  if (attack >= defense - Math.min(...amounts)) return null;
  const none = attack < defense - all;
  // Shown at the first counter that was not needed: every one when none was, else the last.
  const shown = none ? b.counters[0]! : b.counters[b.counters.length - 1]!;
  const counters = b.counters.map((c) => `${name(lookup, c.id)} +${c.amount}`).join(', ');
  return {
    step: shown.step,
    rule: 'counter-on-failing-attack',
    text: none
      ? `Without your counters (${counters}) it was ${attack} against ${defense - all}; the log's battle line reads ${attack} vs ${defense}.`
      : `Without ${name(lookup, shown.id)} +${shown.amount} it was still ${attack} against ${defense - shown.amount!}; the log's battle line reads ${attack} vs ${defense}.`,
  };
}

function blockDeclined(game: SimGame, b: Battle, me: Player, lookup: CheckLookup): SimFlag | null {
  if (b.attacker === me || b.blocked || b.result !== 'hit' || b.versusStep === null) return null;
  const sides = game.steps[b.versusStep]!.sides[me];
  if (sides.leader?.id !== b.targetId) return null;
  if (speaksOfBlockers(lookup(b.attackerId)?.effectText ?? '') || turnText(game, b.from).some(speaksOfBlockers)) return null;
  const standing = sides.characters.filter((c) => !c.rested && hasBlocker(lookup(c.id)?.effectText));
  if (standing.length === 0) return null;
  const blockers = standing.map((c) => name(lookup, c.id)).join(' and ');
  const hit = game.steps[b.to]!.line.text.match(/ hit for (\d+) damage$/)?.[1] ?? '1';
  return {
    step: b.to,
    rule: 'block-declined',
    text: `${name(lookup, b.attackerId)} hit your Leader for ${hit} damage while your [Blocker] ${blockers} stood and did not block.`,
  };
}

function turnEndWithPlay(game: SimGame, at: number, me: Player, lookup: CheckLookup): SimFlag | null {
  const step: SimStep = game.steps[at]!;
  if (step.line.actor !== me || step.line.text !== 'End Turn' || step.active !== me) return null;
  const side = step.sides[me];
  const active = side.donArea.filter((rested) => !rested).length;
  const playable = (c: SimCard) => {
    const card = lookup(c.id);
    if (!card || card.cost === null || card.cost > active) return false;
    if (card.type === 'character') return side.characters.length < MAX_CHARACTERS;
    return card.type === 'stage' && !side.stage;
  };
  const cards = side.hand.filter(playable);
  if (cards.length === 0) return null;
  const listed = [...new Set(cards.map((c) => `${name(lookup, c.id)} (cost ${lookup(c.id)!.cost})`))].join(', ');
  return {
    step: at,
    rule: 'turn-end-with-play',
    text: `You ended turn ${step.turn} with ${active} active DON!! and ${listed} in hand.`,
  };
}

/** Every flag of a player's choices in a game, in the game's order; the page checks player 1, the log's [You]. */
export function checkSimGame(game: SimGame, lookup: CheckLookup, me: Player = 1): SimFlag[] {
  const flags: SimFlag[] = [];
  for (const b of battles(game)) {
    for (const flag of [attackIntoStronger(b, me, lookup), counterOnFailing(b, me, lookup), blockDeclined(game, b, me, lookup)]) if (flag) flags.push(flag);
  }
  game.steps.forEach((_, i) => {
    const flag = turnEndWithPlay(game, i, me, lookup);
    if (flag) flags.push(flag);
  });
  return flags.sort((a, b) => a.step - b.step);
}
