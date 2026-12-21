// Starter decks the deck builder offers ready-made, one list a file so no
// file names a whole set of cards. Only products whose exact copies a public
// list gives are here; the others have no verified list yet.
import st01 from './st01.ts';
import st02 from './st02.ts';
import st03 from './st03.ts';
import st04 from './st04.ts';
import st05 from './st05.ts';
import st15 from './st15.ts';
import st16 from './st16.ts';
import st17 from './st17.ts';
import st18 from './st18.ts';
import st19 from './st19.ts';
import st20 from './st20.ts';
import st21 from './st21.ts';
import st22 from './st22.ts';
import st30 from './st30.ts';

export interface StarterList {
  /** TCG Engines' set id of the product, e.g. ST01. */
  setId: string;
  list: string;
}

export const STARTER_LISTS: readonly StarterList[] = [
  { setId: 'ST01', list: st01 },
  { setId: 'ST02', list: st02 },
  { setId: 'ST03', list: st03 },
  { setId: 'ST04', list: st04 },
  { setId: 'ST05', list: st05 },
  { setId: 'ST15', list: st15 },
  { setId: 'ST16', list: st16 },
  { setId: 'ST17', list: st17 },
  { setId: 'ST18', list: st18 },
  { setId: 'ST19', list: st19 },
  { setId: 'ST20', list: st20 },
  { setId: 'ST21', list: st21 },
  { setId: 'ST22', list: st22 },
  { setId: 'ST30', list: st30 },
];
