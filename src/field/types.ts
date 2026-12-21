// The field: deck lists players published at recent tournaments, saved by
// scripts/fetch-field.ts from Limitless's public API. Pro guesses the other
// player's hidden cards from the lists for their Leader (src/bots/field.ts).

export interface FieldList {
  leader: string;
  event: { id: string; name: string; date: string; players: number };
  /** Final standing; null for a player who dropped before the end. */
  placing: number | null;
  /** Main deck: card number to copies, 50 in all. */
  cards: Record<string, number>;
}

export interface FieldMeta {
  source: string;
  /** The day the snapshot was read, as YYYY-MM-DD. */
  fetched: string;
  /** How many days of events it covers, counted back from fetched. */
  days: number;
  events: number;
  /** The most played Leaders, by players who chose them, lists published or not. */
  leaders: { leader: string; players: number }[];
}
