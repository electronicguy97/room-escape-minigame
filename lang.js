// English or Korean. Every text on the screen is a pair, { en, ko }, and each side can be a function.
// Changing the language rewrites the texts in place, so nothing the player has done is lost.
(function () {
  const KEY = 'room-escape-minigame/lang';
  const NAMES = { en: 'English', ko: '한국어' };
  const GROUP = { en: 'Language', ko: '언어' };
  const kept = new WeakMap(); // node -> { text: [pair, ...args], 'aria-label': [pair, ...args] }
  const twice = new WeakSet(); // nodes that say the same once more, see tell
  let now = 'en';
  try {
    if (localStorage.getItem(KEY) === 'ko') now = 'ko';
  } catch { /* the browser may keep nothing; then every visit starts in English */ }

  const isPair = (it) => it !== null && typeof it === 'object' && 'en' in it;

  // An argument can be a pair too, for example the name of a thing inside a sentence.
  function say(pair, ...args) {
    const words = pair[now];
    return typeof words === 'function' ? words(...args.map((arg) => (isPair(arg) ? say(arg) : arg))) : words;
  }

  function write(node, place) {
    const words = say(...kept.get(node)[place]) + (place === 'text' && twice.has(node) ? '\u00a0' : '');
    if (place !== 'text') node.setAttribute(place, words);
    else if (node.textContent !== words) node.textContent = words;
  }

  function keep(node, place, said) {
    kept.set(node, { ...kept.get(node), [place]: said });
    write(node, place);
  }

  // Without a pair the node is emptied.
  function text(node, pair, ...args) {
    twice.delete(node);
    if (pair) { keep(node, 'text', [pair, ...args]); return; }
    const { text: gone, ...rest } = kept.get(node) ?? {};
    kept.set(node, rest);
    node.textContent = '';
  }

  // For what a screen reader has to say also when it is the same as the last time: only a text that changes is read out.
  function tell(node, pair, ...args) {
    const before = node.textContent;
    text(node, pair, ...args);
    if (!pair || node.textContent !== before) return;
    twice.add(node);
    write(node, 'text');
  }

  // Fills <p data-text="a.b"> with words.a.b, and data-label the same way for screen readers.
  function fill(root, words) {
    const find = (path) => path.split('.').reduce((at, key) => at[key], words);
    for (const node of root.querySelectorAll('[data-text]')) text(node, find(node.dataset.text));
    for (const node of root.querySelectorAll('[data-label]')) keep(node, 'aria-label', [find(node.dataset.label)]);
  }

  function set(lang) {
    now = lang;
    try { localStorage.setItem(KEY, lang); } catch { /* see above */ }
    document.documentElement.lang = lang;
    for (const node of document.querySelectorAll('*')) {
      for (const place of Object.keys(kept.get(node) ?? {})) write(node, place);
    }
    for (const button of document.querySelectorAll('.lang')) button.setAttribute('aria-pressed', button.lang === lang);
    document.dispatchEvent(new Event('langchange'));
  }

  function buttons() {
    const group = document.createElement('div');
    group.className = 'langs';
    group.setAttribute('role', 'group');
    keep(group, 'aria-label', [GROUP]);
    group.append(...Object.entries(NAMES).map(([lang, name]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'lang';
      button.lang = lang;
      button.textContent = name;
      button.setAttribute('aria-pressed', lang === now);
      button.addEventListener('click', () => set(lang));
      return button;
    }));
    return group;
  }

  document.documentElement.lang = now;
  window.Lang = { text, tell, fill, buttons, label: (node, pair, ...args) => keep(node, 'aria-label', [pair, ...args]) };
})();
