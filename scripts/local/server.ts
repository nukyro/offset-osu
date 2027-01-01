import { createServer } from 'node:http';
import { readFileSync, readdirSync, createReadStream, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { extname, join } from 'node:path';
import { respond } from '../../lib/api';
import { localDatabase } from './sqlite';

const base = fileURLToPath(new URL('.', import.meta.url));
const web = join(base, 'web');
const mime: Record<string, string> = {
  '.css': 'text/css;charset=UTF-8',
  '.js': 'text/javascript;charset=UTF-8',
  '.html': 'text/html;charset=UTF-8',
  '.json': 'application/json;charset=UTF-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};
const files = new Map<string, string>();
for (const file of readdirSync(web, { recursive: true, encoding: 'utf8' })) {
  if (mime[extname(file)]) files.set('/' + file.replaceAll('\\', '/'), join(web, file));
}
const bind = '127.0.0.1';
const arg = process.argv.find((a) => a.startsWith('--port='));
const port = arg ? Number(arg.slice(7)) : 5268;
const currentArchive = join(base, 'offset.sqlite');
const legacyArchive = join(base, 'kuro.sqlite');
const archive = !existsSync(currentArchive) && existsSync(legacyArchive) ? legacyArchive : currentArchive;
const database = localDatabase(
  process.argv.includes('--memory') ? ':memory:' : archive,
  readFileSync(join(base, 'schema.sql'), 'utf8'),
);
const server = createServer(async (req, res) => {
  try {
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw Error('address unavailable');
    const host = bind + ':' + addr.port;
    if (
      req.headers.host !== host ||
      req.method !== 'GET' ||
      !req.url?.startsWith('/') ||
      req.url.startsWith('//')
    ) {
      res.writeHead(403).end();
      return;
    }
    const url = new URL(req.url, 'http://' + host);
    if (url.host !== host) {
      res.writeHead(403).end();
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; object-src 'none'; frame-ancestors 'none'; img-src 'self' https://assets.ppy.sh https://a.ppy.sh https://a.osu.ppy.sh data:; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'self'",
    );
    if (url.pathname === '/api/data') {
      if (req.headers['sec-fetch-site'] === 'cross-site') {
        res.writeHead(403).end();
        return;
      }
      const out = await respond(new Request(url), database.db);
      res.writeHead(out.status, Object.fromEntries(out.headers)).end(await out.text());
      return;
    }
    const asset = files.get(url.pathname === '/' ? '/index.html' : url.pathname);
    if (!asset) {
      res.writeHead(404).end();
      return;
    }
    res.setHeader('Content-Type', mime[extname(asset)]);
    res.setHeader('Cache-Control', 'no-cache');
    createReadStream(asset)
      .on('error', () => res.destroy())
      .pipe(res);
  } catch {
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }
});
server.on('error', (e: NodeJS.ErrnoException) => {
  if (!arg && e.code === 'EADDRINUSE') {
    server.listen(0, bind);
    return;
  }
  console.error('Cannot start the local server.', e.message);
  process.exitCode = 1;
});
server.on('listening', () => {
  const addr = server.address();
  if (!addr || typeof addr === 'string') return;
  const url = 'http://' + bind + ':' + addr.port + '/';
  console.log('offset!   ' + url + '\nPress Ctrl+C to stop.');
  if (process.argv.includes('--open') && process.platform === 'win32') {
    execFile('rundll32.exe', ['url.dll,FileProtocolHandler', url], { windowsHide: true }, (err) => {
      if (err) console.log('Open the URL in your browser.');
    });
  }
});
server.listen(port, bind);
process.once('SIGINT', () => {
  server.close(() => {
    database.close();
    process.exit(0);
  });
  server.closeAllConnections();
});
