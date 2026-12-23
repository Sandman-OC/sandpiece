// Code that scripts/engine-patches.mjs splices into TCG Engines' own files,
// kept here so it reads, type-checks and tests like the rest of Sandpiece.
// The engine imports it by the name @sandpiece/engine-fixes.
import { current, isDraft, type Draft } from 'immer';

/**
 * A plain copy of an Immer draft, or the value itself when it is not one.
 * Unchanged parts of the copy are the frozen objects the draft started from.
 */
export function plainInputs<T>(value: T): T {
  return isDraft(value) ? (current(value as Draft<T>) as T) : value;
}

const keptJson = new WeakMap<object, string>();

/** A plain object or array, which JSON.stringify writes out field by field. */
function plainData(value: object): boolean {
  const prototype: unknown = Object.getPrototypeOf(value);
  if (Array.isArray(value)) return prototype === Array.prototype && !('toJSON' in value);
  return (prototype === Object.prototype || prototype === null) && !('toJSON' in value);
}

function deeplyFrozen(value: object): boolean {
  if (!Object.isFrozen(value) || !plainData(value)) return false;
  for (const child of Object.values(value)) {
    if (child !== null && typeof child === 'object' && !deeplyFrozen(child)) return false;
  }
  return true;
}

const skippedInObjects = (value: unknown) =>
  value === undefined || typeof value === 'function' || typeof value === 'symbol';

/**
 * The same text JSON.stringify gives for game state, which is plain JSON
 * data. A plain subtree frozen all the way down can never change, so its
 * text is kept and reused: within one command the engine fingerprints the
 * game for every cost it reads, and between writes nearly every card is
 * still the frozen object the command started from. Anything that is not a
 * plain object or array is left to JSON.stringify itself.
 */
export function fingerprintJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  const kept = keptJson.get(value);
  if (kept !== undefined) return kept;
  if (!plainData(value)) return JSON.stringify(value);
  if (deeplyFrozen(value)) {
    const json = JSON.stringify(value);
    keptJson.set(value, json);
    return json;
  }
  if (Array.isArray(value)) {
    const items: string[] = [];
    for (let index = 0; index < value.length; index++) {
      const item: unknown = value[index];
      items.push(skippedInObjects(item) ? 'null' : fingerprintJson(item));
    }
    return `[${items.join(',')}]`;
  }
  const fields: string[] = [];
  for (const key of Object.keys(value)) {
    const field: unknown = (value as Record<string, unknown>)[key];
    if (!skippedInObjects(field)) fields.push(`${JSON.stringify(key)}:${fingerprintJson(field)}`);
  }
  return `{${fields.join(',')}}`;
}
