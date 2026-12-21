// Card lookups for the board: catalog records by card id, and the moves the
// player can make with each card.
import type { PlayerView, ProjectedCard } from '@tcg/op-engine';
import { catalog } from '../catalog/index.ts';
import type { CatalogCard } from '../catalog/catalog.ts';
import type { Move } from '../engine/adapter.ts';

const byId = new Map<string, CatalogCard>(catalog.map((card) => [card.id, card]));

export function catalogCard(cardId: string | null | undefined): CatalogCard | undefined {
  return cardId ? byId.get(cardId) : undefined;
}

/** The card a move is made with: the card played, given DON!!, attacking or activated. */
export function moveSource(move: Move): string | null {
  const c = move.command;
  switch (c.type) {
    case 'playCard':
      return c.instanceId;
    case 'attachDon':
      return c.targetId;
    case 'declareAttack':
      return c.attackerId;
    case 'activateEffect':
      return c.sourceInstanceId;
    default:
      return null;
  }
}

/** Every card the view shows face up, by instance id. */
export function visibleCards(view: PlayerView): Map<string, ProjectedCard> {
  const found = new Map<string, ProjectedCard>();
  for (const player of Object.values(view.players)) {
    const all = [player.leader, player.stage, ...player.characters, ...player.hand, ...player.trash, ...player.life];
    for (const card of all) if (card?.instanceId) found.set(card.instanceId, card);
  }
  return found;
}

/**
 * The card id behind a prompt option. Options name an instance; the player
 * may see it on the board, in hand, or only in this prompt (a look at the
 * top of the deck), where the engine's decision for the prompt carries it.
 */
export function optionCardId(view: PlayerView, instanceId: string | undefined): string | null {
  if (!instanceId) return null;
  const card = visibleCards(view).get(instanceId);
  if (card?.cardId) return card.cardId;
  for (const decision of view.decisions) {
    for (const step of decision.steps ?? []) {
      for (const candidate of ('candidates' in step ? step.candidates : undefined) ?? []) {
        const cardId = candidate.ref.id === instanceId ? candidate.publicInfo?.cardId : null;
        if (typeof cardId === 'string') return cardId;
      }
    }
  }
  return null;
}
