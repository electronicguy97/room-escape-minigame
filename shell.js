// Game frame: start screen, room order, hints, skipping and the ending.
// index.html#<room id> opens the game directly at that room.
(function () {
  const WORDS = {
    title: { en: 'Room Escape Minigame', ko: '방탈출 미니게임' },
    about: {
      en: (n) => `This building has ${n} rooms, and none of them are very helpful. Each one asks you to do a single thing. Do it and you get out, and the light goes off behind you.`,
      ko: (n) => `이 건물의 방 ${n}개는 화면이 조금씩 불친절합니다. 방마다 할 일 하나를 해내면 나가고, 나간 방은 불이 꺼집니다.`,
    },
    stuck: { en: 'Stuck? Open a hint. The hints never lie.', ko: '막히면 힌트를 여세요. 힌트는 속이지 않습니다.' },
    enter: { en: 'Enter', ko: '들어가기' },
    doors: { en: 'Rooms', ko: '방 순서' },
    door: { en: (n, state) => `Room ${n}, ${state}`, ko: (n, state) => `${n}번 방, ${state}` },
    states: {
      closed: { en: 'not opened yet', ko: '아직 닫힘' },
      open: { en: 'you got out', ko: '나옴' },
      skipped: { en: 'skipped', ko: '건너뜀' },
      now: { en: 'you are here', ko: '지금 여기' },
    },
    roomTitle: { en: (n, title) => `Room ${n}. ${title}`, ko: (n, title) => `${n}번 방. ${title}` },
    broken: { en: 'This room is broken. You can skip it with the button below.', ko: '이 방은 고장 났습니다. 아래 버튼으로 건너뛸 수 있습니다.' },
    out: { en: 'You got out!', ko: '나왔습니다.' },
    next: { en: 'Next room', ko: '다음 방' },
    outside: { en: 'Go outside', ko: '밖으로' },
    ending: { en: 'You made it out', ko: '밖으로 나왔습니다' },
    time: { en: 'Time', ko: '걸린 시간' },
    seconds: { en: (s) => `${s} sec`, ko: (s) => `${s}초` },
    minutes: { en: (m, s) => `${m} min ${s} sec`, ko: (m, s) => `${m}분 ${s}초` },
    hints: { en: 'Hints', ko: '힌트' },
    hintCount: { en: (n) => `${n}`, ko: (n) => `${n}번` },
    skips: { en: 'Skipped rooms', ko: '건너뛴 방' },
    skipCount: { en: (n) => `${n}`, ko: (n) => `${n}개` },
    skippedBy: { en: (maker) => `${maker}, skipped`, ko: (maker) => `${maker}, 건너뜀` },
    again: { en: 'Play again', ko: '처음부터 다시' },
    hint: { en: (n, all) => `Show a hint (${n}/${all})`, ko: (n, all) => `힌트 보기 (${n}/${all})` },
    answer: { en: (n, all) => `Show the answer (${n}/${all})`, ko: (n, all) => `답 보기 (${n}/${all})` },
    hintless: { en: 'Show a hint', ko: '힌트 보기' },
    hintsDone: { en: 'No more hints', ko: '힌트 끝' },
    noHints: { en: 'This room has no hints yet.', ko: '이 방에는 아직 힌트가 없습니다.' },
    theAnswer: { en: (hint) => `Answer: ${hint}`, ko: (hint) => `답: ${hint}` },
    restart: { en: 'Restart room', ko: '방 처음부터' },
    skip: { en: 'Skip this room', ko: '이 방 건너뛰기' },
  };
  const MOMENT_MS = 600;
  const rooms = [];
  window.Escape = { rooms, words: WORDS, addRoom: (room) => rooms.push(room) };

  const $ = (selector) => document.querySelector(selector);
  const frame = $('.frame');
  const roomTitle = $('.room-title');
  const main = $('main');
  const foot = $('.frame-foot');
  const hintButton = $('.hint-button');
  const skipButton = $('.skip-button');
  const hintList = $('.hints');

  let index = -1;       // -1 on the start screen, rooms.length on the ending
  let results = [];     // 'open' or 'skipped' per finished room
  let hintsSeen = 0;
  let startedAt = 0;
  let took = null;      // seconds, once the ending was reached
  let leaveRoom = () => {};

  // This tab keeps the run, so loading the page again goes on where it was. A browser that keeps nothing starts over, as before.
  const KEY = 'room-escape-minigame/run';
  const order = () => rooms.map(({ id }) => id).join();
  function save() {
    const run = { rooms: order(), hash: location.hash, index, results, hints: hintsSeen, shown: hintList.children.length, at: startedAt, took };
    try { sessionStorage.setItem(KEY, JSON.stringify(run)); } catch { /* nothing is kept */ }
  }
  function forget() {
    try { sessionStorage.removeItem(KEY); } catch { /* nothing was kept */ }
  }
  // Goes back into the run of this tab. False when there is none, or it is not from this version of the game.
  function goOn() {
    let run;
    try { run = JSON.parse(sessionStorage.getItem(KEY)); } catch { return false; }
    const count = (n, most) => Number.isInteger(n) && n >= 0 && n <= most;
    // A run from when there were seven rooms goes on: the eighth comes after them.
    if (run?.rooms !== order() && run?.rooms !== order().replace(/,away$/, '')) return false;
    const ids = run.rooms.split(',');
    const allHints = rooms.reduce((sum, { id }) => sum + ((window.HINTS || {})[id]?.length ?? 0), 0);
    if (run.hash !== location.hash || !count(run.index, ids.length) || !count(run.hints, allHints) || !count(run.shown, Math.min(run.hints, (window.HINTS || {})[ids[run.index]]?.length ?? 9))
      || !count(run.at, Infinity) || (run.index === ids.length ? !count(run.took, Infinity) || run.results?.length !== run.index : run.took !== null) || !Array.isArray(run.results) || run.results.length > ids.length
      || !run.results.every((one) => [null, 'open', 'skipped'].includes(one))) return false;
    ({ results, took, hints: hintsSeen } = run);
    startedAt = Math.min(run.at, Date.now()); // the clock may have been set back
    if (run.index === ids.length) {
      results = rooms.map((_, i) => results[i] ?? null); // and one that had ended stays ended
      showEnding();
    } else showRoom(run.index, run.shown);
    if (results[index] === 'open') { leaveRoom(); showCleared(rooms[index]); }
    return true;
  }

  // pair and args: see lang.js
  function el(tag, className, pair, ...args) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (pair) Lang.text(node, pair, ...args);
    return node;
  }

  function button(pair, onClick) {
    const node = el('button', 'exit-button', pair);
    node.type = 'button';
    node.addEventListener('click', onClick);
    return node;
  }

  // The apartment building. Rooms the player got out of go dark, skipped ones stay lit.
  function building(dawn = false) {
    const holder = el('div');
    const off = rooms.filter((_, i) => results[i] === 'open').map((room) => room.id);
    if (window.Art) holder.innerHTML = Art.building({ off, dawn });
    return [...holder.childNodes];
  }

  // name is start, room, cleared or ending
  function setScreen(name) {
    frame.className = `frame is-${name}`;
    foot.hidden = name !== 'room';
    roomTitle.hidden = name === 'start' || name === 'ending';
  }

  function drawDoors() {
    $('.doors').replaceChildren(...rooms.map((room, i) => {
      const door = el('li', 'door');
      let state = 'closed';
      if (results[i] === 'open') { door.classList.add('is-open'); state = 'open'; }
      else if (results[i] === 'skipped') { door.classList.add('is-skipped'); state = 'skipped'; }
      else if (i === index) {
        door.classList.add('is-now');
        door.setAttribute('aria-current', 'step');
        state = 'now';
      }
      Lang.label(door, WORDS.door, i + 1, WORDS.states[state]);
      return door;
    }));
  }

  function showCover(screen, title, body) {
    leaveRoom();
    setScreen(screen);
    drawDoors();
    const cover = el('section', 'cover');
    const box = el('div', 'cover-box');
    const heading = el('h1', 'cover-title', title);
    heading.tabIndex = -1;
    box.append(heading, ...body);
    cover.append(...building(screen === 'ending'), box);
    main.replaceChildren(cover);
    window.scrollTo(0, 0);
    return heading;
  }

  function showStart() {
    index = -1;
    results = [];
    forget();
    return showCover('start', WORDS.title, [
      el('p', 'cover-text', WORDS.about, rooms.length),
      el('p', 'cover-text', WORDS.stuck),
      button(WORDS.enter, () => startAt(0)),
    ]);
  }

  function startAt(i) {
    results = [];
    hintsSeen = 0;
    startedAt = Date.now();
    took = null;
    showRoom(i);
  }

  function showEnding() {
    index = rooms.length;
    took ??= Math.max(0, Math.round((Date.now() - startedAt) / 1000));
    save();
    const seconds = took;
    const time = seconds < 60 ? [WORDS.seconds, seconds] : [WORDS.minutes, Math.floor(seconds / 60), seconds % 60];
    const skipped = results.filter((r) => r === 'skipped').length;
    const records = el('dl', 'records');
    const facts = [[WORDS.time, ...time], [WORDS.hints, WORDS.hintCount, hintsSeen]];
    if (skipped) facts.push([WORDS.skips, WORDS.skipCount, skipped]);
    records.append(...facts.map(([name, ...value]) => {
      const row = el('div');
      row.append(el('dt', '', name), el('dd', '', ...value));
      return row;
    }));
    const makers = el('ol', 'makers');
    makers.append(...rooms.map((room, i) => {
      const row = el('li');
      row.append(el('span', '', room.title), ' ',
        results[i] === 'skipped' ? el('span', 'small', WORDS.skippedBy, room.maker) : el('span', 'small', room.maker));
      return row;
    }));
    showCover('ending', WORDS.ending, [
      records,
      makers,
      button(WORDS.again, () => showStart().focus()),
    ]).focus();
  }

  function goNext() {
    if (index + 1 < rooms.length) showRoom(index + 1);
    else showEnding();
  }

  // shown: how many hints were open already
  function showRoom(i, shown = 0) {
    index = i;
    const room = rooms[i];
    Lang.text(roomTitle, WORDS.roomTitle, i + 1, room.title);
    setScreen('room');
    hintButton.disabled = false;
    skipButton.hidden = true;
    hintList.replaceChildren();
    labelHintButton();
    for (let n = 0; n < shown; n += 1) openHint();
    drawDoors();
    enterRoom();
    save();
  }

  function enterRoom() {
    mountRoom();
    window.scrollTo(0, 0);
    roomTitle.focus();
  }

  // Also used by the restart button, so every mount gets a brand-new root.
  function mountRoom() {
    leaveRoom();
    const room = rooms[index];
    // Rooms drawn with pixel art say art: true. The others keep the plain look.
    const stage = el('div', `stage room-${room.id}${room.art ? ' is-art' : ''}`);
    main.replaceChildren(stage);

    let left = false;
    let cleanup;
    leaveRoom = () => {
      if (left) return;
      left = true;
      if (typeof cleanup === 'function') cleanup();
    };
    // byTime: the room let the player out by itself, not because of a press
    const clear = ({ byTime } = {}) => {
      if (left) return; // a late timer from a room that is already gone
      leaveRoom();
      showCleared(room, byTime);
    };
    try {
      cleanup = room.mount(stage, { clear });
      if (left && typeof cleanup === 'function') cleanup(); // cleared while mounting
    } catch (error) {
      console.error(error);
      stage.replaceChildren(el('p', 'say', WORDS.broken));
      skipButton.hidden = false;
    }
  }

  // Runs go() on a press, but not on one meant for the screen before: made in the first moment, or held since then.
  function afterAMoment(node, go) {
    const opens = performance.now() + MOMENT_MS;
    let early; // the press under way came too soon
    node.addEventListener('pointerdown', () => { early = performance.now() < opens; });
    node.addEventListener('keydown', ({ key, repeat }) => { if (key === 'Enter' || key === ' ') early = repeat ? early ?? true : performance.now() < opens; });
    return () => {
      const tooSoon = early || performance.now() < opens;
      early = undefined;
      if (!tooSoon) go();
    };
  }

  function showCleared(room, byTime) {
    results[index] = 'open';
    save();
    drawDoors();
    setScreen('cleared');
    const cleared = el('section', 'cleared');
    const box = el('div', 'cleared-box');
    const next = button(index + 1 < rooms.length ? WORDS.next : WORDS.outside, () => onward());
    const onward = byTime ? afterAMoment(next, goNext) : goNext;
    box.append(el('p', 'cleared-title', WORDS.out));
    if (room.why) box.append(el('p', 'cleared-why', room.why));
    // The focus goes to the button, so a screen reader hears the text above it from there.
    [...box.children].forEach((line, i) => { line.id = `cleared-${i}`; });
    next.setAttribute('aria-describedby', [...box.children].map(({ id }) => id).join(' '));
    box.append(next);
    cleared.append(...building(), box);
    main.replaceChildren(cleared);
    next.focus();
  }

  const roomHints = () => (window.HINTS || {})[rooms[index].id] || [];

  // The last hint is the answer, and the button says so before it is opened.
  function labelHintButton() {
    const { length } = roomHints();
    const next = hintList.children.length + 1;
    if (!length) Lang.text(hintButton, WORDS.hintless);
    else if (next < length) Lang.text(hintButton, WORDS.hint, next, length);
    else if (next === length) Lang.text(hintButton, WORDS.answer, next, length);
    else Lang.text(hintButton, WORDS.hintsDone);
  }

  function openHint() {
    const hints = roomHints();
    const shown = hintList.children.length;
    if (hints.length) {
      hintList.append(shown + 1 === hints.length ? el('li', '', WORDS.theAnswer, hints[shown]) : el('li', '', hints[shown]));
    } else {
      hintList.append(el('li', '', WORDS.noHints));
    }
    if (shown + 1 >= hints.length) {
      hintButton.disabled = true;
      skipButton.hidden = false;
    }
    labelHintButton();
  }
  hintButton.addEventListener('click', () => {
    openHint();
    if (roomHints().length) hintsSeen += 1;
    save();
    hintList.lastElementChild.scrollIntoView({ block: 'nearest' }); // on a phone it opens under the edge
  });

  Lang.text($('title'), WORDS.title);
  Lang.label($('.doors'), WORDS.doors);
  Lang.text($('.restart-button'), WORDS.restart);
  Lang.text(skipButton, WORDS.skip);
  // First in the page, so Tab goes from the room title straight into the room.
  $('.frame-top').prepend(Lang.buttons());

  $('.restart-button').addEventListener('click', enterRoom);

  skipButton.addEventListener('click', () => {
    leaveRoom();
    results[index] = 'skipped';
    goNext();
  });

  // Room files load after this script, so wait until all of them have run.
  document.addEventListener('DOMContentLoaded', () => {
    const wanted = rooms.findIndex((room) => `#${room.id}` === location.hash);
    if (goOn()) return;
    if (wanted >= 0) startAt(wanted);
    else showStart();
  });
})();
