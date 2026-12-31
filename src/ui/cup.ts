import './cup.css';
import type { Cup } from '../progress';

export const METAL = ['', 'bronze', 'silver', 'gold'] as const;
/** "Gold cup", "Silver cup", "Bronze cup". */
export const cupName = (c: Cup) => c ? `${METAL[c][0].toUpperCase()}${METAL[c].slice(1)} cup` : 'No cup yet';
/** One cup in its metal, as big as the lettering round it; an empty place for 0. Say in words beside it, or in a label, which it is. */
export const cupIcon = (c: Cup, extra = '') => `<svg class="cup c${c}${extra}" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M5 1.500h14v2.300h4V8a5.600 5.600 0 0 1-5.200 5.500 6.900 6.900 0 0 1-4 2.700v2.300h3.700v4H6.500v-4h3.700v-2.300a6.900 6.900 0 0 1-4-2.700A5.600 5.600 0 0 1 1 8V3.800h4zM3.300 6v2A3.200 3.200 0 0 0 5.200 11V6zm15.500 0v5a3.200 3.200 0 0 0 1.900-3V6z"/><path class="lo" d="M15.600 3.800H19V9c0 2-.5 3.500-1.200 4.500a6.900 6.900 0 0 1-4 2.700v2.300h3.700v4h-3.700v-6.300c1.200-1.300 1.800-3.700 1.800-6.700z"/><path class="hi" d="M5 1.500h14v2.300H5zM6.700 5.200h2.500v4.300c0 1.700.3 3 .9 4.100-2.200-.7-3.400-2.300-3.400-5z"/></svg>`;
const file = (c: Cup) => `${import.meta.env.BASE_URL}trophy/${METAL[c]}.webp`;
/** The same cup as a real one, for where it is big: a picture made by tools/blender/trophy.py. */
export const trophy = (c: Cup) => `<img class="trophy" src="${file(c)}" width="640" height="640" alt="" draggable="false">`;
/** Fetches that picture ahead of time. */
export const warmTrophy = (c: Cup) => { if (c) new Image().src = file(c); };
/** A cup for every room of a house. */
export const cupRow = (l: Cup[]) => `<span class="cups" aria-hidden="true">${l.map(c => cupIcon(c)).join('')}</span>`;
