import { defineConfig } from 'vite';
// @ts-expect-error plain JavaScript
import { friends } from './server/rooms.mjs';

/** The game needs nothing special; this only adds the rooms for playing with friends to the local servers. */
export default defineConfig({ plugins: [friends()] });
