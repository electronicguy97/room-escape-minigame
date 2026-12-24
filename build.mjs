// Packs the whole game into one html file that opens without any other file.
//   node build.mjs            writes "room-escape-minigame.html" next to index.html
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
export const OUTPUT = path.join(ROOT, 'room-escape-minigame.html');
const TYPES = { png: 'image/png', gif: 'image/gif', jpg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', woff2: 'font/woff2' };

const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');

// Pictures already live in art/art.js as data, so only the stylesheet points at files (the fonts).
function inlineUrls(css) {
  return css.replace(/url\(\s*['"]?(?!data:)([^'")]+?)['"]?\s*\)/g, (_, file) => {
    const type = TYPES[path.extname(file).slice(1)];
    if (!type) throw new Error(`style.css의 ${file}은 합칠 줄 모르는 파일입니다`);
    return `url(data:${type};base64,${readFileSync(path.join(ROOT, file)).toString('base64')})`;
  });
}

export function build() {
  // The font license has to travel with the fonts.
  const licenses = readdirSync(path.join(ROOT, 'art')).filter((name) => name.endsWith('.txt'))
    .map((name) => `<!--\n${read(`art/${name}`).replaceAll('-->', '')}\n-->\n`).join('');
  return read('index.html')
    .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, file) => `<style data-frame>\n${inlineUrls(read(file))}</style>`)
    .replace(/<script src="([^"]+)"><\/script>\r?\n?/g, (_, file) => {
      if (file.startsWith('rooms/') && !existsSync(path.join(ROOT, file))) return '';
      const code = read(file).replace(/<\/script/gi, '<\\/script').replaceAll('<!--', '<\\!--');
      return `<script>\n${code}</script>\n`;
    })
    .replace('</head>', () => `${licenses}</head>`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const html = build();
  writeFileSync(OUTPUT, html);
  console.log(`${OUTPUT} (${Math.round(Buffer.byteLength(html) / 1024)}KB)`);
}
