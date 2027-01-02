/** What the browsers of friends and their room say to each other, as short pieces of JSON. Both sides read it from here. Kept free of anything a browser or a server alone has, so that the same file runs in both. */

/** Most friends in one room. */ export const SEATS = 4;
/** The letters of a code: no vowels, so that it never spells a word, and nothing that looks like something else. */ export const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; export const CODE = 5;
/** A code as somebody may have typed or pasted it, or nothing if it cannot be one. */
export const readCode = (s: string) => { const c = s.toUpperCase().replace(/[^A-Z]/g, ''); return c.length === CODE && [...c].every(l => LETTERS.includes(l)) ? c : undefined; };

/** wait: in the waiting room. load: everybody is getting the race ready. race: under way, or counting down to it. over: done, with the results up. */
export type Phase = 'wait' | 'load' | 'race' | 'over';
/** A vehicle and what it wears (custom/catalog.ts). */ export interface Ride { id: string; look: Record<string, string> }
/** What somebody has chosen for each kind of vehicle. All of them are told at once, so that another race never has to wait for an answer. */ export type Rides = Record<string, Ride>;
export interface Friend { id: number; name: string; rides: Rides; /** In the race that is on or just over, and from which place on the grid. */ grid?: number; /** Has the race ready. */ ready?: boolean; /** Race time at the line. */ home?: number; /** Raced and got home, but has left since. */ away?: boolean }
/** Everything there is to know about a room. Sent whole whenever any of it changes: it is small, and nobody can then miss a piece. */
export interface RoomState { code: string; /** Who starts the races: the one here longest. */ host: number; phase: Phase; /** Id of the race (races.ts). The host chooses it. */ race: string; /** The same for everybody in a race and new for every one: where its power-ups lie. */ seed: number; /** Counts the races, so that a late word about the last one is not taken for this one. */ round: number; /** Room clock at Go, in ms, once it is set. */ go?: number; friends: Friend[] }

/** A power-up at work, told to everybody in the race. use: it was let loose (`to`: whom a glue shot flies to). hit: it has reached `to`, whose own browser then does what it does; `side`: which way a knocked one goes, -1 or 1. */
export interface Deed { what: 'use' | 'hit'; power: string; to?: number; side?: number }

export type ToRoom =
  | { t: 'hi'; name: string; rides: Rides; /** For a new room only. */ race?: string } | { t: 'me'; name?: string; rides?: Rides } | { t: 'race'; race: string } | { t: 'ping'; at: number }
  | { t: 'start' } | { t: 'ready'; round: number } | { t: 'at'; s: number[] } | { t: 'home'; round: number; time: number } | ({ t: 'do' } & Deed);
export type FromRoom = { t: 'room'; you: number; room: RoomState } | { t: 'pong'; at: number; now: number } | { t: 'at'; id: number; s: number[] } | ({ t: 'do'; /** Who did it. */ id: number } & Deed) | { t: 'no'; why: 'none' | 'full' } | { t: 'where'; /** Address of the game for the others in the same house, if this one was opened under a name that only works on this computer. */ base: string };

/** Numbers in one word about where a car is, see remote.ts. */ export const WORD = 20;
/** Longest message that a room reads, in letters. */ export const LONGEST = 2400;
