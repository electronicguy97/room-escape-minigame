// Plays every room in a headless browser, in English and in Korean. No install needed beyond Node 22+ and Chrome or Edge.
//   node tests/run.mjs            all rooms and the frame
//   node tests/run.mjs runaway    one room only
//   node tests/run.mjs --lang ko  one language only
//   node tests/run.mjs --name <part of a name>   only the tests with that name
//   node tests/run.mjs --shots <folder>   also save pictures of each screen
//   node tests/run.mjs --packed   the same tests on the packed single file (see build.mjs)
import { AsyncLocalStorage } from 'node:async_hooks';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build, OUTPUT } from '../build.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const packed = args.includes('--packed');
if (packed) args.splice(args.indexOf('--packed'), 1);
const shotAt = args.indexOf('--shots');
const shotDir = shotAt >= 0 ? path.resolve(args.splice(shotAt, 2)[1]) : null;
const langAt = args.indexOf('--lang');
const LANGS = langAt >= 0 ? [args.splice(langAt, 2)[1]] : ['en', 'ko'];
const nameAt = args.indexOf('--name');
const named = nameAt >= 0 ? args.splice(nameAt, 2)[1] : null;
const only = args[0];
if (shotDir) mkdirSync(shotDir, { recursive: true });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const ids = [...readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/rooms\/([\w-]+)\.js/g)].map((m) => m[1]);
const present = ids.filter((id) => existsSync(path.join(ROOT, 'rooms', `${id}.js`)));
const missing = ids.filter((id) => !present.includes(id));
if (only && !present.includes(only)) { console.error(`rooms/${only}.js 파일이 없습니다.`); process.exit(2); }

// ---- Browser over the DevTools protocol, always headless and with a throwaway profile

const exe = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);
if (!exe) { console.error('Chrome이나 Edge가 없습니다.'); process.exit(2); }
const profile = mkdtempSync(path.join(tmpdir(), 'escape-test-'));
// The packed file is tested alone in an empty folder, so a missing piece cannot go unnoticed.
const alone = mkdtempSync(path.join(tmpdir(), 'escape-packed-'));
const packedFile = path.join(alone, 'game.html');
if (packed) writeFileSync(packedFile, build());
const INDEX = pathToFileURL(packed ? packedFile : path.join(ROOT, 'index.html')).href;
const browser = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--mute-audio', 'about:blank'],
{ windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
const endpoint = await new Promise((resolve, reject) => {
  let log = '';
  browser.stderr.on('data', (chunk) => {
    log += chunk;
    const found = log.match(/ws:\/\/\S+/);
    if (found) resolve(found[0]);
  });
  browser.on('exit', () => reject(new Error(`브라우저가 시작되지 않았습니다.\n${log}`)));
  setTimeout(() => reject(new Error('브라우저 시작을 15초 기다렸습니다.')), 15000).unref();
});
const socket = new WebSocket(endpoint);
await new Promise((resolve) => socket.addEventListener('open', resolve));
let lastId = 0;
const waiting = new Map();
const pages = new Map();
socket.addEventListener('message', ({ data }) => {
  const message = JSON.parse(data);
  if (message.id) {
    const { resolve, reject } = waiting.get(message.id);
    waiting.delete(message.id);
    if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
  } else pages.get(message.sessionId)?.(message);
});
function send(method, params = {}, sessionId) {
  const id = ++lastId;
  socket.send(JSON.stringify({ id, method, params, sessionId }));
  return new Promise((resolve, reject) => waiting.set(id, { resolve, reject }));
}

// The language of the running test. Every test runs once in each.
const language = new AsyncLocalStorage();
const say = (en, ko) => (language.getStore() === 'ko' ? ko : en);

// Collects every text and label that is not in the chosen language, whenever something on the page changes.
const GUARD = `(() => {
  window.strays = [];
  const NAMES = ['aria-label', 'alt', 'title', 'placeholder'];
  const look = () => {
    if (document.readyState !== 'complete') return;
    const wrong = document.documentElement.lang === 'ko' ? /[A-Za-z]{2,}/ : /[ㄱ-ㅎ가-힣]|undefined|null|\\[object/;
    const note = (words) => { if (wrong.test(words) && !strays.includes(words)) strays.push(words); };
    note(document.title);
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) if (!texts.currentNode.parentNode.closest('script, style, .lang')) note(texts.currentNode.data);
    for (const node of document.querySelectorAll(NAMES.map((name) => '[' + name + ']').join())) for (const name of NAMES) note(node.getAttribute(name) ?? '');
  };
  new MutationObserver(look).observe(document, { subtree: true, childList: true, characterData: true, attributeFilter: NAMES });
  addEventListener('load', look);
})()`;

// A clock the tests can move: pass(ms) goes through the time at once, with every tick a room asked for on the way.
// late(ms) lets the time go by without a tick, and hold() stops it, so only the tests move it.
const CLOCK = `{
  const { setInterval: start, clearInterval: stop } = window;
  const real = performance.now.bind(performance);
  const ticks = new Map();
  let skew = 0;
  let held = null;
  performance.now = () => held ?? real() + skew;
  window.setInterval = (run, ms) => { const id = start(run, ms); ticks.set(id, run); return id; };
  window.clearInterval = (id) => { stop(id); ticks.delete(id); };
  window.hold = () => { held = Math.round(performance.now()); };
  window.late = (ms) => { if (held === null) skew += ms; else held += ms; };
  window.pass = (ms) => { for (let gone = 0; gone < ms; gone += 50) { late(50); for (const run of [...ticks.values()]) run(); } };
}`;

// Finds a text that leaves the screen or its box, and texts or buttons that lie over each other.
const CROWDED = `(() => {
  const BOX = 'button, .price-tag, .panel, .cover-box, .cleared-box, .frame-top, .frame-foot';
  const parts = [];
  for (const node of document.querySelectorAll('body *')) {
    const texts = [...node.childNodes].filter((child) => child.nodeType === 3 && child.data.trim());
    const own = node.getBoundingClientRect();
    if (!texts.length || node.closest('script, style') || own.width <= 1 || !node.checkVisibility({ visibilityProperty: true })) continue;
    if (node.matches('button, .price-tag')) parts.push([node, own]);
    const range = document.createRange();
    for (const text of texts) {
      range.selectNodeContents(text);
      for (const at of range.getClientRects()) {
        if (at.left < 0 || at.right > document.documentElement.clientWidth + 1) return '화면 밖으로 나간 글: ' + text.data;
        const box = node.closest(BOX)?.getBoundingClientRect();
        if (box && (at.left < box.left || at.right > box.right || at.top < box.top - 4 || at.bottom > box.bottom + 4)) return '칸 밖으로 나간 글: ' + text.data;
        parts.push([node, at]);
      }
    }
  }
  for (const [i, [a, p]] of parts.entries()) for (const [b, q] of parts.slice(i + 1)) {
    if (a.contains(b) || b.contains(a)) continue;
    const wide = Math.min(p.right, q.right) - Math.max(p.left, q.left);
    const high = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
    if (wide > 1 && high > 5) return '겹친 글: ' + a.textContent + ' / ' + b.textContent;
  }
})()`;

// lang: null opens the page the way a first visit does
async function openPage({ width = 1000, height = 800, hash = '', touch = false, lang = language.getStore() } = {}) {
  const { browserContextId } = await send('Target.createBrowserContext');
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const problems = [];
  const asked = new Map();
  let loaded;
  const load = new Promise((resolve) => { loaded = resolve; });
  pages.set(sessionId, ({ method, params }) => {
    if (method === 'Page.loadEventFired') loaded();
    if (method === 'Runtime.exceptionThrown') {
      const d = params.exceptionDetails;
      problems.push(`오류: ${d.exception?.description ?? d.text}`);
    }
    if (method === 'Runtime.consoleAPICalled' && params.type === 'error') problems.push(`console.error: ${params.args.map((a) => a.description ?? a.value).join(' ')}`);
    if (method === 'Network.requestWillBeSent' && !/^(file|data|blob|about):/.test(params.request.url)) problems.push(`외부 요청: ${params.request.url}`);
    if (method === 'Network.requestWillBeSent') asked.set(params.requestId, params.request.url);
    // Room and art files that do not exist yet are allowed to fail.
    if (method === 'Network.loadingFailed' && !/(rooms\/[\w-]+|art\/art)\.js$/.test(asked.get(params.requestId))) problems.push(`열리지 않는 파일: ${asked.get(params.requestId)?.slice(0, 120)}`);
    if (packed && method === 'Network.requestWillBeSent' && !/^(data|blob|about):/.test(params.request.url) && !params.request.url.startsWith(INDEX)) problems.push(`합친 파일 밖을 찾음: ${params.request.url}`);
    if (method === 'Page.javascriptDialogOpening') {
      problems.push(`대화 상자: ${params.message}`);
      send('Page.handleJavaScriptDialog', { accept: true }, sessionId);
    }
  });
  const cdp = (method, params) => send(method, params, sessionId);
  await Promise.all([cdp('Page.enable'), cdp('Runtime.enable'), cdp('Network.enable'),
    cdp('Emulation.setFocusEmulationEnabled', { enabled: true }),
    cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }),
    ...(touch ? [cdp('Emulation.setTouchEmulationEnabled', { enabled: true })] : [])]);
  const choose = lang ? `localStorage.setItem('room-escape-minigame/lang', '${lang}');` : '';
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol === 'file:') { ${choose} ${CLOCK} ${GUARD} }` });
  await cdp('Page.navigate', { url: INDEX + hash });
  await load;
  if (hash === '#away') await cdp('Runtime.evaluate', { expression: 'hold()' });

  async function evaluate(expression) {
    const { result, exceptionDetails } = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  }
  return {
    problems, cdp, evaluate,
    async until(expression, what, ms = 3000) {
      const end = Date.now() + ms;
      while (!(await evaluate(expression))) {
        if (Date.now() > end) throw new Error(`${what} (${ms / 1000}초 기다림)`);
        await sleep(30);
      }
    },
    click: (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`),
    text: (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)})?.textContent ?? ''`),
    async key(key, code, text) {
      await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key === ' ' ? 'Space' : key, windowsVirtualKeyCode: code, text });
      await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key === ' ' ? 'Space' : key, windowsVirtualKeyCode: code });
    },
    center: (selector) => evaluate(`(() => { const b = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`),
    async shot(name) {
      if (!shotDir) return;
      const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
      writeFileSync(path.join(shotDir, `${language.getStore()}-${name}.png`), Buffer.from(data, 'base64'));
    },
    async tidy(where) {
      const wrong = await evaluate(CROWDED);
      check(!wrong, `${where}: ${wrong}`);
    },
    // The names and the order a screen reader gets, from the browser itself.
    async heard() {
      const { nodes } = await cdp('Accessibility.getFullAXTree');
      const byId = new Map(nodes.map((node) => [node.nodeId, node]));
      const list = [];
      const walk = (node) => {
        if (!node.ignored) list.push([node.role?.value, node.name?.value ?? '', node.description?.value ?? '']);
        for (const id of node.childIds ?? []) if (byId.has(id)) walk(byId.get(id));
      };
      walk(nodes[0]);
      for (const [role, name] of list) check(name.trim() || !/^(button|checkbox|textbox|link|dialog|image|progressbar|heading)$/.test(role), `이름 없이 읽히는 것: ${role}`);
      return list.filter(([role]) => /^(button|checkbox|textbox|link|dialog|image|progressbar|heading)$/.test(role));
    },
    async noSideScroll(where) {
      const over = await evaluate('document.documentElement.scrollWidth - innerWidth');
      check(over <= 0, `${where}: 옆으로 ${over}px 넘칩니다`);
    },
    async fits(where) {
      const over = await evaluate('document.documentElement.scrollHeight - innerHeight');
      check(over <= 0, `${where}: 1200x700에서 아래로 ${over}px 넘칩니다`);
    },
    close: () => send('Target.disposeBrowserContext', { browserContextId }),
  };
}

function check(ok, message) { if (!ok) throw new Error(message); }

const CLEARED = '!!document.querySelector(".cleared")';

async function solve(page, id) {
  await page.evaluate(`Promise.race([
    (async () => Escape.rooms.find((r) => r.id === ${JSON.stringify(id)}).solve(document.querySelector('.stage')))(),
    new Promise((_, no) => setTimeout(() => no(new Error('solve가 30초 안에 끝나지 않습니다')), 30000)),
  ])`);
  if (id === 'away') await page.evaluate('pass(18000)'); // this room is left by waiting
  await page.until(CLEARED, 'solve가 끝났는데 방을 나오지 못했습니다');
  if (id === 'away') await page.evaluate('late(600)'); // and the way on opens a moment later
}

// ---- Tests

const plain = [];
const tests = [];
const test = (name, run) => { for (const lang of LANGS) tests.push({ name: `${lang}  ${name}`, run: () => language.run(lang, run) }); };

for (const id of only ? [only] : present) {
  test(`${id}: 약속한 모양`, async () => {
    const source = readFileSync(path.join(ROOT, 'rooms', `${id}.js`), 'utf8');
    const page = await openPage({ hash: `#${id}` });
    const room = await page.evaluate(`(() => { const all = Escape.rooms.filter((r) => r.id === '${id}'); const r = all[0];
      return r && { count: all.length, title: r.title, maker: r.maker, mount: typeof r.mount, solve: typeof r.solve, solveText: String(r.solve) }; })()`);
    check(room, `addRoom의 id가 파일 이름 ${id}와 다릅니다`);
    check(room.count === 1, '같은 id로 두 번 등록했습니다');
    check(room.title?.en && room.maker?.en && room.mount === 'function' && room.solve === 'function', 'title, maker, mount, solve가 모두 있어야 합니다');
    check(!/\bclear\s*\(/.test(room.solveText), 'solve 안에서 clear()를 부릅니다');
    const banned = source.match(/\b(alert|prompt|fetch|import|window\.open|window\.confirm|requestFullscreen|localStorage)\s*\(|onbeforeunload|XMLHttpRequest/);
    check(!banned, `쓰지 않기로 한 것: ${banned?.[0]}`);
    const loose = await page.evaluate(`(() => {
      const bad = [];
      const walk = (rules) => { for (const rule of rules) {
        if (rule.selectorText) { for (const s of rule.selectorText.split(',')) if (!s.trim().startsWith('.room-${id}')) bad.push(s.trim()); }
        else if (rule.cssRules && rule.type !== CSSRule.KEYFRAMES_RULE) walk(rule.cssRules);
      } };
      for (const style of document.querySelectorAll('style:not([data-frame])')) walk(style.sheet.cssRules);
      return bad; })()`);
    check(loose.length === 0, `.room-${id} 밖에 닿는 스타일: ${loose.join(' / ')}`);
    return page;
  });

  for (const width of [1000, 360]) {
    test(`${id}: 폭 ${width}에서 통과`, async () => {
      const page = await openPage({ hash: `#${id}`, width });
      await page.noSideScroll('시작할 때');
      await page.tidy('시작할 때');
      await page.shot(`${id}-${width}`);
      for (let i = 0; i < 3; i += 1) await page.click('.hint-button');
      await page.tidy('힌트를 다 연 뒤');
      await solve(page, id);
      await page.noSideScroll('나온 뒤');
      await page.tidy('나온 뒤');
      return page;
    });
  }

  test(`${id}: 눕힌 휴대폰에서 방 그림이 한눈에 들어온다`, async () => {
    for (const [width, height] of [[844, 390], [568, 320]]) {
      const page = await openPage({ hash: `#${id}`, width, height });
      await page.noSideScroll(`${width}x${height}`);
      await page.tidy(`${width}x${height}`);
      const [wide, high] = await page.evaluate('(() => { const b = document.querySelector(".scene").getBoundingClientRect(); return [b.width, b.height]; })()');
      check(high <= height && high > height / 3 && wide > width / 2, `${width}x${height}: 방 그림이 ${wide}x${high}입니다`);
      await page.shot(`${id}-${width}x${height}`);
      await solve(page, id);
      await page.tidy('나온 뒤');
      if (width === 568) return page;
      check(page.problems.length === 0, page.problems.join('\n    '));
      await page.close();
    }
  });

  test(`${id}: 하던 중에 언어를 바꿔도 그대로 이어진다`, async () => {
    const page = await openPage({ hash: `#${id}`, width: 360 });
    const [here, there] = say(['en', 'ko'], ['ko', 'en']);
    // Everything on the page, and the same without the words and the pictures that hold words.
    const all = () => page.evaluate(`document.querySelector('.frame').innerHTML + JSON.stringify([...document.querySelectorAll('input')].map((i) => [i.checked, i.value]))`);
    const bones = async () => (await all()).replace(/>[^<]+</g, '><').replace(/ (src|style|aria-label|aria-pressed)="[^"]*"/g, '');
    await page.click('.hint-button');
    await page.evaluate(`(async () => {
      for (let i = 0; i < 5; i += 1) {
        const buttons = [...document.querySelectorAll('.stage :is(button, input[type=checkbox])')];
        const next = buttons[i % buttons.length];
        const { left, top } = next.getBoundingClientRect();
        if ('${id}' === 'runaway') next.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: left + 9, clientY: top + 9 }));
        else next.click();
        await new Promise((r) => setTimeout(r, 300));
      }
      document.querySelector('.stage .send')?.click();
      await new Promise((r) => setTimeout(r, 600));
    })()`);
    check(!(await page.evaluate(CLEARED)), '언어를 바꾸기 전에 나와 버렸습니다');
    const [before, shape] = [await all(), await bones()];
    await page.tidy('누른 뒤');
    await page.click(`.lang[lang=${there}]`);
    check(await page.evaluate('document.documentElement.lang') === there && await all() !== before, '언어가 바뀌지 않습니다');
    check(await bones() === shape, '언어를 바꾸자 하던 것이 달라졌습니다');
    await page.tidy('언어를 바꾼 뒤');
    await page.click(`.lang[lang=${here}]`);
    check(await all() === before, '언어를 되돌려도 처음 모습이 아닙니다');
    await page.click(`.lang[lang=${there}]`);
    await page.click('.restart-button');
    await solve(page, id);
    return page;
  });

  test(`${id}: 마구 누르고 처음부터 다시 해도 통과`, async () => {
    const page = await openPage({ hash: `#${id}` });
    const fresh = await page.evaluate('document.querySelector(".stage").innerHTML');
    await page.evaluate(`(async () => {
      for (let i = 0; i < 40 && !${CLEARED}; i += 1) {
        const all = [...document.querySelectorAll('.stage :is(button, input, select, a, [role], [tabindex])')];
        if (!all.length) break;
        all[(i * 7) % all.length].click();
        await new Promise((r) => setTimeout(r, 15));
      }
    })()`);
    if (await page.evaluate(CLEARED)) {
      // Mashing happened to escape, so come back in through a fresh page load.
      await page.close();
      const again = await openPage({ hash: `#${id}` });
      await again.click('.restart-button');
      await solve(again, id);
      return again;
    }
    await page.noSideScroll('마구 누른 뒤');
    await page.tidy('마구 누른 뒤');
    await page.click('.restart-button');
    check(await page.evaluate('document.querySelector(".stage").innerHTML') === fresh, '처음부터 다시 시작한 모습이 처음과 다릅니다');
    await solve(page, id);
    return page;
  });
}

// Pixel art rooms must fit a 1200x700 window, hints included.
for (const id of only ? [only] : present) {
  test(`${id}: 1200x700에서 한눈에 보임`, async () => {
    const page = await openPage({ hash: `#${id}`, width: 1200, height: 700 });
    await page.shot(`${id}-1200`);
    if (!(await page.evaluate(`!!Escape.rooms.find((r) => r.id === '${id}').art`))) { if (!plain.includes(id)) plain.push(id); return page; }
    await page.fits('시작할 때');
    await page.tidy('시작할 때');
    for (let i = 0; i < 3; i += 1) await page.click('.hint-button');
    await page.shot(`${id}-1200-hints`);
    await page.fits('힌트를 다 연 뒤');
    await page.tidy('힌트를 다 연 뒤');
    await page.click('.restart-button');
    await solve(page, id);
    await page.shot(`${id}-1200-cleared`);
    await page.fits('나온 뒤');
    await page.tidy('나온 뒤');
    return page;
  });
}

let hintless = [];
if (!only) {
  test('hints.js: 방마다 세 개', async () => {
    const page = await openPage();
    const counts = await page.evaluate('Object.fromEntries(Object.entries(HINTS).map(([id, list]) => [id, list.length]))');
    for (const [id, count] of Object.entries(counts)) {
      check(ids.includes(id), `없는 방의 힌트: ${id}`);
      check(count === 3, `${id}: 힌트가 ${count}개입니다`);
    }
    hintless = present.filter((id) => !counts[id]);
    return page;
  });

  test('모든 글이 영어와 한국어로 다 있다', async () => {
    const page = await openPage();
    const wrong = await page.evaluate(`(() => {
      const wrong = [];
      let pairs = 0;
      const walk = (at, where) => {
        if (at === null || typeof at !== 'object') return;
        if (!('en' in at || 'ko' in at)) { for (const [key, value] of Object.entries(at)) walk(value, where + '.' + key); return; }
        pairs += 1;
        if (!at.en || !at.ko || typeof at.en !== typeof at.ko) wrong.push(where + ': 한 언어뿐입니다');
        else if (typeof at.en === 'function' && at.en.length !== at.ko.length) wrong.push(where + ': 받는 값의 수가 다릅니다');
        if (/[가-힣]/.test(at.en)) wrong.push(where + ': 영어 자리에 한글이 있습니다');
        if (typeof at.ko === 'string' && !/[가-힣]/.test(at.ko)) wrong.push(where + ': 한국어 자리에 한글이 없습니다');
      };
      walk(Escape.words, 'shell');
      walk(HINTS, 'hints');
      for (const { id, title, maker, why, words } of Escape.rooms) {
        if (!title || !maker || !why || !words) wrong.push(id + ': title, maker, why, words가 모두 있어야 합니다');
        walk({ title, maker, why, words }, id);
      }
      return pairs > 150 ? wrong : ['찾은 글이 ' + pairs + '쌍뿐입니다'];
    })()`);
    // Korean written anywhere but in a pair would never reach the check above.
    for (const file of ['index.html', 'style.css', 'shell.js', 'lang.js', 'hints.js', ...ids.map((id) => `rooms/${id}.js`)]) {
      readFileSync(path.join(ROOT, file), 'utf8').split('\n').forEach((line, i) => {
        if (/[가-힣]/.test(line.split(/\bko: /)[0])) wrong.push(`${file}:${i + 1}: 짝 밖에 한글이 있습니다`);
      });
    }
    check(!wrong.length, wrong.join('\n    '));
    return page;
  });

  test('처음 열면 영어이고, 고른 언어는 다시 열어도 남는다', async () => {
    const page = await openPage({ lang: null, width: say(1200, 360) });
    const now = () => page.evaluate('[document.documentElement.lang, document.title, document.querySelector(".cover-title").textContent, document.querySelector(".lang[aria-pressed=true]").textContent].join()');
    const reopen = async () => {
      await page.evaluate('window.old = true; location.reload()');
      await page.until('!window.old && document.readyState === "complete" && !!document.querySelector(".cover-title")', '다시 열리지 않습니다');
    };
    const ENGLISH = 'en,Room Escape Minigame,Room Escape Minigame,English';
    const KOREAN = 'ko,방탈출 미니게임,방탈출 미니게임,한국어';
    const press = async (lang) => {
      const [x, y] = await page.center(`.lang[lang=${lang}]`);
      for (const type of ['mousePressed', 'mouseReleased']) await page.cdp('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    };
    check(await now() === ENGLISH, `처음 여는데 영어가 아닙니다: ${await now()}`);
    await reopen();
    check(await now() === ENGLISH, '고르지 않았는데 언어가 바뀌었습니다');
    await press('ko');
    check(await now() === KOREAN, `한국어로 바뀌지 않습니다: ${await now()}`);
    await reopen();
    check(await now() === KOREAN, '고른 한국어가 남지 않습니다');
    await press('en');
    await reopen();
    check(await now() === ENGLISH, '고른 영어가 남지 않습니다');
    return page;
  });

  test('화면 읽기: 모든 버튼과 칸에 이름이 있고, 제목 다음에 방이 읽힌다', async () => {
    const page = await openPage();
    check((await page.heard()).map(([role, name]) => `${role} ${name}`).join() === say(
      'button English,button 한국어,heading Room Escape Minigame,button Enter',
      'button English,button 한국어,heading 방탈출 미니게임,button 들어가기',
    ), '시작 화면이 다르게 읽힙니다');
    await page.click('.exit-button');
    for (const [i, id] of present.entries()) {
      const heard = await page.heard();
      check(heard[2][0] === 'heading' && heard[2][1].includes(String(i + 1)), `${id}: 방 제목이 언어 버튼 다음에 읽히지 않습니다`);
      check(heard.length > 4, `${id}: 읽히는 것이 너무 적습니다`);
      await solve(page, id);
      const next = (await page.heard()).at(-1);
      check(next[2].length > 30, `${id}: 나온 뒤의 설명이 버튼과 함께 읽히지 않습니다`);
      await page.click('.exit-button');
    }
    await page.heard();
    return page;
  });

  test('저장을 막은 브라우저에서도 열리고 언어가 바뀐다', async () => {
    const page = await openPage({ lang: null });
    await page.cdp('Page.addScriptToEvaluateOnNewDocument', { source: `Object.defineProperty(window, 'localStorage', { get() { throw new Error('막힘'); } })` });
    await page.evaluate('window.old = true; location.reload()');
    await page.until('!window.old && !!document.querySelector(".cover-title")', '열리지 않습니다');
    await page.click('.lang[lang=ko]');
    check(await page.text('.cover-title') === '방탈출 미니게임', '언어가 바뀌지 않습니다');
    return page;
  });

  test('화면마다 언어를 바꿔도 기록이 이어진다', async () => {
    const page = await openPage({ width: 360 });
    let turn = say(0, 1);
    const swap = async (where) => {
      turn += 1;
      const lang = ['en', 'ko'][turn % 2];
      await page.click(`.lang[lang=${lang}]`);
      check(await page.evaluate('document.documentElement.lang') === lang, `${where}: 언어가 바뀌지 않습니다`);
      await page.tidy(where);
    };
    await swap('시작 화면');
    await page.click('.exit-button');
    for (const [i, id] of present.entries()) {
      if (i === 1) {
        for (let n = 0; n < 3; n += 1) await page.click('.hint-button');
        await swap(`${id} 방`);
        await page.click('.skip-button');
        continue;
      }
      await swap(`${id} 방`);
      await solve(page, id);
      await swap(`${id} 방에서 나온 뒤`);
      check(await page.evaluate('document.querySelectorAll(".door.is-open").length') === Math.max(1, i), '나온 방의 문이 달라졌습니다');
      await page.click('.exit-button');
    }
    for (let n = 0; n < 2; n += 1) {
      await swap('마지막 화면');
      const facts = await page.evaluate('[...document.querySelectorAll(".records dd")].map((dd) => parseInt(dd.textContent)).slice(1).join()');
      check(facts === '3,1', `힌트와 건너뛴 방의 수가 틀립니다: ${facts}`);
    }
    return page;
  });

  for (const [width, height] of [[1200, 700], [360, 700]]) {
    test(`처음부터 끝까지 이어서 통과 (${width}x${height})`, async () => {
      const page = await openPage({ width, height });
      const wide = width === 1200;
      await page.shot(`start-${width}`);
      await page.noSideScroll('시작 화면');
      await page.tidy('시작 화면');
      if (wide) await page.fits('시작 화면');
      const title = say('Room Escape Minigame', '방탈출 미니게임');
      check(await page.evaluate('document.title') === title && await page.text('.cover-title') === title, `제목이 "${title}"이 아닙니다`);
      check(await page.evaluate('document.querySelectorAll(".door").length') === present.length, '문 개수가 방 개수와 다릅니다');
      await page.click('.exit-button');
      for (const [i, id] of present.entries()) {
        check(await page.evaluate(`document.querySelector('.stage').classList.contains('room-${id}')`), `${i + 1}번째 방이 ${id}가 아닙니다`);
        check(await page.evaluate('document.activeElement.className') === 'room-title', '방이 바뀔 때 초점이 제목으로 가지 않습니다');
        check(await page.evaluate(`document.querySelectorAll('.door')[${i}].getAttribute('aria-current')`) === 'step', '지금 방 표시가 틀립니다');
        await solve(page, id);
        if (i === 0) await page.shot(`cleared-${width}`);
        check(await page.evaluate('document.querySelectorAll(".door.is-open").length') === i + 1, '나온 방의 문이 열리지 않습니다');
        await page.click('.exit-button');
      }
      check(await page.text('.cover-title') === say('You made it out', '밖으로 나왔습니다'), '마지막 화면이 나오지 않습니다');
      check(await page.evaluate('document.querySelectorAll(".makers li").length') === present.length, '마지막 화면의 방 목록이 틀립니다');
      await page.shot(`ending-${width}`);
      await page.noSideScroll('마지막 화면');
      await page.tidy('마지막 화면');
      if (wide) await page.fits('마지막 화면');
      await page.click('.exit-button');
      check(await page.evaluate('document.querySelectorAll(".door.is-open").length') === 0, '다시 시작했는데 문이 열려 있습니다');
      return page;
    });
  }

  test('좁은 화면에서 힌트를 열거나 서류가 반려되면 그 글이 화면 안에 보인다', async () => {
    const seen = (page, selector) => page.evaluate(`(() => { const { top, bottom } = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return top >= 0 && bottom <= innerHeight; })()`);
    for (const [width, height] of [[360, 640], [390, 744]]) for (const id of present) {
      const page = await openPage({ hash: `#${id}`, width, height, touch: true });
      await page.evaluate(`document.querySelector('.hint-button').scrollIntoView({ block: 'end' })`);
      for (let n = 1; n <= 3; n += 1) {
        await page.click('.hint-button');
        check(await seen(page, '.hints li:last-child'), `${id} ${width}: ${n}번째 힌트가 화면 밖에 있습니다: ${await page.evaluate('JSON.stringify([document.querySelector(".hints li:last-child").getBoundingClientRect(), innerHeight, scrollY, document.documentElement.scrollHeight])')}`);
      }
      await page.close();
    }
    const page = await openPage({ hash: '#form', width: 360, height: 640, touch: true });
    await page.evaluate(`document.querySelector('.send').scrollIntoView({ block: 'end' })`);
    for (let n = 1; n <= 5; n += 1) {
      await page.click('.send');
      check(await seen(page, '.paper .answer') && await seen(page, '.paper .rules li:last-child'), `${n}번째 반려 이유가 화면 밖에 있습니다`);
    }
    return page;
  });

  const reload = async (page) => {
    await page.evaluate('window.old = true; location.reload()');
    await page.until('!window.old && document.readyState === "complete" && !!document.querySelector("main > *")', '다시 열리지 않습니다');
  };
  test('새로고침해도 푼 방, 지금 방, 연 힌트, 힌트 수와 시간이 이어지고, 다시 시작하면 처음이다', async () => {
    const page = await openPage({ width: 360 });
    await reload(page);
    check(await page.evaluate('!!document.querySelector(".is-start")'), '들어가기 전인데 시작 화면이 아닙니다');
    await page.click('.exit-button');
    await page.evaluate('{ const now = Date.now; Date.now = () => now() - 300000; }'); // as if the first room was entered long ago
    await page.click('.hint-button');
    await solve(page, present[0]);
    await reload(page);
    check(await page.evaluate(CLEARED) && await page.evaluate('document.querySelectorAll(".door.is-open").length') === 1, '방금 나온 방이 이어지지 않습니다');
    await page.click('.exit-button');
    for (let n = 0; n < 3; n += 1) await page.click('.hint-button');
    const before = await page.text('.hints');
    await reload(page);
    check(await page.evaluate(`!!document.querySelector('.room-${present[1]}')`) && await page.text('.hints') === before && !(await page.evaluate('document.querySelector(".skip-button").hidden')), '지금 방이나 연 힌트가 이어지지 않습니다');
    await page.click('.skip-button');
    for (const id of present.slice(2)) { await reload(page); await solve(page, id); await page.click('.exit-button'); }
    const end = await page.text('.records');
    check(end.includes(say('Hints4', '힌트4번')) && end.includes(say('Skipped rooms1', '건너뛴 방1개')), `기록이 ${end}`);
    await sleep(1100);
    await reload(page);
    check(await page.text('.records') === end, `새로고침한 뒤 기록이 ${await page.text('.records')}`);
    await page.click('.exit-button');
    await reload(page);
    check(await page.evaluate('!!document.querySelector(".is-start")') && await page.evaluate('document.querySelectorAll(".door.is-open").length') === 0, '다시 시작했는데 앞의 판이 남습니다');
    return page;
  });

  test('저장이 막혔거나 저장된 것이 이상해도 처음부터 할 수 있다', async () => {
    for (const odd of ['throw', '{', 'null', '5', '{"rooms":"x"}', JSON.stringify({ rooms: present.join(), hash: '', index: 99, results: [], hints: 0, shown: 0, at: 1 }), JSON.stringify({ rooms: present.join(), hash: '', index: 1, results: ['x'], hints: -1, shown: 9, at: 'x' }),
      ...[{ took: 'oops' }, { shown: 9 }, { shown: 2, hints: 1 }, { index: present.length, took: 0 }].map((more) => JSON.stringify({ rooms: present.join(), hash: '', index: 1, results: ['open'], hints: 3, shown: 0, at: 1, took: null, ...more }))]) {
      const page = await openPage();
      await page.cdp('Page.addScriptToEvaluateOnNewDocument', { source: odd === 'throw' ? `Object.defineProperty(window, 'sessionStorage', { get() { throw new Error('막힘'); } })` : `sessionStorage['room-escape-minigame/run'] = ${JSON.stringify(odd)}` });
      await reload(page);
      check(await page.evaluate('!!document.querySelector(".is-start")'), `${odd}: 시작 화면이 아닙니다`);
      await page.click('.exit-button');
      await page.click('.hint-button');
      await solve(page, present[0]);
      check(page.problems.length === 0, page.problems.join());
      await page.close();
    }
    return openPage();
  });

  // What an earlier version of the game kept: the run in seven rooms, without the eighth.
  const SEVEN = ['runaway', 'consent', 'disguise', 'confirm', 'progress', 'switch', 'form'];
  const openWith = async (run) => {
    const page = await openPage({ width: 360 });
    await page.evaluate(`sessionStorage['room-escape-minigame/run'] = ${JSON.stringify(JSON.stringify({ rooms: SEVEN.join(), hash: '', index: 0, results: [], hints: 0, shown: 0, at: Date.now() - 60000, took: null, ...run }))}`);
    await reload(page);
    return page;
  };
  const doors = (page) => page.evaluate('[".door", ".door.is-open", ".door.is-skipped"].map((s) => document.querySelectorAll(s).length).join()');

  test('방이 일곱일 때 하던 판은 하던 방에서 이어지고, 일곱째 뒤에 여덟째가 나온다', async () => {
    const page = await openWith({ index: 3, results: ['open', 'skipped', 'open'], hints: 4, shown: 1 });
    check(await page.evaluate('!!document.querySelector(".room-confirm")') && await doors(page) === '8,2,1', `하던 방이 아닙니다: ${await doors(page)}`);
    check(await page.evaluate('document.querySelectorAll(".hints li").length') === 1, '연 힌트가 이어지지 않습니다');
    await reload(page);
    check(await page.evaluate('!!document.querySelector(".room-confirm")') && await doors(page) === '8,2,1', '한 번 더 새로고침하면 사라집니다');
    for (const id of [...SEVEN.slice(3), 'away']) {
      check(await page.evaluate(`!!document.querySelector('.room-${id}')`), `${id} 방이 나오지 않습니다`);
      await solve(page, id);
      await page.click('.exit-button');
    }
    const end = await page.text('.records');
    check(end.includes(say('Hints4', '힌트4번')) && end.includes(say('Skipped rooms1', '건너뛴 방1개')), `기록이 ${end}`);
    check(await page.evaluate('document.querySelectorAll(".building .sprite").length') === 7, '나온 방 일곱의 불이 꺼지지 않습니다');
    return page;
  });

  test('방이 일곱일 때 일곱째 방에서 나와 있던 판은 여덟째 방으로 간다', async () => {
    const page = await openWith({ index: 6, results: Array(7).fill('open'), shown: 3, hints: 3 });
    check(await page.evaluate(CLEARED) && await page.text('.exit-button') === say('Next room', '다음 방'), `나온 화면이 아닙니다: ${await page.text('.exit-button')}`);
    await page.click('.exit-button');
    check(await page.evaluate('!!document.querySelector(".room-away")') && await doors(page) === '8,7,0', '여덟째 방이 나오지 않습니다');
    return page;
  });

  test('방이 일곱일 때 끝낸 사람은 끝 화면을 다시 보고, 처음부터 다시 하면 여덟 방이다', async () => {
    const page = await openWith({ index: 7, results: ['open', 'open', 'skipped', 'open', 'open', 'open', 'open'], hints: 3, shown: 3, took: 125 });
    for (let n = 0; n < 2; n += 1) { // the second time it is a run of eight rooms
      check(await page.text('.cover-title') === say('You made it out', '밖으로 나왔습니다'), '끝 화면이 아닙니다');
      const facts = await page.evaluate('[...document.querySelectorAll(".records dd")].map((dd) => dd.textContent).join()');
      check(facts === say('2 min 5 sec,3,1', '2분 5초,3번,1개'), `기록이 달라졌습니다: ${facts}`);
      check(await page.evaluate('[...document.querySelectorAll(".building .sprite")].map((s) => s.dataset.art.slice(13)).join()') === 'runaway,consent,confirm,progress,switch,form', '나온 방만 불이 꺼져야 합니다');
      check(await page.evaluate('document.querySelectorAll(".makers li").length') === 8 && !/undefined|null/.test(await page.text('.makers')), '방 목록이 이상합니다');
      await page.shot(`ending-seven-${n}`);
      await reload(page);
    }
    await page.click('.exit-button');
    await page.click('.exit-button');
    check(await doors(page) === '8,0,0', '다시 시작한 판이 여덟 방이 아닙니다');
    return page;
  });

  test('방이 일곱일 때의 저장에 틀린 값이 있으면 처음부터 한다', async () => {
    const ended = { index: 7, results: Array(7).fill('open'), took: 60 };
    for (const odd of [{ index: 8 }, { index: 3, results: Array(8).fill('open') }, { index: 2, took: 5 }, { shown: 2, hints: 1 }, { hints: 25 }, { hints: 1e300 }, { hash: '#form' }, { rooms: SEVEN.slice(0, 6).join() }, { rooms: SEVEN.toReversed().join() }, { rooms: SEVEN },
      { ...ended, took: null }, { ...ended, took: -1 }, { ...ended, results: Array(6).fill('open') }, { ...ended, results: Array(8).fill('open') }, { ...ended, results: null }, { ...ended, results: Array(7).fill('x') }]) {
      const page = await openWith(odd);
      check(await page.evaluate('!!document.querySelector(".is-start")'), `${JSON.stringify(odd)}: 시작 화면이 아닙니다`);
      check(page.problems.length === 0, page.problems.join());
      await page.close();
    }
    return openPage();
  });

  test('끝 화면의 기록이 낮은 노트북 창에도 다 들어간다', async () => {
    for (const [result, width, height] of [['open', 1200, 600], ['open', 1366, 650], ['skipped', 1100, 650], ['skipped', 1366, 650]]) {
      const page = await openPage({ width, height });
      await page.evaluate(`sessionStorage['room-escape-minigame/run'] = ${JSON.stringify(JSON.stringify({ rooms: present.join(), hash: '', index: present.length, results: Array(present.length).fill(result), hints: 24, shown: 0, at: 1, took: 754 }))}`);
      await reload(page);
      const [top, bottom] = await page.evaluate('(() => { const b = document.querySelector(".cover-box").getBoundingClientRect(); return [b.top, b.bottom]; })()');
      check(top >= 0 && bottom <= height, `${result} ${width}x${height}: 기록이 ${Math.round(top)}~${Math.round(bottom)}에 있습니다`);
      await page.tidy(`${result} ${width}x${height}`);
      await page.shot(`ending-${result}-${width}x${height}`);
      await page.close();
    }
    return openPage();
  });

  // The ending after a run of this kind.
  async function ended(result, width, height, more = {}) {
    const page = await openPage({ width, height });
    await page.evaluate(`sessionStorage['room-escape-minigame/run'] = ${JSON.stringify(JSON.stringify({ rooms: present.join(), hash: '', index: present.length, results: present.map((_, i) => (i ? result : 'open')), hints: 3, shown: 0, at: 1, took: 300, ...more }))}`);
    await reload(page);
    return page;
  }

  test('휴대폰의 끝 화면에서 방 이름이 낱말 안에서 끊기지 않는다', async () => {
    for (const width of [320, 375]) {
      const page = await ended('skipped', width, 650);
      const broken = await page.evaluate(`(() => {
        const range = document.createRange(); const words = [];
        for (const { firstChild: text } of document.querySelectorAll('.makers span')) for (const m of text.data.matchAll(/[^\\s-]+/g)) {
          range.setStart(text, m.index); range.setEnd(text, m.index + m[0].length);
          if (range.getClientRects().length > 1) words.push(m[0]);
        }
        return words; })()`);
      check(!broken.length, `${width}: ${broken}`);
      check(await page.evaluate(`[...document.querySelectorAll('.makers li')].every(({ children: [name, maker] }) => name.getBoundingClientRect().bottom <= maker.getBoundingClientRect().top + 1)`), `${width}: 이름과 만든 곳이 한 줄에 있습니다`);
      await page.noSideScroll(`${width}`);
      await page.tidy(`${width}`);
      await page.close();
    }
    return openPage();
  });

  test('낮은 창에서도 끝 화면과 나온 화면을 처음부터 끝까지 볼 수 있다', async () => {
    const look = (page) => page.evaluate(`(() => { scrollTo(0, 0); const { top } = document.querySelector('.cover-title, .cleared-title').getBoundingClientRect(); const box = document.querySelector('.cover-box, .cleared-box').getBoundingClientRect();
      scrollTo(0, 1e6); const { bottom } = document.querySelector('.exit-button').getBoundingClientRect(); scrollTo(0, 0); return { top, bottom, box: box.top, high: box.height }; })()`);
    for (const [width, height] of [[1280, 480], [1280, 600], [1100, 650], [1280, 300]]) {
      const end = await ended('skipped', width, height);
      const room = await openPage({ hash: '#away', width, height });
      await solve(room, 'away');
      for (const [page, name] of [[end, '끝'], [room, '나옴']]) {
        const { top, bottom, box, high } = await look(page);
        check(top >= 0 && bottom <= height, `${name} ${width}x${height}: 제목이 ${top}, 버튼 끝이 ${bottom}`);
        if (name === '끝' && high > height) check(box === 6, `${width}x${height}: 상자가 ${box}에서 시작합니다`);
        await page.noSideScroll(`${name} ${width}x${height}`);
        check(!page.problems.length, page.problems.join());
        await page.close();
      }
    }
    return openPage();
  });

  test('휴대폰에서 언어, 힌트, 다시 하기 버튼의 높이가 44 이상이다', async () => {
    for (const width of [320, 375]) for (const id of present) {
      const page = await openPage({ hash: `#${id}`, width, height: 650 });
      const low = await page.evaluate(`[...document.querySelectorAll('.lang, .hint-button, .restart-button')].map((b) => b.getBoundingClientRect().height)`);
      check(low.length === 4 && low.every((high) => high >= 44), `${width}: ${low}`);
      await page.noSideScroll(`${id} ${width}`);
      await page.tidy(`${id} ${width}`);
      await page.close();
    }
    return openPage();
  });

  test('Windows 고대비에서 지금 방, 나온 방, 건너뛴 방, 고른 언어가 다르게 보인다', async () => {
    const page = await openWith({ index: 3, results: ['open', 'skipped', 'open'], hints: 4, shown: 1 });
    await page.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });
    const looks = (selector) => page.evaluate(`[...document.querySelectorAll('${selector}')].map((n) => { const s = getComputedStyle(n); return [s.backgroundColor, s.borderTopStyle, s.borderTopWidth].join(' '); })`);
    const doors = await looks('.door');
    check(new Set(doors).size === 4 && doors[0] === doors[2] && doors.every((one) => one.endsWith('2px')), doors.join(' / '));
    const [on, off] = await looks('.lang[aria-pressed="true"], .lang[aria-pressed="false"]').then((all) => (all[0] === all[1] ? [] : all));
    check(on && off, '고른 언어를 모릅니다');
    check((await looks('.frame-button, .lang')).every((one) => /solid 2px$/.test(one)), '방 밖 버튼에 테두리가 없습니다');
    await page.noSideScroll('고대비');
    await page.shot('contrast-doors');
    return page;
  });

  test('처음 공개한 판이 남긴 것(고른 언어뿐)으로 열면 그 언어의 시작 화면이다', async () => {
    const page = await openPage({ lang: null });
    await page.evaluate(`sessionStorage.clear(); localStorage.clear(); localStorage['room-escape-minigame/lang'] = '${say('en', 'ko')}'`);
    await reload(page);
    check(await page.text('.is-start .cover-title') === say('Room Escape Minigame', '방탈출 미니게임'), '시작 화면이 아닙니다');
    await page.click('.exit-button');
    check(await doors(page) === '8,0,0', '여덟 방이 아닙니다');
    return page;
  });

  test('시계가 뒤로 가도 새로고침한 판이 이어지고, 걸린 시간은 0부터 센다', async () => {
    const page = await openPage();
    await page.cdp('Page.addScriptToEvaluateOnNewDocument', { source: `sessionStorage['room-escape-minigame/run'] ??= JSON.stringify({ rooms: ${JSON.stringify(present.join())}, hash: '', index: ${present.length - 1}, results: Array(${present.length - 1}).fill('open'), hints: 2, shown: 0, at: Date.now() + 60000, took: null })` });
    await reload(page);
    check(await page.evaluate(`!!document.querySelector('.room-${present.at(-1)}') && document.querySelectorAll('.door.is-open').length`) === present.length - 1, '판이 사라집니다');
    await solve(page, present.at(-1));
    await page.click('.exit-button');
    check(!/-|NaN/.test(await page.text('.records dd')), `걸린 시간이 ${await page.text('.records dd')}`);
    return page;
  });

  test('누름으로 나오는 방은 나온 뒤 바로 다음 방으로 갈 수 있다', async () => {
    for (const id of present.filter((one) => one !== 'away')) {
      const page = await openPage({ hash: `#${id}` });
      await solve(page, id);
      await page.key('Enter', 13, '\r');
      check(!(await page.evaluate(CLEARED)), `${id}: 바로 누른 것이 듣지 않습니다`);
      await page.close();
    }
    return openPage();
  });

  test('4번 방의 글이 확인과 취소를 같은 뜻이라고 하지 않는다', async () => {
    const page = await openPage();
    const words = await page.evaluate(`(() => { const { why } = Escape.rooms.find((r) => r.id === 'confirm'); return [why.en, why.ko, HINTS.confirm[0].en, HINTS.confirm[0].ko]; })()`);
    for (const one of words) check(!/the same thing|같은 뜻|뜻은 늘 같/.test(one), one);
    return page;
  });

  test('"처음부터 다시"와 "방 처음부터" 뒤에 초점이 제목으로 간다', async () => {
    const page = await openPage({ width: 360 });
    await page.click('.exit-button');
    await page.evaluate(`document.querySelector('.restart-button').focus()`);
    await page.key('Enter', 13, '\r');
    check(await page.evaluate('document.activeElement.className') === 'room-title', `방을 다시 시작한 뒤 초점이 ${await page.evaluate('document.activeElement.className')}`);
    for (const id of present) { await solve(page, id); await page.click('.exit-button'); }
    await page.evaluate(`document.querySelector('.exit-button').focus()`);
    await page.key('Enter', 13, '\r');
    check(await page.evaluate('document.activeElement.className') === 'cover-title', `다시 시작한 뒤 초점이 "${await page.evaluate('document.activeElement.className')}"`);
    return page;
  });

  test('넓은 화면(1100~1440)에서도 글과 버튼이 칸 안에 있다', async () => {
    for (const width of [1100, 1150, 1199, 1200, 1440]) for (const id of present) {
      const page = await openPage({ hash: `#${id}`, width, height: width > 1199 ? 900 : 768 });
      const inside = async (where) => {
        await page.tidy(`${id} ${width} ${where}`);
        const out = await page.evaluate(`[...document.querySelectorAll('.stage .panel')].filter((p) => p.checkVisibility()).map((p) => { const box = p.getBoundingClientRect(); return Math.max(...[...p.querySelectorAll('button, li, p')].filter((n) => n.checkVisibility()).map((n) => n.getBoundingClientRect().bottom)) - box.bottom; }).filter((over) => over > 0)`);
        check(!out.length, `${id} ${width} ${where}: 칸 밖으로 ${out}px 나갑니다`);
      };
      await inside('시작할 때');
      if (width === 1100) await page.shot(`${id}-1100`);
      for (let n = 0; n < 3; n += 1) await page.click('.hint-button');
      await inside('힌트를 다 연 뒤');
      if (id === 'consent') { // with the longest line beside the button
        await page.evaluate(`for (let n = 0; n < 6; n += 1) for (const id of ['vote', 'first']) { const box = document.querySelector('[data-id="' + id + '"]'); if (!box.checked) box.click(); if (box.checked) box.click(); }`);
        check((await page.text('.status')).includes('\n'), '다시 켜진 항목과 도움말이 나오지 않습니다');
        await inside('여러 번 다시 켜진 뒤');
      }
      await page.close();
    }
    return openPage();
  });

  test('Windows 고대비에서 체크칸이 켜진 것과 꺼진 것이 다르게 보인다', async () => {
    const page = await openPage({ hash: '#consent' });
    await page.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });
    const picture = async () => {
      const [x, y, width, height] = await page.evaluate(`(() => { const b = document.querySelector('[data-id="sale"]').getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; })()`);
      return (await page.cdp('Page.captureScreenshot', { format: 'png', clip: { x, y, width, height, scale: 1 } })).data;
    };
    const on = await picture();
    await page.evaluate(`{ const box = document.querySelector('[data-id="sale"]'); box.click(); box.blur(); }`);
    check(await picture() !== on, '똑같이 보입니다');
    return page;
  });

  test('Windows 고대비에서 방 안의 버튼에 테두리가 있고, 보통 화면에는 없다', async () => {
    for (const id of present) for (const [width, height] of [[360, 640], [1200, 700]]) {
      const page = await openPage({ hash: `#${id}`, width, height });
      const borders = () => page.evaluate(`[...document.querySelectorAll('.stage .btn')].map((b) => { const { borderTopStyle: style, borderTopWidth: wide } = getComputedStyle(b); return style === 'none' ? 0 : parseFloat(wide); })`);
      check((await borders()).every((wide) => wide === 0), `${id} ${width}: 보통 화면에 테두리가 생겼습니다`);
      await page.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });
      const forced = await borders();
      check(forced.length > 0 && forced.every((wide) => wide >= 1), `${id} ${width}: 테두리가 ${forced}`);
      await page.shot(`contrast-${id}-${width}`);
      await page.tidy(`${id} ${width} 고대비`);
      await page.noSideScroll(`${id} ${width} 고대비`);
      await page.close();
    }
    return openPage();
  });

  test('같은 실패를 되풀이해도 낭독기에 알릴 글이 다시 바뀐다', async () => {
    for (const [id, press, where] of [['consent', '.stage .btn', '.status'], ['disguise', '.door-art', '.spoken'], ['switch', '.leave', '.goal'], ['form', '.weight', '.spoken'], ['away', '.leave', '.reply']]) {
      const page = await openPage({ hash: `#${id}` });
      await page.click(press);
      const [words, count] = await page.evaluate(`(async () => {
        const node = document.querySelector('${where}'); let count = 0; const before = node.textContent.trim();
        new MutationObserver(() => { if (node.textContent !== last) count += 1; last = node.textContent; }).observe(node, { childList: true, characterData: true, subtree: true });
        let last = node.textContent;
        for (let i = 0; i < 3; i += 1) { document.querySelector('${press}').click(); await new Promise((done) => setTimeout(done, 50)); }
        return [before && before === node.textContent.trim(), count]; })()`);
      check(words && count === 3, `${id}: 세 번 더 실패하는 동안 ${count}번 바뀝니다`);
      await page.close();
    }
    return openPage();
  });

  test('링크를 받은 사람에게 보일 설명과 그림, 탭 아이콘이 있고, 밖에서 불러오는 것은 없다', async () => {
    const page = await openPage();
    const of = (selector, name = 'content') => page.evaluate(`document.querySelector(${JSON.stringify(selector)})?.getAttribute('${name}') ?? ''`);
    for (const selector of ['meta[name="description"]', 'meta[property="og:title"]', 'meta[property="og:description"]', 'meta[property="og:url"]', 'meta[name="twitter:card"]']) check((await of(selector)).length > 5, `${selector}가 없습니다`);
    const picture = await of('meta[property="og:image"]');
    const base = 'https://electronicguy97.github.io/room-escape-minigame/';
    check(picture.startsWith(base) && existsSync(path.join(ROOT, picture.slice(base.length))), `그림이 ${picture}`);
    const png = readFileSync(path.join(ROOT, picture.slice(base.length)));
    check([png.readUInt32BE(16), png.readUInt32BE(20)].join() === '1200,630' && png.length < 300000, '그림의 크기가 다릅니다');
    check((await of('link[rel="icon"]', 'href')).startsWith('data:image/'), '탭 아이콘이 없습니다');
    return page;
  });

  test('방의 수를 적은 글이 실제 방 수와 같다', async () => {
    const count = [['one', '한'], ['two', '두'], ['three', '세'], ['four', '네'], ['five', '다섯'], ['six', '여섯'], ['seven', '일곱'], ['eight', '여덟'], ['nine', '아홉']][ids.length - 1];
    const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');
    for (const [text, found, all] of [[read('README.md'), /\b(\w+) small rooms/gi, 1], [read('README.ko.md'), /방 (\S+) 개가/g, 1], [read('index.html'), /\b(\w+) (?:small|lit) rooms/gi, 3]]) {
      const words = [...text.matchAll(found)].map(([, word]) => word.toLowerCase());
      check(words.length === all && words.every((word) => count.includes(word)), `방의 수가 다릅니다: ${words}`);
    }
    return openPage();
  });

  test('틀: 나간 방만 불이 꺼지고 마지막은 새벽이다', async () => {
    const page = await openPage();
    await page.evaluate(`(() => {
      Escape.rooms.length = 0;
      for (const id of ['a', 'b']) Escape.addRoom({ id, title: { en: id, ko: id }, maker: { en: 'Test', ko: '시험' }, art: true, mount(root, api) { root.innerHTML = '<button>1</button>'; root.firstChild.onclick = api.clear; }, solve() {} });
      window.calls = [];
      window.Art = { ...window.Art, building: (o) => { calls.push(o.off.join('') + (o.dawn ? '새벽' : '')); return '<i class="fake"></i>'; } };
    })()`);
    await page.click('.exit-button');
    check(await page.evaluate('!!document.querySelector(".stage.is-art")'), 'stage에 is-art가 없습니다');
    await page.click('.stage button');
    check(await page.evaluate('!!document.querySelector(".cleared > .fake + .cleared-box") && !document.querySelector(".stage")'), '나온 화면에 건물 그림이 없습니다');
    await page.click('.exit-button');
    for (let i = 0; i < 3 && await page.evaluate('document.querySelector(".skip-button").hidden'); i += 1) await page.click('.hint-button');
    await page.click('.skip-button');
    check(await page.evaluate('calls.join()') === 'a,a새벽', `건물 그림을 잘못 부릅니다: ${await page.evaluate('calls.join()')}`);
    return page;
  });

  test('틀: 힌트, 건너뛰기, 고장 난 방, 늦은 clear, 정리 함수', async () => {
    const page = await openPage();
    await page.evaluate(`(() => {
      window.log = [];
      delete window.Art; // these made-up rooms are not in the building picture
      Escape.rooms.length = 0;
      HINTS.a = [{ en: 'One', ko: '하나' }, { en: 'Two', ko: '둘' }, { en: 'Three', ko: '셋' }];
      const same = (words) => ({ en: words, ko: words });
      const blank = { maker: { en: 'Test', ko: '시험' }, solve() {} };
      Escape.addRoom({ ...blank, id: 'a', title: same('A'), mount(root, api) { window.oldClear = api.clear; log.push('mount'); return () => log.push('cleanup'); } });
      Escape.addRoom({ ...blank, id: 'b', title: same('B'), mount() { null.x; } });
      Escape.addRoom({ ...blank, id: 'c', title: same('C'), mount(root, api) { api.clear(); return () => log.push('c'); } });
    })()`);
    await page.click('.exit-button');
    const skipHidden = () => page.evaluate('document.querySelector(".skip-button").hidden');
    for (const [label, hints] of say(
      [['Show a hint (1/3)', 'One'], ['Show a hint (2/3)', 'OneTwo'], ['Show the answer (3/3)', 'OneTwoAnswer: Three']],
      [['힌트 보기 (1/3)', '하나'], ['힌트 보기 (2/3)', '하나둘'], ['답 보기 (3/3)', '하나둘답: 셋']],
    )) {
      check(await page.text('.hint-button') === label, `힌트 버튼 글이 "${label}"이 아닙니다`);
      check(await skipHidden(), '힌트를 다 보기 전에 건너뛰기가 나옵니다');
      await page.click('.hint-button');
      check(await page.text('.hints') === hints, `힌트가 "${hints}"로 나오지 않습니다`);
    }
    check(!(await skipHidden()) && await page.evaluate('document.querySelector(".hint-button").disabled'), '힌트를 다 봐도 건너뛰기가 나오지 않습니다');
    await page.evaluate('window.staleClear = oldClear');
    await page.click('.restart-button');
    await page.evaluate('staleClear()');
    check(!(await page.evaluate(CLEARED)), '지난 방의 clear가 지금 방을 넘깁니다');
    check(await page.evaluate('log.join()') === 'mount,cleanup,mount', '다시 시작할 때 정리 함수를 한 번 부르지 않습니다');
    await page.click('.skip-button');
    check(await page.evaluate('log.join()') === 'mount,cleanup,mount,cleanup', '건너뛸 때 정리 함수를 부르지 않습니다');
    check((await page.text('.stage')).includes(say('broken', '고장')) && !(await skipHidden()), '고장 난 방을 건너뛸 수 없습니다');
    check(page.problems.length === 1, '고장 난 방의 오류가 남지 않습니다');
    page.problems.length = 0;
    await page.click('.skip-button');
    check(await page.evaluate(CLEARED) && await page.evaluate('log.at(-1)') === 'c', 'mount 중에 나온 방을 처리하지 못합니다');
    await page.click('.exit-button');
    const end = await page.text('.cover');
    check(end.includes(say('Hints3', '힌트3번')) && end.includes(say('Skipped rooms2', '건너뛴 방2개')), `마지막 화면의 숫자가 틀립니다: ${end}`);
    return page;
  });
}

if (!only || only === 'runaway') {
  test('runaway: 진짜 마우스로 쫓아가면 다섯 번 뒤 잡힌다', async () => {
    const page = await openPage({ hash: '#runaway', width: 1200, height: 700 });
    const mouse = (type, [x, y], extra = {}) => page.cdp('Input.dispatchMouseEvent', { type, x, y, ...extra });
    const press = async (at) => {
      await mouse('mouseMoved', at);
      await mouse('mousePressed', at, { button: 'left', clickCount: 1 });
      await mouse('mouseReleased', at, { button: 'left', clickCount: 1 });
    };
    const height = () => page.evaluate('document.querySelector(".stage").offsetHeight');
    const before = await height();
    for (let i = 0; i < 5; i += 1) {
      await press(await page.center('.stage .btn'));
      check(!(await page.evaluate(CLEARED)), `${i + 1}번 만에 잡혔습니다`);
      await sleep(550);
      await page.shot(`runaway-chase-${i + 1}`);
    }
    check(await height() === before, '쫓는 동안 방 높이가 달라집니다');
    await press(await page.center('.stage .btn'));
    await page.until(CLEARED, '지친 버튼을 눌러도 나오지 못합니다');
    return page;
  });

  test('runaway: 손가락으로 눌러도 다섯 번 뒤 잡힌다', async () => {
    const page = await openPage({ hash: '#runaway', width: 360, touch: true });
    const height = () => page.evaluate('document.querySelector(".stage")?.offsetHeight');
    const before = await height();
    let taps = 0;
    while (!(await page.evaluate(CLEARED)) && taps < 12) {
      const [x, y] = await page.center('.stage .btn');
      await page.cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await page.cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      taps += 1;
      await sleep(550);
      await page.shot(`runaway-tap-${taps}`);
      if (taps === 5) check(await height() === before, '좁은 화면에서 방 높이가 달라집니다');
    }
    check(taps === 6, `손가락으로 ${taps}번 눌렀습니다(6번이어야 함)`);
    return page;
  });

  test('runaway: 움직임을 줄여도 지치는 모습이 단계마다 다르다', async () => {
    const page = await openPage({ hash: '#runaway', width: 360 });
    await page.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    const looks = [];
    for (let i = 0; i <= 5; i += 1) {
      if (i) {
        const [x, y] = await page.center('.stage .btn');
        await page.cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
        await sleep(330);
      }
      looks.push(await page.evaluate(`[...document.querySelectorAll('.stage .runner img')].filter((i) => i.offsetWidth).map((i) => i.dataset.art).join()`));
    }
    check(new Set(looks).size === 6, `모습이 ${new Set(looks).size}가지뿐입니다`);
    await page.shot('runaway-reduced');
    return page;
  });

  for (const [name, key, code, text] of [['Enter', 'Enter', 13, '\r'], ['Space', ' ', 32, ' ']]) {
    test(`runaway: 키보드 Tab, ${name}로 바로 나간다`, async () => {
      const page = await openPage({ hash: '#runaway' });
      await page.key('Tab', 9);
      check(await page.text(':focus') === say('OK', '확인'), 'Tab을 눌러도 확인 버튼으로 가지 않습니다');
      await page.key(key, code, text);
      await page.until(CLEARED, '키보드로 눌러도 나오지 못합니다');
      return page;
    });
  }
}

if (!only || only === 'away') {
  const NOTICE = '!!document.querySelector(".asking").checkVisibility({ visibilityProperty: true })';
  const asks = (page) => page.evaluate(NOTICE);
  const seconds = async (page) => Number((await page.text('.asking')).match(/\d+/)?.[0]);
  const pass = (page, ms) => page.evaluate(`pass(${ms})`);
  const inRoom = (page) => page.evaluate('!!document.querySelector(".room-away")');
  const enter = (more) => openPage({ hash: '#away', ...more });
  const esc = (page) => page.key('Escape', 27);

  test('away: 안 누르면 재지 않고, 무엇을 눌러도 7초에 안내가 뜨고 17초에 나간다', async () => {
    const page = await enter();
    await pass(page, 60000);
    check(await inRoom(page) && !(await asks(page)), '아무것도 안 눌렀는데 시간을 잽니다');
    await page.close();
    for (const button of ['.leave', '.longer', '.staff']) {
      const one = await enter();
      await one.click(button);
      await pass(one, 6950);
      check(!(await asks(one)), `${button}: 7초가 안 됐는데 안내가 떴습니다`);
      await pass(one, 50);
      check(await asks(one) && await seconds(one) === 10, `${button}: 7초에 안내가 뜨지 않습니다`);
      await pass(one, 9950);
      check(await inRoom(one) && await seconds(one) === 1, `${button}: 17초가 안 됐는데 나갔거나 남은 시간이 틀립니다`);
      await pass(one, 50);
      check(await one.evaluate(CLEARED), `${button}: 17초에 나가지 않습니다`);
      await one.close();
    }
    return enter();
  });

  test('away: 16초에 누르면 처음부터 다시 잰다', async () => {
    const page = await enter();
    await page.click('.leave');
    for (const button of ['.staff', '.stay', '.longer']) {
      await pass(page, 16000);
      await page.click(button);
      check(await inRoom(page) && !(await asks(page)), `${button}: 눌러도 안내가 닫히지 않습니다`);
      await pass(page, 6950);
      check(!(await asks(page)), `${button}: 처음부터 다시 재지 않습니다`);
      await page.click(button);
    }
    await pass(page, 16950);
    check(await inRoom(page), '너무 일찍 나갔습니다');
    await pass(page, 50);
    check(await page.evaluate(CLEARED), '17초를 기다려도 나가지 않습니다');
    return page;
  });

  test('away: 다섯 번째 누름부터 한 줄이 더 붙고, 안내의 버튼과 Esc도 센다', async () => {
    const more = say('Every press tells the lounge you\'re still using it.', '누르실 때마다 아직 이용 중인 것으로 칩니다.');
    const page = await enter();
    for (const [i, button] of ['.leave', '.longer', '.staff', '.leave', '.staff'].entries()) {
      check(await page.text('.more') === '', `${i}번 눌렀는데 벌써 붙습니다`);
      await page.click(button);
    }
    check(await page.text('.more') === more, '다섯 번째에 붙지 않습니다');
    await page.click('.leave');
    check(await page.text('.more') === more, '여섯 번째에 사라집니다');
    await page.click('.restart-button');
    check(await page.text('.more') === '', '방을 다시 시작해도 남습니다');
    await page.click('.leave'); // 1
    await pass(page, 7000);
    await page.click('.stay'); // 2
    await pass(page, 7000);
    await esc(page); // 3
    await esc(page); // no notice, so it does not count
    for (let n = 0; n < 2; n += 1) await page.click('.hint-button');
    for (const lang of say(['ko', 'en'], ['en', 'ko'])) await page.click(`.lang[lang=${lang}]`);
    await page.click('.stage .panel');
    await page.click('.leave'); // 4
    check(await page.text('.more') === '', '세지 않을 것을 셌습니다');
    await pass(page, 7000);
    await esc(page); // 5
    check(await page.text('.more') === more, '안내의 버튼이나 Esc를 세지 않습니다');
    return page;
  });

  test('away: 누른 버튼마다 제 글이 나오고, 안내가 떠도 남아 있다', async () => {
    const page = await enter();
    for (const [button, words] of [
      ['.leave', say('You\'re using the lounge right now. You can only leave when you\'re not using it.', '지금 이용 중이십니다. 이용 중인 분은 내보내 드릴 수 없습니다.')],
      ['.longer', say('We\'ve added 30 minutes. You seem to like it here.', '30분 늘려 드렸습니다. 마음에 드신 것 같아서요.')],
      ['.staff', say('There\'s no staff here. We\'ve noted that you\'re still around.', '여기는 직원이 없습니다. 아직 계신다고 적어 두었습니다.')],
      ['.stay', say('Oh, you\'re here. Take your time.', '계셨군요. 편히 계세요.')],
    ]) {
      await page.click(button);
      check(await page.text('.reply') === words, `${button}: ${await page.text('.reply')}`);
      await pass(page, 7000);
      check(await asks(page) && await page.text('.reply') === words, `${button}: 안내가 뜨자 앞의 글이 사라집니다`);
    }
    return page;
  });

  test('away: Esc는 안내가 떠 있을 때만 다시 재고, 다른 키는 아무 일도 하지 않는다', async () => {
    const page = await enter();
    await esc(page);
    await pass(page, 20000);
    check(await inRoom(page) && !(await asks(page)) && await page.text('.reply') === '', '누르기 전의 Esc가 시간을 재게 합니다');
    await page.click('.leave');
    await pass(page, 5000);
    await esc(page);
    await pass(page, 1950);
    check(!(await asks(page)), '안내가 일찍 떴습니다');
    await pass(page, 50);
    check(await asks(page), '안내 전의 Esc가 다시 재게 합니다');
    await pass(page, 5000);
    for (const [key, code] of [['a', 65], ['Shift', 16], ['ArrowDown', 40], ['Tab', 9]]) await page.key(key, code);
    check(await asks(page) && await seconds(page) === 5, '다른 키가 안내를 닫습니다');
    await esc(page);
    check(!(await asks(page)) && await page.text('.reply') === say('Oh, you\'re here. Take your time.', '계셨군요. 편히 계세요.'), 'Esc가 "아직 있어요"와 다릅니다');
    await pass(page, 16950);
    check(await inRoom(page), 'Esc 뒤에 처음부터 다시 재지 않습니다');
    await pass(page, 50);
    check(await page.evaluate(CLEARED), '나가지 않습니다');
    return page;
  });

  test('away: 키보드만으로 끝까지 하고, 초점은 안내가 뜰 때 그대로 있다', async () => {
    const at = (page) => page.evaluate('document.activeElement.className.split(" ").at(-1)');
    const page = await enter({ width: 360, height: 640 });
    await page.key('Tab', 9);
    check(await at(page) === 'leave', `Tab을 누르면 ${await at(page)}`);
    await page.key('Enter', 13, '\r');
    check(await page.text('.reply') !== '', 'Enter로 눌리지 않습니다');
    await page.key('Tab', 9);
    await page.key('Tab', 9);
    await page.key(' ', 32, ' ');
    check(await at(page) === 'staff', `초점이 ${await at(page)}`);
    await pass(page, 7000);
    check(await asks(page) && await at(page) === 'staff', '안내가 뜨자 초점이 옮겨 갔습니다');
    await page.key('Tab', 9);
    check(await at(page) === 'stay', `안내의 버튼에 닿지 않습니다: ${await at(page)}`);
    await page.key(' ', 32, ' ');
    check(!(await asks(page)) && await at(page) === 'leave', `닫힌 뒤 초점이 ${await at(page)}`);
    await page.key('Tab', 9);
    await pass(page, 7000);
    await esc(page);
    check(!(await asks(page)) && await at(page) === 'longer', `Esc로 닫자 초점이 ${await at(page)}`);
    await page.key('Tab', 9);
    await page.key('Tab', 9);
    check(await at(page) === 'hint-button', `안 뜬 안내의 버튼에 멈춥니다: ${await at(page)}`);
    await pass(page, 17000);
    check(await page.evaluate(CLEARED) && await at(page) === 'exit-button', '나간 뒤 초점이 다음 버튼에 없습니다');
    await page.evaluate('late(600)');
    await page.key('Enter', 13, '\r');
    check(await page.text('.cover-title') === say('You made it out', '밖으로 나왔습니다'), '키보드로 끝 화면에 가지 못합니다');
    return page;
  });

  test('away: 힌트, 언어, 빈 곳, 마우스는 시간을 바꾸지 않고, 언어를 바꾸면 안내와 알림이 함께 바뀐다', async () => {
    const page = await enter({ width: 1200, height: 700 });
    const [here, there] = say(['en', 'ko'], ['ko', 'en']);
    const touch = async () => {
      await page.click('.hint-button');
      await page.click(`.lang[lang=${there}]`);
      await page.click(`.lang[lang=${here}]`);
      for (const [x, y] of [[300, 300], [90, 250], [1190, 400]]) for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await page.cdp('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 });
    };
    await touch();
    await pass(page, 20000);
    check(await inRoom(page) && !(await asks(page)), '방 밖의 것을 눌렀는데 재기 시작했습니다');
    await page.click('.leave');
    await pass(page, 4000);
    await touch();
    await pass(page, 2950);
    check(!(await asks(page)), '안내가 일찍 떴습니다');
    await pass(page, 50);
    check(await asks(page), '시간이 밀렸습니다');
    await pass(page, 4000);
    await touch();
    check(await asks(page) && await seconds(page) === 6, '안내가 닫혔거나 시간이 바뀌었습니다');
    await page.click(`.lang[lang=${there}]`);
    const now = await page.evaluate('[".reply", ".asking", ".stay", ".spoken"].map((s) => document.querySelector(s).textContent)');
    for (const words of now) check(words && /[가-힣]/.test(words) === (there === 'ko'), `언어가 바뀌지 않은 글: "${words}"`);
    check(now[1].includes('6') && now[3].includes('6'), `바뀐 글의 남은 시간이 틀립니다: ${now}`);
    await pass(page, 5950);
    check(await inRoom(page), '언어를 바꾸자 시간이 줄었습니다');
    await pass(page, 50);
    check(await page.evaluate(CLEARED), '언어를 바꾸자 시간이 늘었습니다');
    const screen = () => page.evaluate('document.querySelector(".cleared").innerHTML.replace(/>[^<]+</g, "><")');
    const before = [await screen(), await page.text('.cleared-why')];
    await page.click(`.lang[lang=${here}]`);
    await pass(page, 20000);
    check(await screen() === before[0] && await page.text('.cleared-why') !== before[1], '나온 뒤 언어를 바꾸자 화면이 달라집니다');
    return page;
  });

  test('away: 숨은 탭에서는 멈추고, 돌아오면 이어서 잰다', async () => {
    const page = await enter();
    const hide = (hidden) => page.evaluate(`Object.defineProperty(document, 'hidden', { value: ${hidden}, configurable: true }); document.dispatchEvent(new Event('visibilitychange'))`);
    await page.click('.leave');
    await pass(page, 3000);
    await hide(true);
    await pass(page, 60000);
    await page.evaluate('late(60000)');
    await hide(false);
    check(await inRoom(page) && !(await asks(page)), '숨은 동안 시간이 갔습니다');
    await pass(page, 3950);
    check(!(await asks(page)), '돌아오자 안내가 일찍 떴습니다');
    await pass(page, 50);
    check(await asks(page), '돌아온 뒤 이어서 재지 않습니다');
    await pass(page, 4000);
    await hide(true);
    await pass(page, 60000);
    await page.evaluate('late(60000)');
    await hide(false);
    check(await asks(page) && await seconds(page) === 6, `안내가 뜬 채 숨은 동안 시간이 갔습니다: ${await seconds(page)}`);
    await pass(page, 5950);
    check(await inRoom(page), '돌아오자 일찍 나갔습니다');
    await pass(page, 50);
    check(await page.evaluate(CLEARED), '나가지 않습니다');
    return page;
  });

  test('away: 늦게 온 누름은 이미 다 된 시간을 되돌리지 못하고, 잠들었다 깨도 안내부터 뜬다', async () => {
    const page = await enter();
    await page.click('.leave');
    await page.evaluate('late(3600000); pass(50)');
    check(await inRoom(page) && await asks(page) && await seconds(page) >= 9, '안내를 보기 전에 나갔습니다');
    await page.evaluate(`late(10000); document.querySelector('.stay').click()`);
    check(await page.evaluate(CLEARED), '시간이 다 됐는데 누름이 먼저입니다');
    return page;
  });

  test('away: 낭독기에는 안내가 뜰 때 한 번만 알리고, 찾아가면 지금 남은 초가 읽힌다', async () => {
    const page = await enter();
    await page.evaluate(`{ window.said = []; const node = document.querySelector('.spoken');
      new MutationObserver(() => said.push(node.textContent)).observe(node, { childList: true, characterData: true, subtree: true }); }`);
    const said = async () => { await sleep(20); return page.evaluate('said.splice(0)'); };
    const alive = await page.evaluate('[...document.querySelectorAll(".stage [aria-live]")].map((n) => n.contains(document.querySelector(".asking")))');
    check(alive.length === 2 && !alive.includes(true), '1초마다 바뀌는 글이 알림 자리 안에 있습니다');
    await page.click('.leave');
    check((await said()).length === 0, '안내가 뜨기 전에 알립니다');
    for (let n = 0; n < 2; n += 1) {
      const numbers = [];
      await pass(page, 7000);
      for (let i = 0; i < 9; i += 1) { numbers.push(await seconds(page)); await pass(page, 1000); }
      check(numbers.join() === '10,9,8,7,6,5,4,3,2', `남은 시간이 ${numbers}`);
      const heard = await said();
      check(heard.length === 1 && heard[0].includes('10'), `알림 자리의 글이 ${heard.length}번 바뀌었습니다: ${heard}`);
      check(await page.text('.asking') === say('It looks like you\'ve gone. We\'ll see you out in 1 second.', '자리를 비우신 것 같습니다. 1초 뒤 밖으로 모십니다.'), await page.text('.asking'));
      const { nodes } = await page.cdp('Accessibility.getFullAXTree');
      check(nodes.some((node) => !node.ignored && node.role?.value === 'StaticText' && node.name?.value === say('It looks like you\'ve gone. We\'ll see you out in 1 second.', '자리를 비우신 것 같습니다. 1초 뒤 밖으로 모십니다.')), '찾아가도 지금 남은 초가 읽히지 않습니다');
      await page.click('.stay');
      check((await said()).join() === '' && await page.text('.spoken') === '', '닫힌 안내의 알림이 남습니다');
    }
    return page;
  });

  test('away: 안내가 떠도 버튼이 밀리지 않고, 작은 화면에서도 안내와 버튼이 보인다', async () => {
    for (const [width, height] of [[320, 256], [320, 568], [667, 375], [768, 1024], [1200, 700]]) {
      const page = await enter({ width, height, touch: width < 1100 });
      const places = () => page.evaluate('[".leave", ".longer", ".staff", ".hint-button"].map((s) => { const b = document.querySelector(s).getBoundingClientRect(); return [b.left, b.top + scrollY].map(Math.round).join() }).join(" ")');
      const seen = (selector) => page.evaluate(`(() => { const b = document.querySelector('${selector}').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth; })()`);
      await page.shot(`away-${width}x${height}-start`);
      await page.evaluate(`document.querySelector('.leave').scrollIntoView({ block: 'end' })`);
      for (let n = 0; n < 5; n += 1) await page.click('.leave');
      const before = await places();
      check(await seen('.reply') && await seen('.more'), `${width}x${height}: 누른 뒤의 글이 화면 밖에 있습니다`);
      await page.shot(`away-${width}x${height}-pressed`);
      await pass(page, 7000);
      check(await places() === before, `${width}x${height}: 안내가 뜨자 버튼이 밀립니다 (${before} -> ${await places()})`);
      check(await seen('.asking') && await seen('.stay'), `${width}x${height}: 안내나 그 버튼이 화면 밖에 있습니다`);
      await page.tidy(`${width}x${height} 안내가 뜬 뒤`);
      await page.noSideScroll(`${width}x${height}`);
      if (shotDir) await sleep(400); // it comes in three steps
      await page.shot(`away-${width}x${height}-notice`);
      await page.evaluate(`document.querySelector('.stay').focus()`);
      await page.key('Enter', 13, '\r');
      check(await page.evaluate('document.activeElement.matches(".leave")') && await seen('.leave') && await seen('.reply'), `${width}x${height}: 안내를 닫은 뒤 초점이 간 버튼이나 글이 화면 밖에 있습니다`);
      await page.close();
    }
    return enter();
  });

  test('away: 시간이 내보낸 직후의 누름은 까닭 화면을 넘기지 않는다', async () => {
    const keyed = async (page, key, type, autoRepeat = false) => page.cdp('Input.dispatchKeyEvent', { type, key, code: key === ' ' ? 'Space' : key, windowsVirtualKeyCode: key === ' ' ? 32 : 13, ...(type === 'keyDown' && { text: key === ' ' ? ' ' : '\r', autoRepeat }) });
    const out = (page) => page.evaluate(`${CLEARED} && document.activeElement.className === 'exit-button'`);
    const ended = (page) => page.evaluate('!!document.querySelector(".is-ending")');
    for (const [key, code, text] of [['Enter', 13, '\r'], [' ', 32, ' ']]) for (const button of ['.leave', '.stay']) {
      const what = `${key === ' ' ? 'Space' : key} ${button}`;
      const page = await enter();
      const leave = async () => {
        await page.click('.leave');
        await pass(page, 7000);
        await page.evaluate(`document.querySelector('${button}').focus()`);
        await pass(page, 10000);
        check(await out(page), `${what}: 나온 화면이 아닙니다`);
      };
      await leave();
      await page.key(key, code, text);
      await page.evaluate('late(550)');
      await page.key(key, code, text);
      check(await out(page), `${what}: 나온 직후의 누름이 까닭 화면을 넘깁니다`);
      check(await page.evaluate('!document.querySelector(".exit-button").matches(":disabled, [aria-disabled]")'), '다음 버튼이 다르게 읽힙니다');
      await page.evaluate('late(50)');
      await page.key(key, code, text);
      check(await ended(page), `${what}: 잠깐 뒤에도 눌리지 않습니다`);
      await page.close();

      // Held down since before the way out, and then since just after it.
      for (const early of [true, false]) {
        const held = await enter();
        await held.click('.leave');
        await pass(held, 7000);
        await held.evaluate(`document.querySelector('${button}').focus()`);
        await pass(held, 9950);
        if (early) await held.evaluate('late(50)'); // the time is up, and no tick has seen it yet
        else await pass(held, 50);
        await keyed(held, key, 'keyDown');
        if (early && key === ' ') await pass(held, 50);
        check(await out(held), `${what}: 나온 화면이 아닙니다`);
        for (let n = 0; n < 4; n += 1) { await held.evaluate('late(300)'); await keyed(held, key, 'keyDown', true); }
        await keyed(held, key, 'keyUp');
        check(await out(held), `${what}: 누르고 있자 까닭 화면이 넘어갑니다`);
        await held.key(key, code, text);
        check(await ended(held), `${what}: 떼었다가 다시 눌러도 눌리지 않습니다`);
        await held.close();
      }
    }

    const page = await enter({ width: 320, height: 568, touch: true });
    const tap = async ([x, y]) => {
      await page.cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await page.cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(100);
    };
    await page.click('.leave');
    await page.evaluate('scrollTo(0, 0)');
    const box = (selector) => page.evaluate(`(() => { const { left, top, right, bottom } = document.querySelector('${selector}').getBoundingClientRect(); return [left, top, right, bottom]; })()`);
    const was = await box('.leave');
    await pass(page, 7000);
    await page.evaluate('scrollTo(0, 0)');
    await pass(page, 10000);
    // The reason is short: put the button where the other one was, so that there is something to see.
    const above = (await box('.exit-button'))[1];
    await page.evaluate(`{ const button = document.querySelector('.exit-button'); button.style.position = 'relative'; button.style.top = '${was[1] - above}px'; }`);
    const now = await box('.exit-button');
    const place = [0, 1].map((i) => (Math.max(was[i], now[i]) + Math.min(was[i + 2], now[i + 2])) / 2); // where the two buttons share the screen
    check(await page.evaluate(`document.elementFromPoint(${place}).className`) === 'exit-button', '다음 버튼이 나가기가 있던 자리에 없어 볼 것이 없습니다');
    await tap(place);
    check(await out(page), '손가락: 나온 직후의 누름이 까닭 화면을 넘깁니다');
    await page.evaluate('late(600)');
    await tap(place);
    check(await ended(page), '손가락: 잠깐 뒤에도 눌리지 않습니다');
    return page;
  });

  test('away: 시간이 내보낸 뒤 낭독기가 누르는 것도 잠깐 뒤에는 된다', async () => {
    const page = await enter();
    await page.click('.leave');
    await pass(page, 7000);
    await pass(page, 10000);
    await page.key('Enter', 13, '\r');
    await page.click('.exit-button');
    check(await page.evaluate(CLEARED), '바로 넘어갑니다');
    await page.evaluate('late(600)');
    await page.click('.exit-button'); // a click with no key or finger before it
    check(await page.evaluate('!!document.querySelector(".is-ending")'), '눌리지 않습니다');
    await page.close();

    const other = await enter();
    await other.click('.leave');
    await pass(other, 7000);
    await pass(other, 10000);
    await other.key('Shift', 16); // a key that presses nothing
    await other.evaluate('late(600)');
    await other.click('.exit-button');
    check(await other.evaluate('!!document.querySelector(".is-ending")'), '다른 키를 누른 뒤에는 눌리지 않습니다');
    return other;
  });

  test('away: 처음부터 다시 하거나 새로고침하면 재지 않는 상태로 돌아간다', async () => {
    const page = await enter();
    for (const again of [() => page.click('.restart-button'), async () => {
      await page.evaluate('window.old = true; location.reload()');
      await page.until('!window.old && document.readyState === "complete" && !!document.querySelector(".room-away")', '다시 열리지 않습니다');
    }]) {
      await page.click('.leave');
      await pass(page, 12000);
      check(await asks(page), '안내가 뜨지 않습니다');
      await again();
      await pass(page, 60000);
      check(await inRoom(page) && !(await asks(page)) && await page.text('.reply') === '', '앞에서 재던 시간이 이어집니다');
    }
    return page;
  });
}

// ---- Run, a few pages at a time

const started = Date.now();
const failed = [];
const queue = tests.filter(({ name }) => !named || new RegExp(named).test(name));
const all = queue.length;
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let t = queue.shift(); t; t = queue.shift()) {
    try {
      const page = await t.run();
      page.problems.push(...(await page.evaluate('strays')).map((words) => `다른 언어의 글: ${words}`));
      check(page.problems.length === 0, page.problems.join('\n    '));
      await page.close();
      console.log(`통과  ${t.name}`);
    } catch (error) {
      failed.push(t.name);
      console.log(`실패  ${t.name}\n    ${error.message}`);
    }
  }
}));
if (!only && missing.length) console.log(`아직 없는 방: ${missing.join(', ')}`);
if (plain.length) console.log(`아직 그림을 넣지 않은 방: ${plain.join(', ')}`);
if (hintless.length) console.log(`힌트가 아직 없는 방: ${hintless.join(', ')}`);
console.log(`${all}개 중 ${all - failed.length}개 통과, ${((Date.now() - started) / 1000).toFixed(1)}초`);

send('Browser.close').catch(() => {}); // the browser can be gone before it answers
await new Promise((resolve) => (browser.exitCode === null ? browser.on('exit', resolve) : resolve()));
if (!packed && !only && existsSync(OUTPUT) && readFileSync(OUTPUT, 'utf8') !== build()) console.log('합친 파일이 지금 소스와 다릅니다. node build.mjs로 다시 만드세요.');
rmSync(alone, { recursive: true, force: true });
try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* temp folder, the system clears it */ }
process.exit(failed.length ? 1 : 0);
