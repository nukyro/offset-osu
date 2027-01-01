import { build } from 'esbuild';
import { mkdirSync, cpSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const folder = 'outputs/Offset',
  web = join(folder, 'web');
mkdirSync(web, { recursive: true });
cpSync('public', web, { recursive: true });
cpSync('node_modules/flag-icons/flags/4x3', join(web, 'flags'), { recursive: true });
cpSync('node_modules/flag-icons/LICENSE', join(web, 'flags', 'LICENSE.txt'));
cpSync('app/index.html', join(web, 'index.html'));
await build({
  entryPoints: ['app/main.tsx'],
  outfile: join(web, 'app.js'),
  external: ['/fonts/*', '/menu.webp'],
  bundle: true,
  minify: true,
  legalComments: 'eof',
  jsx: 'automatic',
  target: ['chrome104', 'safari16', 'firefox110'],
  define: { 'process.env.NODE_ENV': '"production"' },
});
await build({
  entryPoints: ['scripts/local/server.ts'],
  platform: 'node',
  target: 'node24',
  bundle: true,
  format: 'esm',
  outfile: join(folder, 'server.mjs'),
});
cpSync('drizzle/0000_busy_crystal.sql', join(folder, 'schema.sql'));
const licenses = ['react', 'react-dom', 'scheduler', 'lucide-react'].map(
  (pkg) => pkg + '\n\n' + readFileSync(join('node_modules', pkg, 'LICENSE'), 'utf8'),
);
writeFileSync(join(folder, 'LICENSES.txt'), licenses.join('\n\n'));
writeFileSync(
  join(folder, 'Start-Offset.cmd'),
  [
    '@echo off',
    'cd /d "%~dp0"',
    'set "NODE=node"',
    'if exist "%~dp0node.exe" set "NODE=%~dp0node.exe"',
    '"%NODE%" --use-system-ca --disable-warning=ExperimentalWarning server.mjs --open',
    'if errorlevel 1 pause',
    '',
  ].join('\r\n'),
);
writeFileSync(
  join(folder, 'Offset.txt'),
  [
    'offset! — osu! player stats',
    'Extract the whole archive, then run Start-Offset.cmd. Keep the server window open.',
    'Select EN in the header. Press / to find a player. Press Ctrl+C in the server window to stop.',
    'Live scores need an internet connection. Browser favorites stay on this device.',
    'The local player archive is stored in offset.sqlite alongside the app.',
    '',
    'offset! — статистика osu!',
    '',
    'Распакуй архив полностью и запусти Start-Offset.cmd. Откроется локальная страница в браузере.',
    'Оставь окно открытым во время работы. Нажми Ctrl+C, чтобы остановить сервер.',
    'Для поиска и свежих результатов нужен интернет. Нажми /, введи ник или ID и нажми Enter.',
    'Избранное хранится в браузере, данные открытых профилей и результаты — в файле offset.sqlite рядом с программой.',
    'Если перенесёшь папку на другой компьютер, этот файл перенесёт локальный архив.',
    'Для переноса данных из старой версии положи kuro.sqlite рядом с программой до первого запуска.',
    'Вариант без встроенного node.exe требует Node.js 24. Команда запуска на других системах — node server.mjs.',
    'Данные и методика доступны внизу сайта.',
  ].join('\r\n'),
);
cpSync(join(folder, 'LICENSES.txt'), join(web, 'LICENSES.txt'));
console.log('Built offset! in ' + folder);
