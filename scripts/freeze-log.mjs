import { appendFile } from 'node:fs/promises';

/** Dev server only: src/freezeLog.ts reports freezes here, one line each, into freeze-log.txt. */
export const freezeLog = {
  name: 'freeze-log',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/__freeze', (req, res) => {
      let body = '';
      req.on('data', (c) => { if (body.length < 5000) body += c; });
      req.on('end', () => {
        const line = body.slice(0, 5000).replace(/[\r\n]+/g, ' ');
        appendFile('freeze-log.txt', `${line}\n`).catch(() => null).finally(() => res.end());
      });
    });
  },
};
