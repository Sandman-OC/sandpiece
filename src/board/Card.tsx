// One card on the board: its picture from the card data's image link, or a
// drawn face with its name and numbers while the picture is loading or when
// it cannot load. Face-down cards show a back.
import { createContext, useContext, useState } from 'react';
import { useHold } from '../ui/touch.ts';
import { catalogCard } from './cards.ts';

export interface CardProps {
  cardId: string | null;
  /** Shown instead of the card's printed power, e.g. with DON!! given. */
  power?: number | null;
  rested?: boolean;
  attachedDon?: number;
  size?: 'small' | 'normal' | 'large';
  label?: string;
  state?: 'selected' | 'target' | 'chosen' | 'playable' | null;
  disabled?: boolean;
  onClick?: () => void;
  onFocusCard?: (cardId: string) => void;
}

/**
 * What pressing and holding a face-up card does, for every card drawn inside
 * it: the board shows the card enlarged.
 */
export const HoldCardContext = createContext<((cardId: string) => void) | undefined>(undefined);

export function Card({
  cardId,
  power,
  rested,
  attachedDon,
  size = 'normal',
  label,
  state,
  disabled,
  onClick,
  onFocusCard,
}: CardProps) {
  const card = catalogCard(cardId);
  const onHoldCard = useContext(HoldCardContext);
  const [failed, setFailed] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<string | null>(null);
  const classes = ['card', `card-${size}`];
  if (rested) classes.push('rested');
  if (state) classes.push(state);
  if (!card) classes.push('face-down');
  const name = card?.name ?? 'Face-down card';
  const accessible = label ?? (card ? `${card.name} (${card.id})${rested ? ', rested' : ''}` : name);
  const image = card?.imageUrl;
  const showImage = image && failed !== image;
  const inner = (
    <>
      {card && (
        <span className="card-face" aria-hidden="true" hidden={showImage && loaded === image ? true : undefined}>
          <span className="face-cost">{card.cost ?? card.life ?? ''}</span>
          <span className="face-type">{card.type}</span>
          <span className="face-name">{card.name}</span>
          {card.power !== null && <span className="card-power-printed">{card.power}</span>}
        </span>
      )}
      {showImage && (
        <img
          src={image}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(image)}
          onError={() => setFailed(image)}
          style={loaded === image ? undefined : { opacity: 0 }}
        />
      )}
      {power != null && card?.power != null && (
        <span className={`card-power${power > card.power ? ' up' : power < card.power ? ' down' : ''}`}>{power}</span>
      )}
      {attachedDon ? <span className="card-don" title={`${attachedDon} DON!! given`}>+{attachedDon}</span> : null}
    </>
  );
  const focus = cardId && onFocusCard ? () => onFocusCard(cardId) : undefined;
  const hold = useHold(card && cardId && onHoldCard ? () => onHoldCard(cardId) : undefined);
  if (onClick) {
    return (
      <button
        type="button"
        className={classes.join(' ')}
        aria-label={accessible}
        aria-pressed={state === 'selected' || state === 'chosen' ? true : undefined}
        disabled={disabled}
        onClick={() => {
          focus?.();
          onClick();
        }}
        onMouseEnter={focus}
        onFocus={focus}
        data-card-id={cardId ?? undefined}
        {...hold}
      >
        {inner}
      </button>
    );
  }
  return (
    <div
      className={classes.join(' ')}
      role="img"
      aria-label={accessible}
      onMouseEnter={focus}
      onClick={focus}
      data-card-id={cardId ?? undefined}
      {...hold}
    >
      {inner}
    </div>
  );
}
