// One card on the board: its picture from the card data's image link, or a
// drawn face with its name and numbers while the picture is loading or when
// it cannot load. Face-down cards show a back.
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { useHold } from '../ui/touch.ts';
import { catalogCard } from './cards.ts';

export interface CardProps {
  cardId: string | null;
  /** The card's instance in the match, for what the board draws over it, such as a battle's arrow. */
  instanceId?: string | null;
  /** Shown instead of the card's printed power, e.g. with DON!! given. */
  power?: number | null;
  rested?: boolean;
  attachedDon?: number;
  size?: 'small' | 'normal' | 'large';
  label?: string;
  state?: 'selected' | 'target' | 'chosen' | 'playable' | null;
  /** Edged as the card the top suggested play uses. */
  suggested?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  onFocusCard?: (cardId: string) => void;
}

/**
 * What pressing and holding a face-up card does, for every card drawn inside
 * it: the board shows the card enlarged.
 */
export const HoldCardContext = createContext<((cardId: string) => void) | undefined>(undefined);

/**
 * A card name with a line break allowed wherever two of its parts join
 * without a space: after a dot (Monkey.D.Luffy), before a bracket
 * (Mr.0(Crocodile)) and around a quoted part (Eustass"Captain"Kid). Browsers
 * break lines only at spaces and hyphens, so on a small card these names
 * would otherwise be one word wider than the card.
 */
function breakableName(name: string): ReactNode[] {
  const breaks = new Set<number>();
  for (const dot of name.matchAll(/\.(?=[^\s.])/g)) breaks.add(dot.index + 1);
  for (const bracket of name.matchAll(/(?<=\S)\(/g)) breaks.add(bracket.index);
  for (const quoted of name.matchAll(/"[^"]+"/g)) {
    const end = quoted.index + quoted[0].length;
    if (/\S/.test(name[quoted.index - 1] ?? ' ')) breaks.add(quoted.index);
    if (/\S/.test(name[end] ?? ' ')) breaks.add(end);
  }
  const parts: ReactNode[] = [];
  let from = 0;
  for (const at of [...breaks].sort((a, b) => a - b)) {
    parts.push(name.slice(from, at), <wbr key={at} />);
    from = at;
  }
  parts.push(name.slice(from));
  return parts;
}

/** The smallest share of its own size a name's type shrinks to before its widest word wraps instead. */
const MIN_NAME_FIT = 0.7;

/**
 * Shrinks a drawn name's type, through --name-fit, until its widest word fits
 * the face's width, so a word such as Bartolomeo is drawn whole on a small
 * card rather than broken across two lines. It measures again whenever the
 * name's width changes: a hidden face (its picture shown) has no width and is
 * fitted once it shows, and the board's cards change size with the window.
 * Returns what stops it watching.
 */
function fitName(element: HTMLElement): () => void {
  // The computed width is the laid-out width in fractions of a pixel, and a
  // rested card's rotation does not turn it into the card's height as a
  // bounding box would. A hidden face's reads as NaN.
  const width = () => parseFloat(getComputedStyle(element).width);
  let measured = Number.NaN;
  const fit = () => {
    element.style.removeProperty('--name-fit');
    const room = width();
    measured = room;
    // At min-content width, with no breaks inside words, the box is as wide as the widest word.
    element.style.width = 'min-content';
    element.style.overflowWrap = 'normal';
    const widest = width();
    element.style.removeProperty('width');
    element.style.removeProperty('overflow-wrap');
    if (room > 0 && widest > room) element.style.setProperty('--name-fit', String(Math.max(MIN_NAME_FIT, room / widest)));
  };
  fit();
  // Shrinking the type changes the name's height, which the observer also reports; only a new width needs a new fit.
  const observer = new ResizeObserver(() => {
    const now = width();
    if (now !== measured && !(Number.isNaN(now) && Number.isNaN(measured))) fit();
  });
  observer.observe(element);
  return () => observer.disconnect();
}

export function Card({
  cardId,
  instanceId,
  power,
  rested,
  attachedDon,
  size = 'normal',
  label,
  state,
  suggested,
  disabled,
  onClick,
  onFocusCard,
}: CardProps) {
  const card = catalogCard(cardId);
  const onHoldCard = useContext(HoldCardContext);
  const [failed, setFailed] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<string | null>(null);
  // A ref callback, so the fit follows the name's element: a card that becomes
  // pickable is redrawn as a button, with its name in a new element. Keyed by
  // the name, so a new name in the same element is fitted again.
  const cardName = card?.name;
  const nameRef = useCallback((element: HTMLSpanElement | null) => (element ? fitName(element) : undefined), [cardName]);
  const classes = ['card', `card-${size}`];
  if (rested) classes.push('rested');
  if (state) classes.push(state);
  if (suggested) classes.push('suggested');
  // A card id the catalog does not hold, such as one from another simulator's
  // log, is drawn as a blank face with its number rather than as a card back.
  const unknown = !card && !!cardId;
  if (!card) classes.push(unknown ? 'unknown' : 'face-down');
  const name = card?.name ?? (unknown ? `${cardId}, not in Sandpiece's cards` : 'Face-down card');
  const accessible = label ?? (card ? `${card.name} (${card.id})${rested ? ', rested' : ''}` : name);
  const image = card?.imageUrl;
  const showImage = image && failed !== image;
  const badge = (power != null && card?.power != null) || !!attachedDon;
  const inner = (
    <>
      {unknown && (
        <span className="card-face" aria-hidden="true">
          <span className="face-name">{cardId}</span>
        </span>
      )}
      {card && (
        <span
          className={badge ? 'card-face with-badge' : 'card-face'}
          aria-hidden="true"
          hidden={showImage && loaded === image ? true : undefined}
        >
          <span className="face-cost">{card.cost ?? card.life ?? ''}</span>
          <span className="face-type">{card.type}</span>
          <span className="face-name" ref={nameRef}>
            {breakableName(card.name)}
          </span>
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
        data-instance-id={instanceId ?? undefined}
        data-suggested={suggested ? true : undefined}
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
      data-instance-id={instanceId ?? undefined}
      data-suggested={suggested ? true : undefined}
      {...hold}
    >
      {inner}
    </div>
  );
}
