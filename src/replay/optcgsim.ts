// Reads a combat log that OPTCGSim saves (CombatLogs\AutoSaved\*.log) into
// games to step through, in the browser; the file is sent nowhere. Written
// against OPTCGSim 1.42c, whose logs use zone set 2.
//
// A log is plain text. Readable lines say what happened ("[You] Deploy
// Stussy [OP17-054]"), wrapped in TextMeshPro markup around each card id.
// Under them, OPTCGSim's replay stream writes one RZ1 line for every card
// that moves:
//
//   RZ1|seq|owner|card id|from zone|from slot|to zone|to slot|seen by 1|seen by 2|rested|n|n
//
// followed by a count line, RZ1|CHK|seq|owner and the owner's ten zone
// counts, which this reader checks every move against. Turn-end snapshot
// lines ("[] Hand: [...]", Board, Trash, Life) list both players, the turn
// player first; they are checked too, and reported, but do not stop a game.

/** OPTCGSim's zones in zone set 2, by their numbers in a move line. */
export const ZONE = {
  deck: 0,
  hand: 1,
  characters: 2,
  life: 3,
  donDeck: 4,
  donArea: 5,
  trash: 6,
  stage: 7,
  leader: 8,
  donGiven: 9,
} as const;

const ZONE_NAMES = ['deck', 'hand', 'Characters', 'Life', 'DON!! deck', 'DON!! area', 'trash', 'Stage', 'Leader', 'DON!! given'];

/** A given DON!!'s slot on the Leader; a Character's is its slot times 100 plus n. */
const LEADER_DON_SLOT = 99;

export type Player = 1 | 2;
const other = (p: Player): Player => (p === 1 ? 2 : 1);

export interface SimCard {
  /** Unique in its game, so the board can tell two copies apart. */
  uid: number;
  /** The card id; null for a card the log has not named yet. */
  id: string | null;
  rested: boolean;
  /** DON!! given to this card. */
  don: number;
  /** Whether player 1 (you) could see it, from its last move. */
  seenByYou: boolean;
}

export interface SimSide {
  leader: SimCard | null;
  stage: SimCard | null;
  /** In the row's order; OPTCGSim closes a gap with no move written. */
  characters: SimCard[];
  hand: SimCard[];
  life: SimCard[];
  trash: SimCard[];
  deck: number;
  donDeck: number;
  /** One entry per DON!! in the area: true when rested. */
  donArea: boolean[];
}

export interface SimBattle {
  attacker: { player: Player; uid: number };
  target: { player: Player; uid: number };
  step: 'declare' | 'block' | 'counter' | 'damage';
  /** Both powers once the log compares them ("A [p] vs B [q]"). */
  powers: { attack: number; defense: number } | null;
}

export interface SimLine {
  /** Who the line names in brackets, or null for a line with none ("[]" or a battle line). */
  actor: Player | null;
  /** The line as text, markup removed, card ids kept in brackets. */
  text: string;
  /** Card ids the line links, in order. */
  cards: string[];
}

export interface SimStep {
  /** The readable line this step is; its card moves are applied in it. */
  line: SimLine;
  /** 0 during setup, then the game's turns counted over both players. */
  turn: number;
  /** The player whose turn it is; player 1 during setup. */
  active: Player;
  /** How many turns each player has begun. */
  turnsStarted: Record<Player, number>;
  sides: Record<Player, SimSide>;
  battle: SimBattle | null;
  /** True on a line that gives a battle's result. */
  result: boolean;
  /** Set on the last step when the game's end is known. */
  winner: Player | null;
}

export interface SimEnding {
  /** Null when no player won: the file ends before the game does. */
  winner: Player | null;
  /** How it ended, as the list says it. */
  text: string;
}

export interface SimGame {
  /** 1-based, in the file's order. */
  number: number;
  /** OPTCGSim's version, from the game's Version is line. */
  version: string;
  leaders: Record<Player, string | null>;
  steps: SimStep[];
  turns: number;
  ending: SimEnding;
  /** Why the game stops before the file's last line for it, or null. */
  stopped: string | null;
  /** Count lines compared, after the first of each player's, which sets the start. */
  countsChecked: number;
  /** Turn-end snapshot blocks, one per player each time, compared with the rebuilt zones. */
  snapshots: { checked: number; matched: number; firstMismatch: string | null };
}

export interface SimLog {
  games: SimGame[];
}

const NOT_A_LOG = 'This file is not an OPTCGSim combat log.';

/** Removes OPTCGSim's markup from a readable line, keeping the card ids it links in brackets. */
export function readLine(raw: string): SimLine {
  const cards: string[] = [];
  let text = raw.replace(/<link="([^"]*)">/g, (_whole, id: string) => {
    cards.push(id);
    return '';
  });
  text = text.replace(/<[^>]*>/g, '').trim();
  const actor = text.match(/^\[(You|Opponent)\]\s*/);
  if (actor) text = text.slice(actor[0].length);
  else text = text.replace(/^\[\]\s*/, '');
  return { actor: actor ? (actor[1] === 'You' ? 1 : 2) : null, text, cards };
}

/** The line without its card ids: "Shiki [OP17-048][9000] vs Stussy [OP17-054][5000]" reads "Shiki 9000 vs Stussy 5000". */
export function plainText(line: SimLine): string {
  let text = line.text;
  for (const id of new Set(line.cards)) {
    const at = escapeRegExp(id);
    text = text.replace(new RegExp(`\\s*\\[${at}\\]\\[(-?\\d+)\\]`, 'g'), ' $1').replace(new RegExp(`\\s*\\[${at}\\]`, 'g'), '');
  }
  return text;
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

type Event =
  | { kind: 'line'; line: SimLine }
  | { kind: 'move'; seq: number; owner: Player; id: string; from: number; fromSlot: number; to: number; toSlot: number; seenByYou: boolean; rested: boolean }
  | { kind: 'check'; seq: number; owner: Player; counts: number[] }
  | { kind: 'snapshot'; field: string; ids: string[] | number }
  | { kind: 'player'; player: Player; leader: string };

const SNAPSHOT = /^\[\] (Hand|Board|Trash|Life): (.*)$/;

function parseEvents(lines: string[]): Event[] {
  const events: Event[] = [];
  for (const raw of lines) {
    if (!raw.trim()) continue;
    if (raw.startsWith('RZ1|')) {
      const f = raw.split('|');
      if (f[1] === 'CHK') {
        const counts = f.slice(4, 14).map(Number);
        if (counts.length === 10 && counts.every(Number.isInteger)) events.push({ kind: 'check', seq: Number(f[2]), owner: f[3] === '2' ? 2 : 1, counts });
      } else if (f[1] === 'PLY') {
        events.push({ kind: 'player', player: f[2] === '2' ? 2 : 1, leader: f[4] ?? '' });
      } else if (/^\d+$/.test(f[1] ?? '') && f.length >= 11) {
        events.push({
          kind: 'move',
          seq: Number(f[1]),
          owner: f[2] === '2' ? 2 : 1,
          id: f[3]!,
          from: Number(f[4]),
          fromSlot: Number(f[5]),
          to: Number(f[6]),
          toSlot: Number(f[7]),
          seenByYou: f[8] === '1',
          rested: f[10] === '1',
        });
      }
      continue;
    }
    const snapshot = raw.match(SNAPSHOT);
    if (snapshot) {
      const value = snapshot[2]!.trim();
      const ids = snapshot[1] === 'Life' ? Number(value) : value.replace(/^\[|\]$/g, '').split(',').filter(Boolean);
      events.push({ kind: 'snapshot', field: snapshot[1]!, ids });
      continue;
    }
    events.push({ kind: 'line', line: readLine(raw) });
  }
  return events;
}

/**
 * Card moves sit between readable lines, some written after the line they
 * belong to (a Character played, a card drawn) and some before (DON!! added,
 * rested to pay, or returned at a turn's start; a card trashed to pay for
 * the effect the next line names). A block of moves between two lines splits
 * where the first move that belongs to the next line starts.
 */
function leadsNextLine(move: Extract<Event, { kind: 'move' }>, before: SimLine | null, next: SimLine | null): boolean {
  if (move.id === 'Don') {
    return (
      (move.from === ZONE.donDeck && move.to === ZONE.donArea) ||
      (move.from === ZONE.donArea && move.to === ZONE.donArea) ||
      (move.from === ZONE.donGiven && move.to === ZONE.donArea)
    );
  }
  return !!next?.cards.includes(move.id) && !before?.cards.includes(move.id);
}

const SETUP_LINE = /^(Leader is |Mulligan|Hand after Mulligan|Keep)/;

class Game {
  sides: Record<Player, SimSide> = { 1: emptySide(), 2: emptySide() };
  private uid = 0;
  started: Record<Player, boolean> = { 1: false, 2: false };

  card(id: string | null, seenByYou: boolean): SimCard {
    return { uid: ++this.uid, id, rested: false, don: 0, seenByYou };
  }

  /** Applies one move; returns why it cannot, or null. */
  move(m: Extract<Event, { kind: 'move' }>): string | null {
    if (m.from === m.to && m.from !== ZONE.donArea) return null;
    const side = this.sides[m.owner];
    let card: SimCard | null = null;
    switch (m.from) {
      case ZONE.deck:
        side.deck--;
        break;
      case ZONE.donDeck:
        side.donDeck--;
        break;
      case ZONE.donArea:
        if (m.to === ZONE.donArea) {
          if (m.fromSlot >= 0 && m.fromSlot < side.donArea.length) side.donArea[m.fromSlot] = m.rested;
          return null;
        }
        side.donArea.splice(Math.min(Math.max(m.fromSlot, 0), side.donArea.length - 1), 1);
        break;
      case ZONE.donGiven: {
        const holder = this.donHolder(side, m.fromSlot);
        if (holder && holder.don > 0) holder.don--;
        else return `a DON!! is taken from slot ${m.fromSlot}, where none is given`;
        break;
      }
      case ZONE.leader:
        card = side.leader;
        side.leader = null;
        break;
      case ZONE.stage:
        card = side.stage;
        side.stage = null;
        break;
      default: {
        const row = this.row(side, m.from);
        if (!row) return `a card moves from zone ${m.from}, which zone set 2 does not have`;
        card = takeFrom(row, m.fromSlot, m.id);
      }
    }
    if (card) {
      card.id = m.id === 'Don' ? card.id : m.id;
      card.seenByYou = m.seenByYou;
    }
    switch (m.to) {
      case ZONE.deck:
        side.deck++;
        return null;
      case ZONE.donDeck:
        side.donDeck++;
        return null;
      case ZONE.donArea:
        side.donArea.splice(Math.min(Math.max(m.toSlot, 0), side.donArea.length), 0, m.rested);
        return null;
      case ZONE.donGiven: {
        const holder = this.donHolder(side, m.toSlot);
        if (!holder) return `a DON!! is given to slot ${m.toSlot}, where no card is`;
        holder.don++;
        return null;
      }
    }
    const placed = card ?? this.card(m.id, m.seenByYou);
    placed.rested = m.rested;
    if (m.to === ZONE.leader) side.leader = placed;
    else if (m.to === ZONE.stage) side.stage = placed;
    else {
      const row = this.row(side, m.to);
      if (!row) return `a card moves to zone ${m.to}, which zone set 2 does not have`;
      // A card leaving the field loses its given DON!! (their own moves return them) and stands.
      if (m.to !== ZONE.characters) placed.don = 0;
      row.splice(Math.min(Math.max(m.toSlot, 0), row.length), 0, placed);
    }
    return null;
  }

  private row(side: SimSide, zone: number): SimCard[] | null {
    if (zone === ZONE.hand) return side.hand;
    if (zone === ZONE.characters) return side.characters;
    if (zone === ZONE.life) return side.life;
    if (zone === ZONE.trash) return side.trash;
    return null;
  }

  private donHolder(side: SimSide, slot: number): SimCard | null {
    const at = Math.floor(slot / 100);
    return at === LEADER_DON_SLOT ? side.leader : (side.characters[at] ?? null);
  }
}

function emptySide(): SimSide {
  return { leader: null, stage: null, characters: [], hand: [], life: [], trash: [], deck: 0, donDeck: 0, donArea: [] };
}

/** The card at a slot of a row, or the first with the moved card's id when the slot holds another. */
function takeFrom(row: SimCard[], slot: number, id: string): SimCard | null {
  if (row.length === 0) return null;
  let at = slot >= 0 && slot < row.length ? slot : row.length - 1;
  if (row[at]!.id !== null && row[at]!.id !== id) {
    const same = row.findIndex((c) => c.id === id);
    const unknown = row.findIndex((c) => c.id === null);
    at = same >= 0 ? same : unknown >= 0 ? unknown : at;
  }
  return row.splice(at, 1)[0]!;
}

function counts(side: SimSide): number[] {
  const given = (side.leader?.don ?? 0) + side.characters.reduce((n, c) => n + c.don, 0);
  return [
    side.deck,
    side.hand.length,
    side.characters.length,
    side.life.length,
    side.donDeck,
    side.donArea.length,
    side.trash.length,
    side.stage ? 1 : 0,
    side.leader ? 1 : 0,
    given,
  ];
}

/**
 * The first count line of a player sets where that player starts: OPTCGSim
 * can fail to write a game's first move. Piles counted only by number take
 * the count; a row of cards is made up to it with cards not named yet.
 */
function adoptCounts(game: Game, owner: Player, wanted: number[]) {
  const side = game.sides[owner];
  side.deck = wanted[ZONE.deck]!;
  side.donDeck = wanted[ZONE.donDeck]!;
  const fit = (row: SimCard[], n: number) => {
    while (row.length < n) row.push(game.card(null, false));
    row.length = n;
  };
  fit(side.hand, wanted[ZONE.hand]!);
  fit(side.characters, wanted[ZONE.characters]!);
  fit(side.life, wanted[ZONE.life]!);
  fit(side.trash, wanted[ZONE.trash]!);
  while (side.donArea.length < wanted[ZONE.donArea]!) side.donArea.push(false);
  side.donArea.length = wanted[ZONE.donArea]!;
  if (wanted[ZONE.stage] === 0) side.stage = null;
  if (wanted[ZONE.leader] === 1 && !side.leader) side.leader = game.card(null, true);
}

function clone(sides: Record<Player, SimSide>): Record<Player, SimSide> {
  const side = (s: SimSide): SimSide => ({
    leader: s.leader && { ...s.leader },
    stage: s.stage && { ...s.stage },
    characters: s.characters.map((c) => ({ ...c })),
    hand: s.hand.map((c) => ({ ...c })),
    life: s.life.map((c) => ({ ...c })),
    trash: s.trash.map((c) => ({ ...c })),
    deck: s.deck,
    donDeck: s.donDeck,
    donArea: [...s.donArea],
  });
  return { 1: side(sides[1]), 2: side(sides[2]) };
}

const sameCards = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

function readGame(number: number, lines: string[]): SimGame {
  const events = parseEvents(lines);
  const version = lines[0]!.replace(/^Version is\s*/, '').trim();
  const game = new Game();
  const leaders: Record<Player, string | null> = { 1: null, 2: null };
  const steps: SimStep[] = [];
  let turn = 0;
  let active: Player = 1;
  const turnsStarted: Record<Player, number> = { 1: 0, 2: 0 };
  let turnOver = false;
  let battle: SimBattle | null = null;
  let stopped: string | null = null;
  let countsChecked = 0;
  const snapshots = { checked: 0, matched: 0, firstMismatch: null as string | null };
  let pendingSnapshot: Record<string, string[] | number> = {};
  let snapshotBlock = 0;
  let ended: { winner: Player | null; text: string } | null = null;

  // Where each block of moves splits between the line before it and the next.
  const lineAt = events.map((e, i) => (e.kind === 'line' ? i : -1)).filter((i) => i >= 0);
  const leads = new Set<number>();
  for (let k = 0; k <= lineAt.length; k++) {
    const from = k === 0 ? 0 : lineAt[k - 1]! + 1;
    const to = k === lineAt.length ? events.length : lineAt[k]!;
    const before = k === 0 ? null : (events[lineAt[k - 1]!] as { line: SimLine }).line;
    const next = k === lineAt.length ? null : (events[to] as { line: SimLine }).line;
    let split = -1;
    for (let i = from; i < to; i++) {
      const e = events[i]!;
      if (e.kind === 'move' && leadsNextLine(e, before, next)) {
        split = i;
        break;
      }
    }
    if (split >= 0) for (let i = split; i < to; i++) leads.add(i);
  }

  let current: SimLine | null = null;
  let currentResult = false;
  const record = () => {
    if (!current) return;
    steps.push({
      line: current,
      turn,
      active,
      turnsStarted: { ...turnsStarted },
      sides: clone(game.sides),
      battle: battle && { ...battle, attacker: { ...battle.attacker }, target: { ...battle.target }, powers: battle.powers && { ...battle.powers } },
      result: currentResult,
      winner: null,
    });
    current = null;
    if (currentResult) battle = null;
    currentResult = false;
  };

  const checkSnapshot = (block: Record<string, string[] | number>, player: Player) => {
    const side = game.sides[player];
    const ids = (cards: SimCard[]) => cards.map((c) => c.id ?? '?');
    const problems: string[] = [];
    if (!sameCards(ids(side.hand), block.Hand as string[])) problems.push('hand');
    if (!sameCards(ids(side.characters), block.Board as string[])) problems.push('Characters');
    if (!sameCards(ids(side.trash), block.Trash as string[])) problems.push('trash');
    if (side.life.length !== block.Life) problems.push('Life');
    snapshots.checked++;
    if (problems.length === 0) snapshots.matched++;
    else snapshots.firstMismatch ??= `turn ${turn}, ${player === 1 ? 'your' : "the opponent's"} ${problems.join(', ')}`;
  };

  for (const [i, e] of events.entries()) {
    if (stopped) break;
    if (e.kind === 'player') {
      if (e.leader) leaders[e.player] = e.leader;
      continue;
    }
    if (e.kind === 'move') {
      if (leads.has(i)) record();
      const problem = game.move(e);
      if (problem) {
        stopped = `The log's move ${e.seq} cannot be followed: ${problem}.`;
        break;
      }
      continue;
    }
    if (e.kind === 'check') {
      if (!game.started[e.owner]) {
        game.started[e.owner] = true;
        adoptCounts(game, e.owner, e.counts);
        continue;
      }
      countsChecked++;
      const have = counts(game.sides[e.owner]);
      const zone = have.findIndex((n, z) => n !== e.counts[z]);
      if (zone >= 0) {
        const whose = e.owner === 1 ? 'your' : "the opponent's";
        stopped = `The log's count line after move ${e.seq} says ${whose} ${ZONE_NAMES[zone]} holds ${e.counts[zone]}, but its moves give ${have[zone]}, so the replay stops before that move.`;
        current = null;
        break;
      }
      continue;
    }
    if (e.kind === 'snapshot') {
      pendingSnapshot[e.field] = e.ids;
      if (Object.keys(pendingSnapshot).length === 4) {
        // The turn player's block comes first; after an End Turn, the next turn player's.
        const first = turnOver ? other(active) : active;
        checkSnapshot(pendingSnapshot, snapshotBlock === 0 ? first : other(first));
        pendingSnapshot = {};
        snapshotBlock = (snapshotBlock + 1) % 2;
      }
      continue;
    }

    // A readable line: the step before it is complete.
    record();
    const { line } = e;
    const text = line.text;
    if (text.startsWith('Version is')) {
      current = line;
      continue;
    }
    const leaderIs = text.match(/^Leader is /);
    if (leaderIs && line.actor && line.cards[0]) {
      leaders[line.actor] = line.cards[0];
      const side = game.sides[line.actor];
      side.leader ??= game.card(line.cards[0], true);
      side.leader.id = line.cards[0];
    }
    // The first line of a turn: the line after an End Turn, or the first
    // line that is not part of setup.
    const startsTurn = turnOver || (turn === 0 && line.actor !== null && !SETUP_LINE.test(text));
    if (startsTurn) {
      active = turn === 0 ? line.actor! : other(active);
      turn++;
      turnsStarted[active]++;
      turnOver = false;
      battle = null;
      const side = game.sides[active];
      for (const card of [side.leader, side.stage, ...side.characters]) if (card) card.rested = false;
      side.donArea = side.donArea.map(() => false);
    }
    snapshotBlock = 0;
    pendingSnapshot = {};
    current = line;
    currentResult = false;

    if (text === 'End Turn') {
      turnOver = true;
      battle = null;
      continue;
    }
    const ending = text.match(/^(Wins|Concedes|Quits)!$/);
    if (ending && line.actor) {
      const who = line.actor;
      const winner = ending[1] === 'Wins' ? who : other(who);
      const name = who === 1 ? 'You' : 'The opponent';
      ended = {
        winner,
        text: ending[1] === 'Wins' ? (who === 1 ? 'You won' : 'The opponent won') : `${name} ${ending[1] === 'Quits' ? 'quit' : 'conceded'} in turn ${Math.max(turn, 1)}`,
      };
      continue;
    }

    const attack = text.match(/^.+ attacking .+$/);
    if (attack && line.actor && line.cards.length >= 2) {
      const attacker = findCard(game.sides[line.actor], line.cards[0]!, true);
      const defender = other(line.actor);
      const target = findCard(game.sides[defender], line.cards[line.cards.length - 1]!, false);
      if (attacker && target) {
        attacker.rested = true;
        battle = { attacker: { player: line.actor, uid: attacker.uid }, target: { player: defender, uid: target.uid }, step: 'declare', powers: null };
      }
      continue;
    }
    if (!battle) continue;
    if (/ Blocks$/.test(text) && line.actor && line.cards[0]) {
      const blocker = findCard(game.sides[line.actor], line.cards[0], true);
      if (blocker) {
        blocker.rested = true;
        battle.target = { player: line.actor, uid: blocker.uid };
        battle.step = 'block';
      }
      continue;
    }
    if (/: Activate Counter$/.test(text)) {
      battle.step = 'counter';
      continue;
    }
    const versus = text.match(/\]\[(-?\d+)\] vs .+\]\[(-?\d+)\]$/);
    if (versus) {
      battle.step = 'damage';
      battle.powers = { attack: Number(versus[1]), defense: Number(versus[2]) };
      continue;
    }
    if (battle.powers && (text === 'Attack Fails' || / hit for \d+ damage$/.test(text) || / Destroyed$/.test(text))) {
      currentResult = true;
      // A hit on a Leader with no Life left wins the game, though OPTCGSim writes no line for it.
      const hit = text.match(/ hit for \d+ damage$/);
      const defender = battle.target.player;
      if (hit && game.sides[defender].life.length === 0 && game.sides[defender].leader?.uid === battle.target.uid) {
        const winner = other(defender);
        ended = {
          winner,
          text: `${winner === 1 ? 'You won' : 'The opponent won'}: a hit with no Life left (worked out from Life)`,
        };
      }
    }
  }
  if (!stopped) record();
  if (ended && steps.length > 0 && !stopped) steps[steps.length - 1]!.winner = ended.winner;

  const turns = steps.reduce((n, s) => Math.max(n, s.turn), 0);
  const ending: SimEnding = stopped
    ? { winner: null, text: `Stops in turn ${Math.max(turn, 1)}: the log's counts disagree` }
    : (ended ?? { winner: null, text: `Unfinished: the file ends in turn ${Math.max(turns, 1)}` });
  return { number, version, leaders, steps, turns, ending, stopped, countsChecked, snapshots };
}

/** The attacker or target a line names: the Leader when the id is the Leader's, else a Character, a standing one first. */
function findCard(side: SimSide, id: string, standing: boolean): SimCard | null {
  if (side.leader?.id === id) return side.leader;
  const same = side.characters.filter((c) => c.id === id);
  return (standing ? same.find((c) => !c.rested) : undefined) ?? same[0] ?? null;
}

/** Reads a combat log's text into its games; throws with a sentence for the page when it is not one. */
export function readOptcgsimLog(text: string): SimLog {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/);
  const starts = lines.flatMap((l, i) => (l.startsWith('Version is') ? [i] : []));
  if (starts.length === 0 || !lines.some((l) => l.startsWith('RZ1|HDR|'))) throw new Error(NOT_A_LOG);
  for (const header of lines.filter((l) => l.startsWith('RZ1|HDR|'))) {
    const zoneSet = header.split('|')[3];
    if (zoneSet !== '2') {
      throw new Error(`This OPTCGSim log uses zone set ${zoneSet ?? 'unknown'}, which Sandpiece cannot read yet; it reads zone set 2, from OPTCGSim 1.42c.`);
    }
  }
  const games = starts.map((start, k) => readGame(k + 1, lines.slice(start, starts[k + 1] ?? lines.length)));
  return { games };
}
