// What scripts/fetch-official.ts keeps from the official card list.

export interface OfficialEntry {
  /** The printing's id as the official list writes it: OP01-001, OP01-001_p1, OP02-008_r1. */
  id: string;
  /** The block icon printed on it: "1" to "5", or "X"; null when the list shows none. */
  block: string | null;
}

export interface OfficialCardList {
  fetchedAt: string;
  /** Entries by the official card list's series number. */
  series: Record<number, OfficialEntry[]>;
}
