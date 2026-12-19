import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const read = (path) =>
  readFileSync('src/' + path, 'utf8')
    .replaceAll('\r\n', '\n')
    .trimEnd();
const code = ['match', 'files', 'demo', 'app'].map((p) => read(p + '.js')).join('\n');
if (/<\/script/i.test(code)) throw Error('Unexpected script end tag');
const html = read('shell.html')
  .replace('/* STYLE */', () => read('style.css'))
  .replace('/* SCRIPT */', () => code);
mkdirSync('docs', { recursive: true });
writeFileSync('docs/index.html', html + '\n');
console.log('Standalone HTML:', Buffer.byteLength(html) + 1, 'bytes');
