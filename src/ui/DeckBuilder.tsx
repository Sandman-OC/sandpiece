import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import type { CatalogCard } from '../catalog/catalog.ts';
import {
  addCard,
  checkDeck,
  copiesOf,
  formatDeckList,
  indexCards,
  loadDecks,
  MAIN_DECK_SIZE,
  mainCount,
  newDeckId,
  parseDeckList,
  REGULATION_LABELS,
  saveDecks,
  starterDecks,
  type Deck,
  type ImportProblem,
} from '../deck/index.ts';
import { CardBrowser } from './CardBrowser.tsx';
import { CardDetail } from './CardDetail.tsx';
import { colorsLabel, TYPE_LABELS } from './labels.ts';
import { SetCode, withSetCodes } from './SetCode.tsx';
import { standardSetSpans, standardWindow, today, type RegulationId, type StandardWindow } from '../catalog/regulation.ts';
import { guideHash } from '../guide/guide.ts';

const TYPE_ORDER = ['character', 'event', 'stage', 'leader', 'don'];

function browserStore() {
  return typeof localStorage === 'undefined' ? null : localStorage;
}

/**
 * The sets Standard allows today, by code. Single cards can carry a Block of
 * their own (Block X, the official updates, promotion cards), so the set list
 * alone is not the whole rule.
 */
function StandardSets({ window }: { window: StandardWindow }) {
  const spans = standardSetSpans(window);
  return (
    <p className="regulation-sets" data-testid="standard-sets">
      Allows{' '}
      {spans.map((span, i) => (
        <Fragment key={span.from}>
          {i > 0 && (i === spans.length - 1 ? ' and ' : ', ')}
          <span className="set-span">
            <SetCode code={span.from} />
            {span.to !== span.from && (
              <>
                {' to '}
                <SetCode code={span.to} />
              </>
            )}
          </span>
        </Fragment>
      ))}
      , plus cards whose own Block is allowed.
    </p>
  );
}

function ImportPanel(props: { onImport(deck: Deck, skipped: ImportProblem[]): void; onCancel(): void; cards: ReturnType<typeof indexCards> }) {
  const [name, setName] = useState('Imported deck');
  const [text, setText] = useState('');
  const [problems, setProblems] = useState<ImportProblem[]>([]);
  const run = () => {
    const result = parseDeckList(text, props.cards);
    setProblems(result.problems);
    if (!result.leader && result.main.length === 0) return;
    props.onImport({ id: newDeckId(), name: name.trim() || 'Imported deck', leader: result.leader, main: result.main }, result.problems);
  };
  return (
    <section className="panel" aria-label="Import a deck list">
      <h2>Import a deck list</h2>
      <p className="muted">One card a line, as in 4xOP01-016, with the Leader as 1x and its number.</p>
      <label>
        Deck name
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        Deck list
        <textarea rows={10} value={text} onChange={(e) => setText(e.target.value)} placeholder={'1xOP01-001\n4xOP01-016'} spellCheck={false} />
      </label>
      {problems.length > 0 && (
        <ul className="problems" aria-label="Lines not imported">
          {problems.map((p) => (
            <li key={p.line}>
              Line {p.line} <code>{p.text}</code>: {p.reason}
            </li>
          ))}
        </ul>
      )}
      <div className="row">
        <button type="button" className="primary" onClick={run} disabled={!text.trim()}>
          Import
        </button>
        <button type="button" onClick={props.onCancel}>
          Cancel
        </button>
      </div>
    </section>
  );
}

export function DeckBuilder({ catalog }: { catalog: readonly CatalogCard[] }) {
  const index = useMemo(() => indexCards(catalog), [catalog]);
  const starters = useMemo(() => starterDecks(index), [index]);
  const [decks, setDecks] = useState<Deck[]>(() => {
    const store = browserStore();
    return store ? loadDecks(store) : [];
  });
  const [selectedId, setSelectedId] = useState<string | null>(() => decks[0]?.id ?? null);
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [leaderColoursOnly, setLeaderColoursOnly] = useState(true);
  const [open, setOpen] = useState<CatalogCard | null>(null);
  // Lines the last import left out, shown on the deck it made until another deck is opened.
  const [skipped, setSkipped] = useState<ImportProblem[]>([]);
  // Starter decks are read-only, so the regulation they are judged under is kept here.
  const [starterRegulation, setStarterRegulation] = useState<RegulationId>('standard');

  useEffect(() => {
    const store = browserStore();
    if (store) saveDecks(store, decks);
  }, [decks]);

  const starter = starters.find((d) => d.id === selectedId);
  const deck = decks.find((d) => d.id === selectedId) ?? (starter ? { ...starter, regulation: starterRegulation } : null);
  const isStarter = !!starter;
  const leader = deck?.leader ? index.get(deck.leader) : undefined;
  const legality = useMemo(() => (deck ? checkDeck(deck, index) : null), [deck, index]);
  const regulation = deck?.regulation ?? 'standard';
  const standardNow = standardWindow(today());
  const brokenCards = useMemo(() => new Set(legality?.rules.flatMap((r) => r.cards) ?? []), [legality]);

  const update = (next: Deck) => setDecks((all) => all.map((d) => (d.id === next.id ? next : d)));
  const create = (next: Deck) => {
    setDecks((all) => [...all, next]);
    setSelectedId(next.id);
    setImporting(false);
    setExporting(false);
    setSkipped([]);
  };
  const select = (id: string) => {
    setSkipped([]);
    setSelectedId(id);
    setImporting(false);
    setExporting(false);
  };

  const restrict = useCallback(
    (card: CatalogCard) => {
      if (!deck || isStarter) return true;
      if (!leader || leader.type !== 'leader') return card.type === 'leader';
      if (card.type === 'leader' || card.type === 'don') return false;
      return !leaderColoursOnly || card.colors.some((c) => leader.colors.includes(c));
    },
    [deck, isStarter, leader, leaderColoursOnly],
  );

  const cardActions = (card: CatalogCard) => {
    if (!deck || isStarter) return null;
    if (card.type === 'leader') {
      return (
        <button type="button" className="add" onClick={() => update({ ...deck, leader: card.id })} disabled={deck.leader === card.id}>
          {deck.leader === card.id ? 'Leader' : 'Set as Leader'}
        </button>
      );
    }
    if (card.type === 'don') return null;
    const have = copiesOf(deck, card.id);
    return (
      <button type="button" className="add" aria-label={`Add ${card.id}`} onClick={() => update(addCard(deck, card.id, 1))}>
        Add{have ? ` (${have})` : ''}
      </button>
    );
  };

  const grouped = useMemo(() => {
    if (!deck) return [];
    const rows = deck.main.map((e) => ({ entry: e, card: index.get(e.cardId) }));
    const type = (r: (typeof rows)[number]) => r.card?.type ?? 'unknown';
    return [...TYPE_ORDER, 'unknown']
      .map((t) => ({
        type: t,
        rows: rows
          .filter((r) => type(r) === t)
          .sort((a, b) => (a.card?.cost ?? 0) - (b.card?.cost ?? 0) || a.entry.cardId.localeCompare(b.entry.cardId)),
      }))
      .filter((g) => g.rows.length);
  }, [deck, index]);

  const total = deck ? mainCount(deck) : 0;
  const exportText = deck ? formatDeckList(deck) : '';

  return (
    <div className="builder">
      <aside className="deck-list" aria-label="Decks">
        <div className="row">
          <button type="button" className="primary" onClick={() => create({ id: newDeckId(), name: 'New deck', leader: null, main: [] })}>
            New deck
          </button>
          <button type="button" onClick={() => (setImporting(true), setExporting(false))}>
            Import list
          </button>
        </div>
        <h2>My decks</h2>
        {decks.length === 0 ? (
          <p className="muted">No saved decks yet. Start a new deck, import a list or copy a starter deck.</p>
        ) : (
          <ul>
            {decks.map((d) => (
              <li key={d.id}>
                <button type="button" aria-current={d.id === selectedId} onClick={() => select(d.id)}>
                  <span>{d.name}</span>
                  <span className={checkDeck(d, index).legal ? 'ok' : 'bad'}>{mainCount(d)}/{MAIN_DECK_SIZE}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <h2>Starter decks</h2>
        <ul aria-label="Starter decks">
          {starters.map((d) => (
            <li key={d.id}>
              <button type="button" aria-current={d.id === selectedId} onClick={() => select(d.id)}>
                {d.name}
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="deck-editor" aria-label="Deck">
        {importing ? (
          <ImportPanel
            cards={index}
            onImport={(imported, skipped) => {
              create(imported);
              setSkipped(skipped);
            }}
            onCancel={() => setImporting(false)}
          />
        ) : !deck ? (
          <p className="muted">Pick a deck on the left, or start a new one.</p>
        ) : (
          <>
            <div className="deck-head">
              {isStarter ? (
                <h2>{deck.name}</h2>
              ) : (
                <label className="deck-name">
                  <span className="visually-hidden">Deck name</span>
                  <input value={deck.name} onChange={(e) => update({ ...deck, name: e.target.value })} aria-label="Deck name" />
                </label>
              )}
              <div className="row">
                {isStarter ? (
                  <button type="button" className="primary" onClick={() => create({ ...deck, id: newDeckId(), name: deck.name })}>
                    Copy to my decks
                  </button>
                ) : (
                  <button
                    type="button"
                    className="danger"
                    onClick={() => {
                      if (!confirm(`Delete ${deck.name}?`)) return;
                      setDecks((all) => all.filter((d) => d.id !== deck.id));
                      setSelectedId(null);
                    }}
                  >
                    Delete
                  </button>
                )}
                <button type="button" onClick={() => (setExporting((v) => !v), setCopied(false))} aria-expanded={exporting}>
                  Export list
                </button>
                {deck.leader && (
                  <button type="button" onClick={() => (location.hash = guideHash(deck.leader!, deck.main))}>
                    Guide
                  </button>
                )}
              </div>
            </div>

            {skipped.length > 0 && (
              <section className="panel" aria-label="Lines not imported">
                <h3>
                  {skipped.length} {skipped.length === 1 ? 'line was' : 'lines were'} not imported
                </h3>
                <ul className="problems">
                  {skipped.map((p) => (
                    <li key={p.line}>
                      Line {p.line} <code>{p.text}</code>: {p.reason}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {exporting && (
              <section className="panel" aria-label="Deck list text">
                <textarea readOnly rows={8} value={exportText} aria-label="Deck list" spellCheck={false} onFocus={(e) => e.target.select()} />
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(exportText).then(() => setCopied(true), () => setCopied(false))}
                >
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </section>
            )}

            <div className="leader-slot">
              <span className="muted">Leader</span>
              {leader ? (
                <button type="button" className="link" onClick={() => setOpen(leader)}>
                  {leader.id} {leader.name} <span className="muted">· {colorsLabel(leader)}</span>
                </button>
              ) : (
                <span>{deck.leader ?? 'None yet: pick one from the cards'}</span>
              )}
              {leader && !isStarter && (
                <button type="button" className="link" onClick={() => update({ ...deck, leader: null })}>
                  Change
                </button>
              )}
            </div>

            <label className="regulation">
              Regulation
              <select
                value={regulation}
                onChange={(e) => {
                  const next = e.target.value as RegulationId;
                  if (isStarter) setStarterRegulation(next);
                  else update({ ...deck, regulation: next });
                }}
              >
                <option value="standard">
                  Standard{standardNow ? ` (Blocks ${standardNow.blocks[0]} to ${standardNow.blocks.at(-1)} and X)` : ''}
                </option>
                <option value="extra">Extra (every Block)</option>
              </select>
            </label>
            {regulation === 'standard' && standardNow && <StandardSets window={standardNow} />}

            {legality && (
              <section className={`legality ${legality.legal ? 'is-legal' : 'is-illegal'}`} aria-label="Legality">
                <h3 data-testid="legality-status">{legality.legal ? `Legal in ${REGULATION_LABELS[regulation]}` : `Not legal in ${REGULATION_LABELS[regulation]}`}</h3>
                <p className="count" data-testid="deck-count">
                  {total} / {MAIN_DECK_SIZE} cards
                </p>
                {!legality.legal && (
                  <ul className="reasons">
                    {legality.rules
                      .filter((r) => !r.passed)
                      .map((r) => (
                        <li key={r.rule}>{withSetCodes(r.reason)}</li>
                      ))}
                  </ul>
                )}
                <details>
                  <summary>Rules checked</summary>
                  <ul className="rules">
                    {legality.rules.map((r) => (
                      <li key={r.rule} className={r.passed ? 'ok' : 'bad'}>
                        {r.passed ? '✓' : '✗'} {r.label}
                      </li>
                    ))}
                  </ul>
                </details>
              </section>
            )}

            {grouped.map((g) => (
              <section key={g.type} className="deck-group" aria-label={TYPE_LABELS[g.type] ?? 'Not in the card pool'}>
                <h3>
                  {TYPE_LABELS[g.type] ? `${TYPE_LABELS[g.type]}s` : 'Not in the card pool'}{' '}
                  <span className="muted">{g.rows.reduce((n, r) => n + r.entry.count, 0)}</span>
                </h3>
                <ul>
                  {g.rows.map(({ entry, card }) => (
                    <li key={entry.cardId} className={brokenCards.has(entry.cardId) ? 'broken' : undefined}>
                      <span className="qty">{entry.count}×</span>
                      <button type="button" className="link" onClick={() => card && setOpen(card)} disabled={!card}>
                        <span className="muted">{entry.cardId}</span> {card?.name ?? ''}
                      </button>
                      <span className="muted cost">{card?.cost ?? ''}</span>
                      {!isStarter && (
                        <span className="steppers">
                          <button type="button" aria-label={`Remove one ${entry.cardId}`} onClick={() => update(addCard(deck, entry.cardId, -1))}>
                            −
                          </button>
                          <button type="button" aria-label={`Add one ${entry.cardId}`} onClick={() => update(addCard(deck, entry.cardId, 1))}>
                            +
                          </button>
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
      </section>

      {deck && !isStarter && !importing && (
        <CardBrowser
          cards={catalog}
          label="Cards to add"
          onOpen={setOpen}
          restrict={restrict}
          actions={cardActions}
          toolbar={
            leader?.type === 'leader' ? (
              <label className="toggle">
                <input type="checkbox" checked={leaderColoursOnly} onChange={(e) => setLeaderColoursOnly(e.target.checked)} />
                Only cards in the Leader&apos;s colours
              </label>
            ) : (
              <p className="hint">Pick a Leader to start the deck.</p>
            )
          }
        />
      )}

      {open && <CardDetail card={open} onClose={() => setOpen(null)} actions={cardActions(open)} />}
    </div>
  );
}
