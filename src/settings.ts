import { read, store } from './store';

/** Choices made on the settings sheet. Volumes run from 0 to 1. */
export interface Settings { music: number; effects: number; /** Camera shake and speed blur. */ shake: boolean; /** Coaching prompts during races. */ hints: boolean; }
const DEFAULTS: Settings = { music: .8, effects: 1, shake: true, hints: true };
export const settings: Settings = { ...DEFAULTS, ...read<Partial<Settings>>('settings', {}) };
const heard = new Set<(s: Settings) => void>();
export function change(part: Partial<Settings>) { Object.assign(settings, part); store.set('settings', JSON.stringify(settings)); heard.forEach(f => f(settings)); }
export function onSettings(f: (s: Settings) => void) { heard.add(f); return () => { heard.delete(f); }; }
