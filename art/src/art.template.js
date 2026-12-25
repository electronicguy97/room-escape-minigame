// Made by art/src/build.py. Do not edit art.js by hand; edit the source and build again.
// Usage is described in RULES.md, section 5.
(function () {
  // name: [x, y, width, height, picture], in cells of a 400x200 room.
  // name:ko is the same picture with Korean words painted in it.
  const PICTURES = {
/*PICTURES*/
  };
  // Clickable regions of a room picture: [x, y, width, height].
  const SPOTS = {
    'disguise/door': [279, 29, 56, 111],
    'disguise/mat': [267, 144, 84, 24],
    'form/plate': [130, 82, 92, 30],
  };

  const find = (table, name) => {
    if (!table[name]) throw new Error(`art.js에 없는 이름: ${name}`);
    return table[name];
  };
  const picture = (name) => (document.documentElement.lang === 'ko' && PICTURES[`${name}:ko`]) || find(PICTURES, name);
  const at = ([x, y, w, h]) => `--x:${x};--y:${y};--w:${w};--h:${h}`;

  // A picture that sits at its own place in the room. It starts hidden unless shown is true.
  const sprite = (name, shown = false) => {
    const now = picture(name);
    return `<img class="at sprite" data-art="${name}" src="${now[4]}" alt="" draggable="false" style="${at(now)}"${shown ? '' : ' hidden'}>`;
  };
  // A picture used like a normal image, for example inside a button.
  const pic = (name) => {
    const [, , w, h, src] = find(PICTURES, name);
    return `<img class="pic" data-art="${name}" src="${src}" alt="" draggable="false" style="--w:${w};--h:${h}">`;
  };
  const spot = (name) => `style="${at(find(SPOTS, name))}"`;
  const show = (root, name, on = true) => {
    root.querySelector(`[data-art="${name}"]`).hidden = !on;
  };
  const back = (name) => `<img class="back" data-back="${name}" src="${picture(name)[4]}" alt="" draggable="false">`;
  const scene = (id, inside = '') => `<div class="scene"><div class="art">${back(id)}${inside}</div></div>`;
  const building = ({ off = [], dawn = false } = {}) => `<div class="scene building" aria-hidden="true"><div class="art">${
    back(dawn ? 'building/dawn' : 'building')}${off.map((id) => sprite(`building/off-${id}`, true)).join('')}</div></div>`;

  // Swaps the pictures with words in them when the language changes.
  document.addEventListener('langchange', () => {
    for (const img of document.querySelectorAll('[data-art], [data-back]')) {
      const name = img.dataset.art ?? img.dataset.back;
      if (!PICTURES[`${name}:ko`]) continue;
      const now = picture(name);
      img.src = now[4];
      if (img.dataset.art) img.setAttribute('style', at(now));
    }
  });

  window.Art = { scene, sprite, pic, spot, show, building };
})();
