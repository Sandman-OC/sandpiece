// Choosing a game: the player's deck, the computer's deck and level, who
// goes first, and the seed that fixes every shuffle.
import { useId, useMemo, useState } from 'react';
import { catalog } from '../catalog/index.ts';
import { indexCards, loadDecks, MAIN_DECK_SIZE, mainCount, starterDecks, type Deck } from '../deck/index.ts';
import { standardLeaders } from '../engine/decks.ts';
import { LEVELS } from '../game/computer.ts';
import { deckTypes, type DeckType } from '../field/deck-types.ts';
import { fieldLeaders, FLEX_SHARE, MAX_SWAPS } from '../field/deal.ts';
import { fieldLists } from '../field/index.ts';
import { deckFor, READY_DECKS } from '../game/decks.ts';
import { guideHash } from '../guide/guide.ts';
import { catalogCard } from './cards.ts';
import type { DeckChoice, GameSettings } from '../game/protocol.ts';

export function randomSeed(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function defaultSettings(): GameSettings {
  return {
    seed: randomSeed(),
    player: { kind: 'ready', id: READY_DECKS[0]!.id },
    computer: { kind: 'ready', id: READY_DECKS[1]!.id },
    level: 'easy',
    order: 'first',
  };
}

/** A deck builder deck as a game deck, once it has a Leader and a full main deck. */
function listChoice(deck: Deck, prefix: string): DeckChoice | null {
  if (!deck.leader || mainCount(deck) !== MAIN_DECK_SIZE) return null;
  return {
    kind: 'list',
    id: `${prefix}:${deck.id}`,
    name: deck.name,
    leader: deck.leader,
    main: deck.main.flatMap((e) => Array.from({ length: e.count }, () => e.cardId)),
  };
}

/** Opens the guide for the player's deck; a deck built for a Leader is the one this seed deals. */
function openGuide(settings: GameSettings) {
  const deck = deckFor(settings.player, settings.seed.trim() || 'guide');
  const counts: Record<string, number> = {};
  for (const id of deck.main) counts[id] = (counts[id] ?? 0) + 1;
  location.hash = guideHash(deck.leader, counts);
}

function choiceValue(choice: DeckChoice): string {
  if (choice.kind === 'ready') return `ready:${choice.id}`;
  if (choice.kind === 'list') return choice.id;
  if (choice.kind === 'field') return 'field';
  return 'leader';
}

interface SetupProps {
  initial: GameSettings;
  onStart: (settings: GameSettings) => void;
  onCancel?: () => void;
}

export function Setup({ initial, onStart, onCancel }: SetupProps) {
  const [settings, setSettings] = useState<GameSettings>(initial);
  const update = (patch: Partial<GameSettings>) => setSettings((now) => ({ ...now, ...patch }));
  const id = useId();
  const lists = useMemo(() => {
    const index = indexCards(catalog);
    const starters = starterDecks(index).flatMap((d) => listChoice(d, 'starter') ?? []);
    const saved = loadDecks(localStorage).flatMap((d) => listChoice(d, 'saved') ?? []);
    return { starters, saved };
  }, []);
  return (
    <main className="play-setup">
      <h1>Play against the computer</h1>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onStart({ ...settings, seed: settings.seed.trim() || randomSeed() });
        }}
      >
        <DeckPicker label="Your deck" value={settings.player} lists={lists} onChange={(player) => update({ player })} />
        <p className="guide-link">
          <button type="button" onClick={() => openGuide(settings)}>
            Guide to your deck
          </button>
        </p>
        <DeckPicker
          label="The computer's deck"
          value={settings.computer}
          lists={lists}
          tournament
          onChange={(computer) => update({ computer })}
        />
        <p className="help">Saved decks from the deck builder appear once they have a Leader and 50 cards.</p>
        <label className="field-row">
          <span>Computer level</span>
          <select value={settings.level} onChange={(e) => update({ level: e.target.value as GameSettings['level'] })}>
            {LEVELS.map((level) => (
              <option key={level.id} value={level.id}>
                {level.name}: {level.description}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="field-row">
          <legend>You go</legend>
          {(['first', 'second'] as const).map((order) => (
            <label key={order} className="radio">
              <input
                type="radio"
                name={`${id}-order`}
                value={order}
                checked={settings.order === order}
                onChange={() => update({ order })}
              />
              {order === 'first' ? 'First' : 'Second'}
            </label>
          ))}
        </fieldset>
        <label className="field-row suggest-row">
          <span>Suggestions</span>
          <span className="suggest-input">
            <input
              type="checkbox"
              role="switch"
              checked={!!settings.suggestions}
              onChange={(e) => update({ suggestions: e.target.checked })}
              aria-describedby={`${id}-suggest-help`}
            />
            Show the plays Sandpiece's Pro would make
          </span>
        </label>
        <p className="help" id={`${id}-suggest-help`}>
          Beside the board on each of your turns and prompts: the computer's likely deck type and your top 3 plays from Pro's
          search of your own view. The search runs on this device's spare processors while you think.
        </p>
        <label className="field-row">
          <span>Seed</span>
          <span className="seed-input">
            <input
              className="mono"
              value={settings.seed}
              onChange={(e) => update({ seed: e.target.value })}
              aria-describedby={`${id}-seed-help`}
            />
            <button type="button" onClick={() => update({ seed: randomSeed() })}>
              New seed
            </button>
          </span>
        </label>
        <p className="help" id={`${id}-seed-help`}>
          The same seed, decks and moves replay the same game.
        </p>
        <div className="setup-buttons">
          <button type="submit" className="primary">
            Start game
          </button>
          {onCancel && (
            <button type="button" onClick={onCancel}>
              Back to the game
            </button>
          )}
        </div>
      </form>
    </main>
  );
}

interface DeckPickerProps {
  label: string;
  value: DeckChoice;
  lists: { starters: DeckChoice[]; saved: DeckChoice[] };
  /** Offers a Leader's tournament lists, dealt one a game; the computer's deck only. */
  tournament?: boolean;
  onChange: (choice: DeckChoice) => void;
}

function DeckPicker({ label, value, lists, tournament = false, onChange }: DeckPickerProps) {
  const id = useId();
  const leaders = useMemo(
    () =>
      standardLeaders()
        .map((c) => ({ id: c.id, name: `${c.i18n.en.name} (${c.id})` }))
        .sort((a, b) => a.id.localeCompare(b.id)),
    [],
  );
  // A saved deck since deleted still shows under its own name.
  const saved = value.kind === 'list' && ![...lists.starters, ...lists.saved].some((d) => choiceValue(d) === value.id)
    ? [...lists.saved, value]
    : lists.saved;
  const listName = (choice: DeckChoice) => (choice.kind === 'list' ? choice.name : '');
  return (
    <div className="field-row">
      <label>
        <span>{label}</span>
        <select
          value={choiceValue(value)}
          onChange={(e) => {
            const v = e.target.value;
            const list = [...lists.starters, ...saved].find((d) => choiceValue(d) === v);
            if (list) onChange(list);
            else if (v.startsWith('ready:')) onChange({ kind: 'ready', id: v.slice('ready:'.length) });
            else if (v === 'field') onChange({ kind: 'field', leaderId: fieldLeaders()[0]!.leader, variants: 'real' });
            else onChange({ kind: 'leader', leaderId: value.kind === 'leader' ? value.leaderId : leaders[0]!.id });
          }}
        >
          <optgroup label="Ready-made decks">
            {READY_DECKS.map((deck) => (
              <option key={deck.id} value={`ready:${deck.id}`}>
                {deck.name}
              </option>
            ))}
          </optgroup>
          {lists.starters.length > 0 && (
            <optgroup label="Starter decks">
              {lists.starters.map((deck) => (
                <option key={choiceValue(deck)} value={choiceValue(deck)}>
                  {listName(deck)}
                </option>
              ))}
            </optgroup>
          )}
          {saved.length > 0 && (
            <optgroup label="Your saved decks">
              {saved.map((deck) => (
                <option key={choiceValue(deck)} value={choiceValue(deck)}>
                  {listName(deck)}
                </option>
              ))}
            </optgroup>
          )}
          {tournament && (
            <optgroup label="Tournament lists">
              <option value="field">Tournament lists for a Leader…</option>
            </optgroup>
          )}
          <optgroup label="Other">
            <option value="leader">A deck built for any Leader…</option>
          </optgroup>
        </select>
      </label>
      {value.kind === 'field' && <FieldPicker value={value} name={id} onChange={onChange} />}
      {value.kind === 'leader' && (
        <label className="sub-field">
          <span>Leader</span>
          <select value={value.leaderId} onChange={(e) => onChange({ kind: 'leader', leaderId: e.target.value })}>
            {leaders.map((leader) => (
              <option key={leader.id} value={leader.id}>
                {leader.name}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}

type FieldDeck = Extract<DeckChoice, { kind: 'field' }>;

const cardName = (cardId: string) => catalogCard(cardId)?.name ?? cardId;

/** The Leader whose tournament lists the computer is dealt, one of its deck types, and whether its flex cards are swapped. */
function FieldPicker({ value, name, onChange }: { value: FieldDeck; name: string; onChange: (choice: DeckChoice) => void }) {
  const leaders = useMemo(() => fieldLeaders(), []);
  const types = useMemo(() => deckTypes(fieldLists.filter((l) => l.leader === value.leaderId)), [value.leaderId]);
  const typeName = (type: DeckType) =>
    `${type.lists.length} list${type.lists.length === 1 ? '' : 's'}` +
    (type.marks.length ? `: more ${type.marks.map((m) => cardName(m.cardId)).join(' and ')}` : '');
  return (
    <>
      <label className="sub-field">
        <span>Leader</span>
        <select value={value.leaderId} onChange={(e) => onChange({ kind: 'field', leaderId: e.target.value, variants: value.variants })}>
          {leaders.map((l) => (
            <option key={l.leader} value={l.leader}>
              {cardName(l.leader)} ({l.leader}), {l.lists} list{l.lists === 1 ? '' : 's'}
            </option>
          ))}
        </select>
      </label>
      {types.length > 1 && (
        <label className="sub-field">
          <span>Deck type</span>
          <select
            value={value.type ?? ''}
            onChange={(e) => {
              const { type: _type, ...rest } = value;
              onChange(e.target.value === '' ? rest : { ...rest, type: Number(e.target.value) });
            }}
          >
            <option value="">Any deck type</option>
            {types.map((type, i) => (
              <option key={i} value={i}>
                {typeName(type)}
              </option>
            ))}
          </select>
        </label>
      )}
      <fieldset className="sub-field variants">
        <legend>Each game</legend>
        <label className="radio">
          <input
            type="radio"
            name={`${name}-variants`}
            checked={value.variants === 'real'}
            onChange={() => onChange({ ...value, variants: 'real' })}
          />
          A real list, as played
        </label>
        <label className="radio">
          <input
            type="radio"
            name={`${name}-variants`}
            checked={value.variants === 'flex'}
            onChange={() => onChange({ ...value, variants: 'flex' })}
          />
          A real list with 2 to {MAX_SWAPS} flex cards swapped
        </label>
      </fieldset>
      <p className="help">
        Each game deals one of these lists from the seed. Flex cards are cards fewer than {Math.round(FLEX_SHARE * 100)}% of the
        Leader's lists run; each is swapped for a card its other lists run, or lists of its colours for a Leader with one
        list. The list is named when the game is over.
      </p>
    </>
  );
}
