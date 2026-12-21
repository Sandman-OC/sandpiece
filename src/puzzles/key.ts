// A position's key for the puzzle solver: two states get the same key when
// the rules treat them alike, so the solver weighs each position once and
// counts two ways to reach it as one line.
//
// What differs between such states and is left out of the key:
// - which copy of a card is which. Two copies of a card in a hand are
//   interchangeable, so playing one or the other reaches the same position;
//   every instance id is replaced by a name built from what the instance is
//   and where it stands, and cards in unordered zones (hand, trash, the
//   Character area) are sorted;
// - the engine's own counters and histories (ids, sequence numbers, logs,
//   commands). Of the event history the rules read only which seat had a
//   Character K.O.'d this turn (effects/conditions.ts characterKodThisTurn,
//   engine/continuous-cost.ts), so only those events stay;
// - DON!! identities and the continuous-cost cache, which the engine works
//   out again from the rest;
// - the match config and setup, which do not change during a turn.
//
// Ids the engine makes with nextIdentifier ("prompt-000012") are renamed in
// the order the key first meets them, so the same position reached by two
// paths with different id counters gets one key.
import type { CardInstance, MatchState } from '@tcg/op-engine';

const DROPPED = new Set([
  'idCounter',
  'eventSequence',
  'logSequence',
  'capabilitySequence',
  'logHistory',
  'commandHistory',
  'capabilityHistory',
  'continuousCosts',
  'donIdentities',
  'config',
  'setup',
  'eventHistory',
]);

const ORDERED_ZONES = new Set(['deck', 'life']);
const GENERATED_ID = /^[a-zA-Z][\w]*-\d{6}$/;

function instanceSignature(instance: CardInstance): string {
  return JSON.stringify([
    instance.cardId,
    instance.owner,
    instance.controller,
    instance.zone,
    ORDERED_ZONES.has(instance.zone) ? instance.zoneIndex : -1,
    instance.rested,
    instance.attachedDon,
    instance.playedOnTurn,
    instance.faceUp,
    instance.publicKnowledge,
    [...instance.usedEffectKeys].sort(),
    instance.battledOpponentCharacterOnTurn,
  ]);
}

function instanceNames(state: MatchState): Map<string, string> {
  const bySignature = new Map<string, string[]>();
  for (const instance of Object.values(state.cards)) {
    const signature = instanceSignature(instance);
    const group = bySignature.get(signature) ?? [];
    group.push(instance.instanceId);
    bySignature.set(signature, group);
  }
  const names = new Map<string, string>();
  [...bySignature.keys()].sort().forEach((signature, i) => {
    bySignature
      .get(signature)!
      .sort()
      .forEach((id, k) => names.set(id, `c${i}.${k}`));
  });
  return names;
}

export function positionKey(state: MatchState): string {
  const names = instanceNames(state);
  const rename = (id: string) => names.get(id) ?? id;
  const generated = new Map<string, string>();

  const walk = (value: unknown, key: string | null): unknown => {
    if (typeof value === 'string') {
      const named = names.get(value);
      if (named) return named;
      if (GENERATED_ID.test(value)) {
        let id = generated.get(value);
        if (!id) generated.set(value, (id = `g${generated.size}`));
        return id;
      }
      return value;
    }
    if (Array.isArray(value)) {
      const items = value.map((item) => walk(item, null));
      // The cards in these zones have no order the rules read.
      if (key === 'hand' || key === 'trash' || key === 'characterArea') {
        return items.map((item) => JSON.stringify(item)).sort();
      }
      return items;
    }
    if (value && typeof value === 'object') {
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(value).sort()) {
        if (DROPPED.has(k)) continue;
        out[rename(k)] = walk((value as Record<string, unknown>)[k], k);
      }
      return out;
    }
    return value;
  };

  const { cards, modifiers, promptQueue, ...rest } = state;
  const renamedCards = Object.fromEntries(
    Object.entries(cards)
      .map(([id, card]) => {
        const { instanceId: _id, zoneIndex, ...kept } = card;
        return [rename(id), ORDERED_ZONES.has(card.zone) ? { ...kept, zoneIndex } : kept] as const;
      })
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );
  // Modifiers are kept by id; their ids say only the order they were made in.
  const modifierList = Object.values(modifiers)
    .map(({ id: _id, ...kept }) => JSON.stringify(walk(kept, null)))
    .sort();
  const pending = promptQueue.filter((prompt) => prompt.status === 'pending');
  const kos = state.eventHistory
    .filter((event) => event.type === 'characterKod' && event.turn === state.turnNumber)
    .map((event) => String((event.payload as { targetController?: string }).targetController))
    .sort();

  return JSON.stringify([walk(rest, null), walk(renamedCards, null), modifierList, walk(pending, null), kos]);
}
