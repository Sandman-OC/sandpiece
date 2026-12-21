import { useMemo, useState, type ReactNode } from 'react';
import type { CatalogCard } from '../catalog/catalog.ts';
import { filterCards, filterOptions, NO_FILTERS, type CardFilters, type Range } from '../catalog/filter.ts';
import { allowedIn, cardBlock, today } from '../catalog/regulation.ts';
import { SETS, SETS_BY_RELEASE } from '../catalog/sets.ts';
import { CardImage } from './CardImage.tsx';
import { attributeLabel, capitalise, COLOR_ORDER, RARITY_LABELS, setTitle, TYPE_LABELS } from './labels.ts';
import { SetCode } from './SetCode.tsx';

const PAGE = 60;
const CARD_TYPES = ['leader', 'character', 'event', 'stage'];

export interface CardBrowserProps {
  cards: readonly CatalogCard[];
  onOpen(card: CatalogCard): void;
  /** Extra controls drawn on each card, such as the deck builder's Add button. */
  actions?(card: CatalogCard): ReactNode;
  /** Narrows the cards before the filters, such as to a Leader's colours. */
  restrict?(card: CatalogCard): boolean;
  /** Controls drawn above the filters. */
  toolbar?: ReactNode;
  label?: string;
}

function numberOrNull(value: string): number | null {
  return value === '' ? null : Number(value);
}

function RangeSelect(props: { label: string; values: number[]; range: Range; onChange(range: Range): void }) {
  const { label, values, range, onChange } = props;
  const id = label.toLowerCase();
  return (
    <fieldset className="range">
      <legend>{label}</legend>
      <select aria-label={`${label} from`} id={`${id}-min`} value={range.min ?? ''} onChange={(e) => onChange({ ...range, min: numberOrNull(e.target.value) })}>
        <option value="">Any</option>
        {values.map((v) => (
          <option key={v} value={v}>
            {v.toLocaleString('en')}
          </option>
        ))}
      </select>
      <span aria-hidden="true">to</span>
      <select aria-label={`${label} to`} value={range.max ?? ''} onChange={(e) => onChange({ ...range, max: numberOrNull(e.target.value) })}>
        <option value="">Any</option>
        {values.map((v) => (
          <option key={v} value={v}>
            {v.toLocaleString('en')}
          </option>
        ))}
      </select>
    </fieldset>
  );
}

function Chips(props: { legend: string; values: string[]; selected: string[]; label(v: string): string; onChange(next: string[]): void }) {
  return (
    <fieldset className="chips">
      <legend>{props.legend}</legend>
      {props.values.map((v) => {
        const on = props.selected.includes(v);
        return (
          <label key={v} className={`chip chip-${v}${on ? ' on' : ''}`}>
            <input
              type="checkbox"
              checked={on}
              onChange={() => props.onChange(on ? props.selected.filter((s) => s !== v) : [...props.selected, v])}
            />
            {props.label(v)}
          </label>
        );
      })}
    </fieldset>
  );
}

export function CardBrowser({ cards, onOpen, actions, restrict, toolbar, label = 'Card browser' }: CardBrowserProps) {
  const [filters, setFilters] = useState<CardFilters>(NO_FILTERS);
  const [shown, setShown] = useState(PAGE);
  // On a phone held sideways the filters beside the search fold away until asked for.
  const [filtersOpen, setFiltersOpen] = useState(false);
  const options = useMemo(() => filterOptions(cards), [cards]);
  const sets = useMemo(() => SETS.filter((s) => cards.some((c) => c.setId === s.id)), [cards]);
  const releasedOptions = useMemo(
    () =>
      SETS_BY_RELEASE.filter((s) => sets.includes(s)).map((s) => (
        <option key={s.id} value={s.id}>
          {s.code}
        </option>
      )),
    [sets],
  );
  const pool = useMemo(() => (restrict ? cards.filter(restrict) : cards), [cards, restrict]);
  const results = useMemo(() => filterCards(pool, filters), [pool, filters]);

  const set = <K extends keyof CardFilters>(key: K, value: CardFilters[K]) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setShown(PAGE);
  };
  const filtered = JSON.stringify(filters) !== JSON.stringify(NO_FILTERS);
  const inUse = (Object.keys(NO_FILTERS) as (keyof CardFilters)[]).filter(
    (key) => key !== 'text' && JSON.stringify(filters[key]) !== JSON.stringify(NO_FILTERS[key]),
  ).length;

  return (
    <section className="browser" aria-label={label}>
      {toolbar}
      <div className={filtersOpen ? 'filters' : 'filters folded'}>
        <div className="filter-bar">
          <input
            type="search"
            className="search"
            placeholder="Search name, number, type or text"
            aria-label="Search cards"
            value={filters.text}
            onChange={(e) => set('text', e.target.value)}
          />
          <button type="button" className="filters-toggle" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)}>
            Filters{inUse ? ` (${inUse})` : ''}
          </button>
        </div>
        <Chips legend="Colour" values={COLOR_ORDER.filter((c) => options.colors.includes(c))} selected={filters.colors} label={capitalise} onChange={(v) => set('colors', v)} />
        <Chips legend="Card type" values={CARD_TYPES} selected={filters.cardTypes} label={(t) => TYPE_LABELS[t] ?? t} onChange={(v) => set('cardTypes', v)} />
        <div className="filter-grid">
          <label>
            Set
            <select value={filters.setId} onChange={(e) => set('setId', e.target.value)}>
              <option value="">Any set</option>
              {sets.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code === s.id ? s.name : `${s.code} ${setTitle(s.name)}`}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="range released">
            <legend>Released</legend>
            <select aria-label="Released from" value={filters.releasedFrom} onChange={(e) => set('releasedFrom', e.target.value)}>
              <option value="">Any</option>
              {releasedOptions}
            </select>
            <span aria-hidden="true">to</span>
            <select aria-label="Released to" value={filters.releasedTo} onChange={(e) => set('releasedTo', e.target.value)}>
              <option value="">Any</option>
              {releasedOptions}
            </select>
          </fieldset>
          <RangeSelect label="Cost" values={options.costs} range={filters.cost} onChange={(r) => set('cost', r)} />
          <RangeSelect label="Power" values={options.powers} range={filters.power} onChange={(r) => set('power', r)} />
          <label>
            Counter
            <select value={filters.counter} onChange={(e) => set('counter', e.target.value)}>
              <option value="">Any</option>
              <option value="none">No counter</option>
              {options.counters
                .filter((c) => c > 0)
                .map((c) => (
                  <option key={c} value={c}>
                    +{c.toLocaleString('en')}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Attribute
            <select value={filters.attribute} onChange={(e) => set('attribute', e.target.value)}>
              <option value="">Any</option>
              {options.attributes.map((a) => (
                <option key={a} value={a}>
                  {attributeLabel(a)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Types
            <input list="trait-list" value={filters.trait} placeholder="e.g. Straw Hat Crew" onChange={(e) => set('trait', e.target.value)} />
            <datalist id="trait-list">
              {options.traits.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
          </label>
          <label>
            Rarity
            <select value={filters.rarity} onChange={(e) => set('rarity', e.target.value)}>
              <option value="">Any</option>
              {options.rarities
                .filter((r) => r !== 'DON')
                .map((r) => (
                  <option key={r} value={r}>
                    {RARITY_LABELS[r] ?? r}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Block
            <select value={filters.block} onChange={(e) => set('block', e.target.value)}>
              <option value="">Any</option>
              {options.blocks.map((b) => (
                <option key={b} value={b}>
                  Block {b}
                </option>
              ))}
            </select>
          </label>
          <label>
            Standard
            <select value={filters.standard} onChange={(e) => set('standard', e.target.value)}>
              <option value="">Any</option>
              <option value="allowed">Allowed in Standard</option>
              <option value="not-allowed">Not allowed in Standard</option>
            </select>
          </label>
        </div>
        <div className="result-bar">
          <p role="status" data-testid="result-count">
            {results.length.toLocaleString('en')} {results.length === 1 ? 'card' : 'cards'}
          </p>
          {filtered && (
            <button type="button" className="link" onClick={() => (setFilters(NO_FILTERS), setShown(PAGE))}>
              Clear filters
            </button>
          )}
        </div>
      </div>
      <ul className="card-grid">
        {results.slice(0, shown).map((card) => (
          <li key={card.id} className="card-tile">
            <button type="button" className="card-open" onClick={() => onOpen(card)} aria-label={`${card.id} ${card.name}`}>
              <CardImage src={card.imageUrl} alt="" lazy width={120} height={168} />
              <span className="card-id">
                <SetCode code={card.setCode} /> <span className="card-number">{card.id}</span>
                {!allowedIn('standard', cardBlock(card), today()).allowed && <span className="tag">Not Standard</span>}
              </span>
              <span className="card-name">{card.name}</span>
            </button>
            {actions?.(card)}
          </li>
        ))}
      </ul>
      {results.length > shown && (
        <button type="button" className="more" onClick={() => setShown((n) => n + PAGE)}>
          Show more ({(results.length - shown).toLocaleString('en')} left)
        </button>
      )}
    </section>
  );
}
