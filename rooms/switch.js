(function () {
  const THINGS = [
    {
      id: 'hall', on: true, name: { en: 'Hall light', ko: '복도 등' },
      seen: {
        true: { en: 'Light comes in under the door.', ko: '문 밑 틈으로 빛이 새어 들어옵니다.' },
        false: { en: 'It\'s dark under the door.', ko: '문 밑 틈이 캄캄합니다.' },
      },
      look: {
        true: { en: 'the knob is on the left and the word showing is OFF', ko: '손잡이는 왼쪽, 보이는 글자는 끔' },
        false: { en: 'the knob is on the right and the word showing is ON', ko: '손잡이는 오른쪽, 보이는 글자는 켬' },
      },
      clue: { en: 'Light is coming in under the door. The hall must still be lit.', ko: '문 밑으로 빛이 새고 있습니다. 복도가 아직 환한가 봅니다.' },
    },
    {
      id: 'fan', on: false, name: { en: 'Air vent', ko: '환풍기' },
      seen: {
        true: { en: 'The paper ribbons on the wall blow sideways.', ko: '벽에 달린 종이 끈이 옆으로 날립니다.' },
        false: { en: 'The paper ribbons on the wall hang limp.', ko: '벽에 달린 종이 끈이 축 늘어져 있습니다.' },
      },
      look: { true: { en: 'ON', ko: '켜짐' }, false: { en: 'OFF', ko: '꺼짐' } },
      clue: { en: 'The paper ribbons on the wall are blowing about. There must be a draft from somewhere.', ko: '벽에 달린 종이 끈이 날리고 있습니다. 어디선가 바람이 나옵니다.' },
    },
    {
      id: 'floor', on: true, name: { en: 'Floor heating', ko: '바닥 난방' },
      seen: {
        true: { en: 'The cat is stretched out long on the floor.', ko: '고양이가 바닥에 길게 뻗어 있습니다.' },
        false: { en: 'The cat is curled up in a ball.', ko: '고양이가 몸을 동그랗게 말고 있습니다.' },
      },
      look: {
        true: { en: 'ON is white and OFF is black', ko: '켬은 흰색, 끔은 검은색' },
        false: { en: 'ON is black and OFF is white', ko: '켬은 검은색, 끔은 흰색' },
      },
      clue: { en: 'The cat is stretched out long. The floor must still be warm.', ko: '고양이가 길게 뻗어 있습니다. 바닥이 아직 따뜻한가 봅니다.' },
    },
    {
      id: 'speaker', on: false, name: { en: 'Speaker next door', ko: '옆방 스피커' },
      seen: {
        true: { en: 'The water in the glass is shaking.', ko: '컵 속의 물이 출렁입니다.' },
        false: { en: 'The water in the glass is still.', ko: '컵 속의 물이 잔잔합니다.' },
      },
      look: { true: { en: 'an empty box', ko: '빈칸' }, false: { en: 'a box with a cross', ko: '가위표' } },
      clue: { en: 'The water in the glass is shaking. It must still be loud next door.', ko: '컵 속의 물이 출렁입니다. 옆방이 아직 시끄러운가 봅니다.' },
    },
  ];
  const WORDS = {
    goal: { en: 'Turn off all four things, then open the door.', ko: '네 가지를 모두 끄고 문을 여세요.' },
    refusal: { en: 'Something is still on, so the door won\'t open.', ko: '아직 켜진 것이 있어 문이 열리지 않습니다.' },
    leave: { en: 'Open the door', ko: '문 열기' },
    on: { en: 'ON', ko: '켬' },
    off: { en: 'OFF', ko: '끔' },
    plate: { en: (name, look) => `${name} switch, ${look}`, ko: (name, look) => `${name} 스위치, ${look}` },
    seen: { en: (...all) => all.join(' '), ko: (...all) => all.join(' ') },
    things: THINGS,
  };
  const PATIENCE = 4; // refusals before the door says what it noticed

  const FACES = {
    hall: '<span class="slide"><span data-text="on"></span><span data-text="off"></span><i></i></span>',
    fan: '<span class="word"></span>',
    floor: '<span class="pair"><span data-text="on"></span><span data-text="off"></span></span>',
    speaker: '<span class="box"><svg aria-hidden="true" viewBox="0 0 10 10" shape-rendering="crispEdges"><path d="M1 1h2v1h1v1h2V2h1V1h2v2H8v1H7v2h1v1h1v2H7V8H6V7H4v1H3v1H1V7h1V6h1V4H2V3H1z"/></svg></span>',
  };

  const CSS = `
    .room-switch .is-refused { color: var(--warn); }
    .room-switch .is-stuck .art { animation: switch-rattle 0.4s; }
    .room-switch [data-art^="switch/look-"] { animation: switch-point 0.5s steps(4); }
    @keyframes switch-rattle { 25% { transform: translateX(6px); } 50% { transform: translateX(-3px); } 75% { transform: translateX(3px); } }
    @keyframes switch-point { from { opacity: 0; transform: scale(1.3); } }
    .room-switch .plates { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    .room-switch .plate { display: flex; flex-direction: column; align-items: center; justify-content: space-between; gap: 6px; padding: 9px 6px; }
    .room-switch .leave { width: 100%; min-height: 54px; }
    .room-switch .face { display: flex; align-items: center; height: 40px; color: #0f1226; line-height: 36px; }
    .room-switch .slide { position: relative; display: flex; width: 96px; height: 36px; background: #ece0b8; box-shadow: 0 0 0 3px var(--edge); }
    .room-switch .slide span { flex: 1; text-align: center; }
    .room-switch .slide i { position: absolute; top: 3px; bottom: 3px; left: 3px; width: 42px; background: #a6b8b4; box-shadow: inset 3px 3px #e0e6cc, inset -3px -3px #4c607a; }
    .room-switch .is-flipped .slide i { left: 51px; }
    .room-switch .word { padding: 0 21px; background: #ece0b8; box-shadow: 0 0 0 3px var(--edge); }
    .room-switch .pair { display: flex; box-shadow: 0 0 0 3px var(--edge); }
    .room-switch .pair span { width: 45px; text-align: center; background: #ece0b8; }
    .room-switch .pair span:last-child { background: #0f1226; color: #ece0b8; }
    .room-switch .is-flipped .pair span:first-child { background: #0f1226; color: #ece0b8; }
    .room-switch .is-flipped .pair span:last-child { background: #ece0b8; color: #0f1226; }
    .room-switch .box { width: 36px; height: 36px; padding: 3px; background: #ece0b8; box-shadow: 0 0 0 3px var(--edge); }
    .room-switch .box svg { display: block; width: 30px; }
    .room-switch .is-flipped .box svg { visibility: hidden; }
    .room-switch .spoken { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    @media (min-width: 1100px) {
      .room-switch .panel { display: flex; gap: 18px; }
      .room-switch .plates { flex: 1; grid-template-columns: repeat(4, 1fr); gap: 18px; }
      .room-switch .leave { width: 192px; }
    }
    @media (max-width: 1099px) { .room-switch .panel { display: grid; gap: 14px; } }
  `;

  Escape.addRoom({
    id: 'switch',
    title: { en: 'Turn everything off before you leave', ko: '다 끄고 나가세요' },
    maker: { en: 'Screen Design', ko: '화면설계' },
    art: true,
    why: {
      en: 'You couldn\'t trust the words or shapes on the switches. The picture showed what was really on. When a button just says "ON", you can\'t tell if it\'s on now or if pressing it turns it on.',
      ko: '스위치의 글자와 모양은 믿을 수 없었고, 진짜 상태는 그림에 있었습니다. "켜짐"이라고만 적힌 버튼은 지금 켜져 있다는 말인지, 누르면 켜진다는 말인지 알 수 없습니다.',
    },
    words: WORDS,

    mount(root, api) {
      const pictures = THINGS.map(({ id, on }) => Art.sprite(`switch/${id}`, on)).join('')
        + THINGS.map(({ id }) => Art.sprite(`switch/look-${id}`)).join('');
      root.innerHTML = `
        <style>${CSS}</style>
        <p class="goal" aria-live="polite" data-text="goal"></p>
        <div class="picture" role="img">${Art.scene('switch', pictures)}</div>
        <p class="spoken" aria-live="polite"></p>
        <div class="panel">
          <div class="plates">${THINGS.map(({ id }, i) => `
            <button type="button" class="btn plate" data-id="${id}"><span data-text="things.${i}.name"></span><span class="face">${FACES[id]}</span></button>`).join('')}
          </div>
          <button type="button" class="btn btn-strong leave" data-text="leave"></button>
        </div>`;
      Lang.fill(root, WORDS);
      const goal = root.querySelector('.goal');
      const picture = root.querySelector('.picture');
      const spoken = root.querySelector('.spoken');
      const state = Object.fromEntries(THINGS.map(({ id, on }) => [id, on]));
      let refused = 0;

      function draw() {
        for (const thing of THINGS) {
          const on = state[thing.id];
          const plate = root.querySelector(`[data-id="${thing.id}"]`);
          Art.show(root, `switch/${thing.id}`, on);
          plate.classList.toggle('is-flipped', on !== thing.on);
          Lang.label(plate, WORDS.plate, thing.name, thing.look[on]);
        }
        Lang.text(root.querySelector('.word'), THINGS.find(({ id }) => id === 'fan').look[state.fan]);
        Lang.label(picture, WORDS.seen, ...THINGS.map(({ id, seen }) => seen[state[id]]));
      }

      // Rings one thing that is still on and rattles the room; the ring stays until a switch moves.
      function look(id) {
        for (const thing of THINGS) Art.show(root, `switch/look-${thing.id}`, thing.id === id);
        goal.classList.toggle('is-refused', id !== null);
        picture.classList.remove('is-stuck');
        if (id === null) return;
        void picture.offsetWidth; // restarts the animation
        picture.classList.add('is-stuck');
      }

      for (const thing of THINGS) {
        root.querySelector(`[data-id="${thing.id}"]`).addEventListener('click', () => {
          state[thing.id] = !state[thing.id];
          draw();
          look(null);
          Lang.text(goal, WORDS.goal);
          Lang.text(spoken, thing.seen[state[thing.id]]);
        });
      }
      root.querySelector('.leave').addEventListener('click', () => {
        const left = THINGS.filter(({ id }) => state[id]);
        if (!left.length) { api.clear(); return; }
        const thing = left[refused % left.length];
        refused += 1;
        look(thing.id);
        Lang.text(goal, refused > PATIENCE ? thing.clue : WORDS.refusal);
        Lang.text(spoken, refused > PATIENCE ? null : thing.seen.true);
      });
      draw();
    },

    async solve(root) {
      for (const plate of root.querySelectorAll('.plate')) {
        if (!root.querySelector(`[data-art="switch/${plate.dataset.id}"]`).hidden) plate.click();
      }
      root.querySelector('.leave').click();
    },
  });
})();
