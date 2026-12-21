import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { CatalogCard } from '../catalog/catalog.ts';
import { allowedIn, cardBlock, today } from '../catalog/regulation.ts';
import { setById } from '../catalog/sets.ts';
import { CardImage } from './CardImage.tsx';
import { attributeLabel, colorsLabel, formatDate, RARITY_LABELS, setTitle, TYPE_LABELS } from './labels.ts';
import { SetCode } from './SetCode.tsx';

export interface CardDetailProps {
  card: CatalogCard;
  onClose(): void;
  /** Extra controls, such as the deck builder's Add button. */
  actions?: ReactNode;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </>
  );
}

function SetName({ setId }: { setId: string }) {
  const set = setById(setId);
  if (!set) return <>{setId}</>;
  return (
    <>
      <SetCode code={set.code} /> {setTitle(set.name)}
    </>
  );
}

export function CardDetail({ card, onClose, actions }: CardDetailProps) {
  const [printingId, setPrintingId] = useState(card.id);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const printing = card.printings.find((p) => p.id === printingId) ?? card.printings[0];

  useEffect(() => setPrintingId(card.id), [card.id]);
  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) {
      d.showModal();
      // showModal focuses the first printing, which on a short screen scrolls
      // the card's name out of view. Resetting scrollTop races WebKit's own
      // scroll to the focused element, so focus starts on the name instead.
      heading.current?.focus();
    }
  }, []);

  const block = cardBlock(card);
  const standard = allowedIn('standard', block, today());
  const value = (v: number | null, prefix = '') => (v === null ? '—' : `${prefix}${v.toLocaleString('en')}`);

  return (
    <dialog
      ref={dialog}
      className="card-detail"
      aria-label={`${card.id} ${card.name}`}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current?.close()}
    >
      <div className="detail-body">
        <div className="detail-art">
          <CardImage src={printing?.imageUrl ?? card.imageUrl} alt={`${printing?.id ?? card.id} card art`} width={300} height={419} />
          {card.printings.length > 1 && (
            <section aria-label="Printings">
              <h3>
                Printings <span className="muted">({card.printings.length})</span>
              </h3>
              <ul className="printings">
                {card.printings.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      aria-pressed={p.id === printing?.id}
                      onClick={() => setPrintingId(p.id)}
                      title={`${p.id} · ${p.variant ?? 'Base printing'}`}
                    >
                      <CardImage src={p.imageUrl} alt="" lazy width={60} height={84} />
                      <span>{p.variant ?? 'Base'}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <div className="detail-data">
          <header>
            <p className="detail-id">
              <SetCode code={card.setCode} /> <span className="muted card-number">{card.id}</span>
            </p>
            <h2 ref={heading} tabIndex={-1}>
              {card.name}
            </h2>
          </header>
          <dl className="card-data">
            <Row label="Type">{TYPE_LABELS[card.type] ?? card.type}</Row>
            <Row label="Colour">{colorsLabel(card) || '—'}</Row>
            {card.type === 'leader' ? <Row label="Life">{value(card.life)}</Row> : <Row label="Cost">{value(card.cost)}</Row>}
            <Row label="Power">{value(card.power)}</Row>
            <Row label="Counter">{card.counter ? value(card.counter, '+') : '—'}</Row>
            <Row label="Attribute">{card.attributes.map(attributeLabel).join(' / ') || '—'}</Row>
            <Row label="Types">{card.types.join(' / ') || '—'}</Row>
            <Row label="Set">
              <SetName setId={card.setId} />
            </Row>
            <Row label="Rarity">{RARITY_LABELS[card.rarity] ?? card.rarity}</Row>
            <Row label="Block">
              {block ?? '—'}
              {card.block && block && card.block !== block && <span className="muted"> (printed {card.block}; changed by the official Block Number updates)</span>}
            </Row>
            <Row label="Standard">
              {standard.allowed ? <span className="ok">Allowed</span> : <span className="bad">Not allowed: {standard.reason}</span>}
            </Row>
            <Row label="Ban list">
              {card.banned ? (
                <span className="bad">Banned{card.banned.since ? ` since ${formatDate(card.banned.since)}` : ''}</span>
              ) : card.bannedWith.length ? (
                <span className="bad">May not share a deck with {card.bannedWith.join(', ')}</span>
              ) : (
                'Not restricted'
              )}
            </Row>
            {printing && printing.id !== card.id && (
              <Row label="This printing">
                {printing.id} · {printing.variant ?? 'Base'} · {RARITY_LABELS[printing.rarity] ?? printing.rarity} · <SetName setId={printing.setId} />
              </Row>
            )}
          </dl>
          {card.effectText && (
            <section aria-label="Effect">
              <h3>Effect</h3>
              <p className="effect">{card.effectText}</p>
            </section>
          )}
          {card.triggerText && (
            <section aria-label="Trigger">
              <h3>Trigger</h3>
              <p className="effect">{card.triggerText}</p>
            </section>
          )}
          <div className="detail-actions">
            {actions}
            <button type="button" onClick={() => dialog.current?.close()}>
              Close
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
