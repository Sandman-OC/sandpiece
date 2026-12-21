// The card under the pointer, last picked or pressed and held, large, with
// its full text.
import { useState } from 'react';
import { SetCode } from '../ui/SetCode.tsx';
import { setTitle } from '../ui/labels.ts';
import { catalogCard } from './cards.ts';

const TYPE_NAMES: Record<string, string> = {
  leader: 'Leader',
  character: 'Character',
  event: 'Event',
  stage: 'Stage',
  don: 'DON!!',
};

export function Zoom({ cardId }: { cardId: string | null }) {
  const card = catalogCard(cardId);
  const [failed, setFailed] = useState<string | null>(null);
  if (!card) {
    return (
      <section className="zoom empty" aria-label="Card zoom">
        <p className="muted">Point at a card, or press and hold it, to read it here.</p>
      </section>
    );
  }
  const stats: [string, string | number][] = [];
  if (card.cost !== null) stats.push(['Cost', card.cost]);
  if (card.life !== null) stats.push(['Life', card.life]);
  if (card.power !== null) stats.push(['Power', card.power]);
  if (card.counter !== null) stats.push(['Counter', `+${card.counter}`]);
  return (
    <section className="zoom" aria-label="Card zoom">
      <div className="zoom-picture">
        {failed !== card.imageUrl ? (
          // Keyed by picture so a new card never shows the last card's
          // picture while its own is loading.
          <img
            key={card.imageUrl}
            src={card.imageUrl}
            alt={`${card.name}, card ${card.id}`}
            referrerPolicy="no-referrer"
            onError={() => setFailed(card.imageUrl)}
          />
        ) : (
          <div className="zoom-no-picture">Picture unavailable</div>
        )}
      </div>
      <div className="zoom-text">
        <h2>{card.name}</h2>
        <p className="zoom-line">
          <span className="mono">{card.id}</span> · {TYPE_NAMES[card.type] ?? card.type} · {card.colors.join(' / ')}
        </p>
        {stats.length > 0 && (
          <dl className="zoom-stats">
            {stats.map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {card.attributes.length > 0 && <p className="zoom-line">Attribute: {card.attributes.join(', ')}</p>}
        {card.types.length > 0 && <p className="zoom-line">Types: {card.types.join(' / ')}</p>}
        {card.effectText && <p className="zoom-effect">{card.effectText}</p>}
        {card.triggerText && (
          <p className="zoom-effect">
            <strong>[Trigger]</strong> {card.triggerText}
          </p>
        )}
        {!card.effectText && !card.triggerText && <p className="zoom-line muted">No effect.</p>}
        <p className="zoom-line muted">
          <SetCode code={card.setCode} /> {setTitle(card.setName)} · {card.rarity}
        </p>
      </div>
    </section>
  );
}
