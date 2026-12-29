import { HOUSES, SKY, VAN } from '../../races';
import { beach } from './beach';
import { family } from './family';
import { grandma } from './grandma';
import { sky } from './sky';
import type { Place } from './types';
import { van } from './van';

/** The picture of every place, in the order of HOUSES. */
export const PLACES: Place[] = [family, grandma, beach, van, sky];
/** How one speaks of a place. A house has rooms, the van and the sky have races. `it` stands inside a sentence; `gold` is what more gold cups make of it, there on its own page and here from outside. */
export const about = (h: number) => h === VAN ? { one: 'race', it: 'the van', won: 'You won every race in the van', gold: 'the van golden', here: 'the van golden', done: 'The van is golden' }
  : h === SKY ? { one: 'race', it: 'the sky', won: 'You won every race over the rooftops', gold: 'the sky golden', here: 'the sky golden', done: 'The sky is golden' }
  : { one: 'room', it: HOUSES[h].name, won: `You won every room in ${HOUSES[h].name}`, gold: `${HOUSES[h].name} a golden house`, here: 'this house golden', done: `${HOUSES[h].name} is golden` };
