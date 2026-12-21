// Reads every printing on an official English card list series page
// (en.onepiece-cardgame.com/cardlist/?series=N) with its printed data and
// text. scripts/fetch-official.ts saves what it reads to
// .cache/official-cards.json, never committed: the text is Bandai's.

export const OFFICIAL_SITE = 'https://en.onepiece-cardgame.com';

export interface OfficialCard {
  /** The printing's id as the site writes it: OP18-001, OP18-001_p1. */
  id: string;
  /** The card the printing belongs to: OP18-001. */
  cardId: string;
  name: string;
  rarity: string;
  /** LEADER, CHARACTER, EVENT or STAGE. */
  category: string;
  cost: number | null;
  life: number | null;
  power: number | null;
  counter: number | null;
  /** As printed, e.g. ["Blue", "Black"]. */
  colors: string[];
  /** As printed, e.g. ["Slash", "Strike"]; "?" for a hidden attribute. */
  attributes: string[];
  /** The card's types, e.g. ["The Seven Warlords of the Sea", "Baroque Works"]. */
  types: string[];
  /** Effect text, lines joined with "\n"; null when the card has none. */
  effect: string | null;
  /** The [Trigger] text, starting with "[Trigger]"; null when none. */
  trigger: string | null;
  /** The printing's image on the official site. */
  imageUrl: string;
  /** The product the printing was obtained from. */
  obtainedFrom: string;
}

export interface OfficialCards {
  fetchedAt: string;
  /** Every printing read, by series number. */
  series: Record<number, OfficialCard[]>;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decode(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, name: string) => {
      if (name.startsWith('#x') || name.startsWith('#X')) return String.fromCodePoint(parseInt(name.slice(2), 16));
      if (name.startsWith('#')) return String.fromCodePoint(Number(name.slice(1)));
      return ENTITIES[name.toLowerCase()] ?? whole;
    })
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .trim();
}

/** The value after a field's heading, e.g. `<div class="power"><h3>Power</h3>5000</div>`. */
function field(chunk: string, name: string): string | null {
  const match = new RegExp(`<div class="${name}"><h3>[\\s\\S]*?</h3>([\\s\\S]*?)</div>`).exec(chunk);
  return match ? decode(match[1]!) : null;
}

function number(value: string | null): number | null {
  if (value === null || !/^\d+$/.test(value)) return null;
  return Number(value);
}

function list(value: string | null): string[] {
  if (value === null || value === '' || value === '-') return [];
  return value.split('/').map((part) => part.trim()).filter(Boolean);
}

function textOrNull(value: string | null): string | null {
  return value === null || value === '' || value === '-' ? null : value;
}

export function parseCardEntries(html: string): OfficialCard[] {
  const cards: OfficialCard[] = [];
  for (const chunk of html.split('<dl class="modalCol" id="').slice(1)) {
    const id = chunk.slice(0, chunk.indexOf('"'));
    const info = [...chunk.matchAll(/<span>([^<]*)<\/span>/g)].map((m) => decode(m[1]!));
    const costHeading = /<div class="cost"><h3>([^<]*)<\/h3>/.exec(chunk)?.[1] ?? 'Cost';
    const costText = field(chunk, 'cost');
    const costValue = number(costText);
    const attributeAlt = /<div class="attrIcon"><img[^>]*alt="([^"]*)"/.exec(chunk)?.[1];
    const image = /data-src="\.\.\/images\/cardlist\/card\/([^"?]+)/.exec(chunk)?.[1] ?? `${id}.png`;
    cards.push({
      id,
      cardId: id.replace(/_.*$/, ''),
      name: decode(/<div class="cardName">([\s\S]*?)<\/div>/.exec(chunk)?.[1] ?? ''),
      rarity: info[1] ?? '',
      category: info[2] ?? '',
      // The list prints "-" for a cost of 0 (OP12-016, EB05-040: the card shows 0).
      cost: costHeading === 'Life' ? null : costText === '-' ? 0 : costValue,
      life: costHeading === 'Life' ? costValue : null,
      // Likewise "-" for a Character's power of 0 (EB05-011); Events and Stages have none.
      power: info[2] === 'CHARACTER' && field(chunk, 'power') === '-' ? 0 : number(field(chunk, 'power')),
      counter: number(field(chunk, 'counter')),
      colors: list(field(chunk, 'color')),
      attributes: list(attributeAlt === undefined ? null : decode(attributeAlt)),
      types: list(field(chunk, 'feature')),
      effect: textOrNull(field(chunk, 'text')),
      trigger: textOrNull(field(chunk, 'trigger')),
      imageUrl: `${OFFICIAL_SITE}/images/cardlist/card/${image}`,
      obtainedFrom: decode(/<div class="getInfo"><h3>[^<]*<\/h3>([^<]*)/.exec(chunk)?.[1] ?? ''),
    });
  }
  return cards;
}
