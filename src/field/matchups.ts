// Leader-against-Leader match results at the snapshot's events, written by
// scripts/fetch-field.ts to matchups.json beside this file.
import type { FieldMatchups } from './types.ts';
import matchups from './matchups.json' with { type: 'json' };

export const fieldMatchups: FieldMatchups = matchups as FieldMatchups;
