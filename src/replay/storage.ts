// The replays kept in this browser: one local storage entry per game, saved
// after every move so a closed tab still leaves its game, unfinished.
// Sandpiece keeps every game, the newest 50 and any starred beyond them.
import { parseRecord, type GameRecord } from './record.ts';

const PREFIX = 'sandpiece:replay:';
/** How many unstarred replays are kept; a game about 8 KB, so about 400 KB. */
export const KEPT = 50;

/** Newest first. */
function byNewest(a: GameRecord, b: GameRecord): number {
  return b.startedAt.localeCompare(a.startedAt) || b.id.localeCompare(a.id);
}

/** The replays to let go: every unstarred one past the newest KEPT unstarred. */
export function overflow(records: readonly GameRecord[], kept = KEPT): GameRecord[] {
  return records
    .filter((r) => !r.starred)
    .sort(byNewest)
    .slice(kept);
}

export function listReplays(storage: Storage = localStorage): GameRecord[] {
  const records: GameRecord[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith(PREFIX)) continue;
    try {
      records.push(parseRecord(storage.getItem(key) ?? ''));
    } catch {
      // An entry that does not read as a replay is not listed.
    }
  }
  return records.sort(byNewest);
}

export function getReplay(id: string, storage: Storage = localStorage): GameRecord | null {
  const text = storage.getItem(PREFIX + id);
  if (text === null) return null;
  try {
    return parseRecord(text);
  } catch {
    return null;
  }
}

/**
 * Saves a replay, keeping its star if it has one, then lets go of the
 * overflow. When the browser's storage is full, the oldest unstarred replays
 * go first, one at a time, until it fits.
 */
export function saveReplay(record: GameRecord, storage: Storage = localStorage): void {
  const starred = getReplay(record.id, storage)?.starred ?? record.starred ?? false;
  const text = JSON.stringify({ ...record, starred });
  for (;;) {
    try {
      storage.setItem(PREFIX + record.id, text);
      break;
    } catch (error) {
      const oldest = overflow(listReplays(storage), 0)
        .filter((r) => r.id !== record.id)
        .at(-1);
      if (!oldest) throw error;
      storage.removeItem(PREFIX + oldest.id);
    }
  }
  for (const old of overflow(listReplays(storage))) storage.removeItem(PREFIX + old.id);
}

export function deleteReplay(id: string, storage: Storage = localStorage): void {
  storage.removeItem(PREFIX + id);
}

export function starReplay(id: string, starred: boolean, storage: Storage = localStorage): void {
  const record = getReplay(id, storage);
  // An unstarred replay past the newest 50 stays in the list until the next game is saved.
  if (record) storage.setItem(PREFIX + id, JSON.stringify({ ...record, starred }));
}
