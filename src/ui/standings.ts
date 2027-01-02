import './standings.css';
import { spec } from '../specs';
import { picture } from '../thumb';
import { clock } from './dom';

export interface Finisher { /** Its vehicle. */ id: string; name: string; color: string; time: number; me: boolean; /** Said in place of a time: a friend who is still on the way, or never got home. */ out?: string }
/** Everybody who raced, in the order they came home, each with a picture of the vehicle. The player's is shown as they made it; rivals drive theirs as it left the box, also one the player has changed. `out`: the player never got home. */
export const standings = (board: Finisher[], out = false) => `<ol class="r-board glass">${board.map((b, i) => `<li${b.me ? ' class="me"' : ''} style="--v:${b.color};--i:${i}"><b>${i + 1}</b><i>${picture(spec(b.id), b.me)}</i><span>${b.name}</span><span>${b.out || b.me && out ? `<small>${b.out ?? 'Not finished'}</small>` : i ? `+${(b.time - board[0].time).toFixed(2)}` : clock(b.time)}</span></li>`).join('')}</ol>`;
