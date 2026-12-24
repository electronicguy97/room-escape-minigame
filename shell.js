// Game frame: start screen, room order, hints, skipping and the ending.
// index.html#<room id> opens the game directly at that room.
(function () {
  const rooms = [];
  window.Escape = { rooms, addRoom: (room) => rooms.push(room) };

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
  let leaveRoom = () => {};

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(text, onClick) {
    const node = el('button', 'exit-button', text);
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
      let state = '아직 닫힘';
      if (results[i] === 'open') { door.classList.add('is-open'); state = '나옴'; }
      else if (results[i] === 'skipped') { door.classList.add('is-skipped'); state = '건너뜀'; }
      else if (i === index) {
        door.classList.add('is-now');
        door.setAttribute('aria-current', 'step');
        state = '지금 여기';
      }
      door.setAttribute('aria-label', `${i + 1}번 방, ${state}`);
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
    showCover('start', document.title, [
      el('p', 'cover-text', `이 건물의 방 ${rooms.length}개는 화면이 조금씩 불친절합니다. 방마다 할 일 하나를 해내면 나가고, 나간 방은 불이 꺼집니다.`),
      el('p', 'cover-text', '막히면 힌트를 여세요. 힌트는 속이지 않습니다.'),
      button('들어가기', () => startAt(0)),
    ]);
  }

  function startAt(i) {
    results = [];
    hintsSeen = 0;
    startedAt = Date.now();
    showRoom(i);
  }

  function showEnding() {
    index = rooms.length;
    const seconds = Math.round((Date.now() - startedAt) / 1000);
    const time = seconds < 60 ? `${seconds}초` : `${Math.floor(seconds / 60)}분 ${seconds % 60}초`;
    const skipped = results.filter((r) => r === 'skipped').length;
    const records = el('dl', 'records');
    const facts = [['걸린 시간', time], ['힌트', `${hintsSeen}번`]];
    if (skipped) facts.push(['건너뛴 방', `${skipped}개`]);
    records.append(...facts.map(([name, value]) => {
      const row = el('div');
      row.append(el('dt', '', name), el('dd', '', value));
      return row;
    }));
    const makers = el('ol', 'makers');
    makers.append(...rooms.map((room, i) => {
      const row = el('li');
      row.append(el('span', '', room.title), ' ',
        el('span', 'small', results[i] === 'skipped' ? `${room.maker}, 건너뜀` : room.maker));
      return row;
    }));
    showCover('ending', '밖으로 나왔습니다', [
      records,
      makers,
      button('처음부터 다시', showStart),
    ]).focus();
  }

  function goNext() {
    if (index + 1 < rooms.length) showRoom(index + 1);
    else showEnding();
  }

  function showRoom(i) {
    index = i;
    const room = rooms[i];
    roomTitle.textContent = `${i + 1}번 방. ${room.title}`;
    setScreen('room');
    hintButton.disabled = false;
    skipButton.hidden = true;
    hintList.replaceChildren();
    labelHintButton();
    drawDoors();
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
    const clear = () => {
      if (left) return; // a late timer from a room that is already gone
      leaveRoom();
      showCleared(room);
    };
    try {
      cleanup = room.mount(stage, { clear });
      if (left && typeof cleanup === 'function') cleanup(); // cleared while mounting
    } catch (error) {
      console.error(error);
      stage.replaceChildren(el('p', 'say', '이 방은 고장 났습니다. 아래 버튼으로 건너뛸 수 있습니다.'));
      skipButton.hidden = false;
    }
  }

  function showCleared(room) {
    results[index] = 'open';
    drawDoors();
    setScreen('cleared');
    const cleared = el('section', 'cleared');
    const box = el('div', 'cleared-box');
    const next = button(index + 1 < rooms.length ? '다음 방' : '밖으로', goNext);
    box.append(el('p', 'cleared-title', '나왔습니다.'));
    if (room.why) box.append(el('p', 'cleared-why', room.why));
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
    if (!length) hintButton.textContent = '힌트 보기';
    else if (next < length) hintButton.textContent = `힌트 보기 (${next}/${length})`;
    else if (next === length) hintButton.textContent = `답 보기 (${next}/${length})`;
    else hintButton.textContent = '힌트 끝';
  }

  hintButton.addEventListener('click', () => {
    const hints = roomHints();
    const shown = hintList.children.length;
    if (hints.length) {
      hintList.append(el('li', '', (shown + 1 === hints.length ? '답: ' : '') + hints[shown]));
      hintsSeen += 1;
    } else {
      hintList.append(el('li', '', '이 방에는 아직 힌트가 없습니다.'));
    }
    if (shown + 1 >= hints.length) {
      hintButton.disabled = true;
      skipButton.hidden = false;
    }
    labelHintButton();
  });

  $('.restart-button').addEventListener('click', mountRoom);

  skipButton.addEventListener('click', () => {
    leaveRoom();
    results[index] = 'skipped';
    goNext();
  });

  // Room files load after this script, so wait until all of them have run.
  document.addEventListener('DOMContentLoaded', () => {
    const wanted = rooms.findIndex((room) => `#${room.id}` === location.hash);
    if (wanted >= 0) startAt(wanted);
    else showStart();
  });
})();
