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

/** Two Leaders' record against each other; wins and losses are the first Leader's. */
export interface PairResult {
  /** Sorted, so each pair appears once. */
  leaders: [string, string];
  wins: number;
  losses: number;
  ties: number;
  doubleLosses: number;
}

/**
 * Leader-against-Leader match results at the snapshot's events
 * (src/field/matchups.json): counts only, no players.
 */
export interface FieldMatchups {
  source: string;
  /** The snapshot's window, as in meta.json: events of `days` days back from `fetched`. */
  fetched: string;
  days: number;
  /** Events whose pairings were read. */
  events: number;
  /** Matches counted, mirrors included; byes are not matches. */
  matches: number;
  /** Matches left out: a player with no Leader in the standings, or no result. */
  unknown: number;
  pairs: PairResult[];
  /** Matches between two players of the same Leader. */
  mirrors: { leader: string; matches: number; ties: number; doubleLosses: number }[];
}
