import { defineConfig } from 'vite';
// @ts-expect-error plain JavaScript, no types
import { freezeLog } from './scripts/freeze-log.mjs';

export default defineConfig({
  base: './',
  server: { host: true, port: 5173, watch: { ignored: ['**/freeze-log.txt'] } },
  plugins: [freezeLog],
});
