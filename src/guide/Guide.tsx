// The deck guide page (#guide/<Leader>[/<deck>]): see guide.ts for what each
// section counts.
import { useEffect, useMemo } from 'react';
import { catalog } from '../catalog/index.ts';
import { indexCards } from '../deck/index.ts';
import { fieldLists, fieldMeta } from '../field/index.ts';
import matchupsFile from '../field/matchups.json' with { type: 'json' };
import type { FieldMatchups } from '../field/types.ts';
import { standardLeaders } from '../engine/decks.ts';
import {
  averageShape,
  compareToLists,
  CURVE_TOP,
  FEW_MATCHES,
  MATCHUP_LEADERS,
  deckShape,
  guideHash,
  leaderMatchups,
  openingOdds,
  type CardRow,
  type Counts,
  type FactsOf,
  type Shape,
} from './guide.ts';
import './guide.css';

const matchups: FieldMatchups = matchupsFile as FieldMatchups;
const index = indexCards(catalog);
const facts: FactsOf = (id) => index.get(id);
const nameOf = (id: string) => index.get(id)?.name ?? id;
const percent = (x: number) => `${Math.round(x * 100)}%`;
const one = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(1));

/** A deck's cards under their base numbers, so an alternate art counts as its card. */
function baseCounts(deck: Counts): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries(deck)) {
    const base = index.get(id)?.id ?? id;
    out[base] = (out[base] ?? 0) + n;
  }
  return out;
}

export function Guide({ leader, deck }: { leader: string | null; deck: Counts }) {
  const leaders = useMemo(() => {
    const played = new Map(fieldMeta.leaders.map((l, i) => [l.leader, i]));
    return standardLeaders()
      .map((c) => ({ id: c.id, name: c.i18n.en.name }))
      .sort((a, b) => (played.get(a.id) ?? Infinity) - (played.get(b.id) ?? Infinity) || a.id.localeCompare(b.id));
  }, []);
  const counts = useMemo(() => baseCounts(deck), [deck]);
  const hasDeck = Object.keys(counts).length > 0;
  const lists = useMemo(() => fieldLists.filter((l) => l.leader === leader), [leader]);
  const comparison = useMemo(() => compareToLists(hasDeck ? counts : {}, lists), [counts, hasDeck, lists]);
  const listShape = useMemo(() => averageShape(lists, facts), [lists]);
  const rows = useMemo(
    () => (leader ? leaderMatchups(leader, matchups, fieldMeta.leaders.map((l) => l.leader)) : []),
    [leader],
  );
  const leaderCard = leader ? index.get(leader) : undefined;
  // The guide opens from pages scrolled part way down; it reads from its top.
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector('main.guide')?.scrollTo(0, 0);
  }, [leader, deck]);

  return (
    <main className="guide">
      <div className="guide-head">
        <h1>{leaderCard ? `Deck guide: ${leaderCard.name}` : 'Deck guide'}</h1>
        <label>
          <span className="visually-hidden">Leader</span>
          <select
            aria-label="Leader"
            value={leader ?? ''}
            onChange={(e) => (location.hash = e.target.value ? guideHash(e.target.value) : '#guide')}
          >
            <option value="">Choose a Leader</option>
            {leaders.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.id})
              </option>
            ))}
          </select>
        </label>
      </div>
      {!leader ? (
        <p className="muted">Choose a Leader, or open the guide from a deck in the deck builder or on Play.</p>
      ) : (
        <>
          <p className="muted guide-what">
            {hasDeck
              ? `Your ${Object.values(counts).reduce((a, b) => a + b, 0)}-card deck`
              : 'No deck loaded: the Leader’s tournament lists alone'}
            {' · '}
            {lists.length
              ? `${lists.length} tournament ${lists.length === 1 ? 'list' : 'lists'} saved, from the ${fieldMeta.days} days to ${fieldMeta.fetched}`
              : 'no tournament list is saved for this Leader'}
          </p>
          <div className="guide-grid">
            {comparison && <ListsSection comparison={comparison} hasDeck={hasDeck} />}
            <div className="guide-side">
              {(hasDeck || listShape) && (
                <ShapeSection mine={hasDeck ? deckShape(counts, facts) : null} lists={listShape} />
              )}
              {(hasDeck || lists.length > 0) && <OddsSection deck={hasDeck ? counts : null} lists={lists.map((l) => l.cards)} />}
              {rows.some((r) => r.wins + r.losses + r.other > 0) && <MatchupSection rows={rows} />}
            </div>
          </div>
        </>
      )}
    </main>
  );
}

function CardTable({ caption, rows, hasDeck, total }: { caption: string; rows: CardRow[]; hasDeck: boolean; total: number }) {
  if (!rows.length) return null;
  return (
    <table className="guide-table">
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Card</th>
          <th scope="col" title="Lists that run it, and their copies on average">
            Lists
          </th>
          {hasDeck && <th scope="col">Yours</th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.cardId} className={hasDeck && r.yours === 0 ? 'lack' : undefined}>
            <th scope="row">
              {nameOf(r.cardId)} <span className="muted mono">{r.cardId}</span>
            </th>
            <td>
              {r.lists === total ? 'all' : `${r.lists}/${total}`}
              {r.lists > 0 && <span className="muted"> · {one(Math.round(r.listCopies * 10) / 10)}×</span>}
            </td>
            {hasDeck && <td>{r.yours === 0 ? 'none' : `${r.yours}×`}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ListsSection({ comparison: c, hasDeck }: { comparison: NonNullable<ReturnType<typeof compareToLists>>; hasDeck: boolean }) {
  const type = c.types[c.closest]!;
  const lacking = c.everyList.filter((r) => r.yours === 0).length;
  return (
    <section className="panel guide-lists" aria-label="Against the tournament lists">
      <h2>Against {c.lists} tournament {c.lists === 1 ? 'list' : 'lists'}</h2>
      {c.types.length > 1 && (
        <p>
          {hasDeck ? 'Closest to the type' : 'Largest type'} of {type.lists.length} lists that runs more{' '}
          {type.marks.map((m) => nameOf(m.cardId)).join(' and ')}
          <span className="muted">
            {' '}
            ({c.types.map((t) => t.lists.length).join(', ')} lists in {c.types.length} types)
          </span>
        </p>
      )}
      {hasDeck && c.everyList.length > 0 && (
        <p>
          {lacking === 0
            ? `You run all ${c.everyList.length} cards every list runs.`
            : `You lack ${lacking} of the ${c.everyList.length} cards every list runs.`}
        </p>
      )}
      <CardTable caption="Every list runs" rows={c.everyList} hasDeck={hasDeck} total={c.lists} />
      <CardTable
        caption={hasDeck ? 'Most lists run, you do not' : 'Most lists run'}
        rows={c.missing}
        hasDeck={hasDeck}
        total={c.lists}
      />
      {hasDeck && <CardTable caption="You run, few lists do" rows={c.unusual} hasDeck total={c.lists} />}
    </section>
  );
}

function ShapeSection({ mine, lists }: { mine: Shape | null; lists: Shape | null }) {
  const costs = Array.from({ length: CURVE_TOP + 1 }, (_, i) => i);
  return (
    <section className="panel" aria-label="Cost curve and counters">
      <h2>Cost curve and counters</h2>
      <table className="guide-table curve">
        <thead>
          <tr>
            <th scope="col">Cost</th>
            {costs.map((c) => (
              <th key={c} scope="col">
                {c === CURVE_TOP ? `${c}+` : c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {mine && (
            <tr>
              <th scope="row">Yours</th>
              {mine.curve.map((n, i) => (
                <td key={i}>{n}</td>
              ))}
            </tr>
          )}
          {lists && (
            <tr className="muted">
              <th scope="row">Lists</th>
              {lists.curve.map((n, i) => (
                <td key={i}>{one(Math.round(n * 10) / 10)}</td>
              ))}
            </tr>
          )}
        </tbody>
      </table>
      {mine && (
        <p>
          Counter total {mine.counterTotal.toLocaleString('en')} on {mine.counterCards} cards
          {lists && (
            <span className="muted">
              ; the lists average {Math.round(lists.counterTotal).toLocaleString('en')} on {one(Math.round(lists.counterCards * 10) / 10)}
            </span>
          )}
        </p>
      )}
      {!mine && lists && (
        <p>
          The lists average a counter total of {Math.round(lists.counterTotal).toLocaleString('en')} on{' '}
          {one(Math.round(lists.counterCards * 10) / 10)} cards.
        </p>
      )}
    </section>
  );
}

function OddsSection({ deck, lists }: { deck: Counts | null; lists: Counts[] }) {
  if (deck) {
    const o = openingOdds(deck, facts);
    return (
      <section className="panel" aria-label="Opening odds">
        <h2>Opening odds</h2>
        <p>
          With {o.hits} 1-cost and 2-cost Characters in {o.deckSize} cards, a 5-card hand holds one{' '}
          <strong>{percent(o.keep)}</strong> of the time, and <strong>{percent(o.withRedraw)}</strong> redrawing a hand
          with none.
        </p>
      </section>
    );
  }
  const odds = lists.map((l) => openingOdds(l, facts));
  const mean = (f: (o: (typeof odds)[number]) => number) => odds.reduce((s, o) => s + f(o), 0) / odds.length;
  return (
    <section className="panel" aria-label="Opening odds">
      <h2>Opening odds</h2>
      <p>
        The lists run {one(Math.round(mean((o) => o.hits) * 10) / 10)} 1-cost and 2-cost Characters on average: a 5-card hand
        holds one <strong>{percent(mean((o) => o.keep))}</strong> of the time, and{' '}
        <strong>{percent(mean((o) => o.withRedraw))}</strong> redrawing a hand with none.
      </p>
    </section>
  );
}

function MatchupSection({ rows }: { rows: ReturnType<typeof leaderMatchups> }) {
  return (
    <section className="panel guide-matchups" aria-label="Matchups">
      <h2>Matchups against the {MATCHUP_LEADERS} most played Leaders</h2>
      <table className="guide-table">
        <thead>
          <tr>
            <th scope="col">Against</th>
            <th scope="col">Won</th>
            <th scope="col">Lost</th>
            <th scope="col">Rate</th>
            <th scope="col">95% range</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.opponent} className={r.few ? 'few' : undefined}>
              <th scope="row">
                {nameOf(r.opponent)} <span className="muted mono">{r.opponent}</span>
              </th>
              <td>{r.wins}</td>
              <td>{r.losses}</td>
              <td>{r.rate === null ? '-' : percent(r.rate)}</td>
              <td>
                {r.interval ? `${percent(r.interval[0])} to ${percent(r.interval[1])}` : '-'}
                {r.few && <span className="muted"> · few</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted">
        Matches between the two Leaders at {matchups.events} events; ties and double losses are left out of the rate. Few
        means fewer than {FEW_MATCHES} decided matches.
      </p>
    </section>
  );
}
