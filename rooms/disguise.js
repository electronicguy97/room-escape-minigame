(function () {
  // [label, price, what the shopkeeper says when it is pressed]
  const WARES = [
    [{ en: 'Leave', ko: '나가기' }, { en: '2 whistles', ko: '휘파람 두 번' },
      { en: 'Display model. Lovely to press. Does nothing.', ko: '견본입니다. 눌리는 느낌만 납니다.' }],
    [{ en: 'Open door', ko: '문 열기' }, { en: 'one nap', ko: '낮잠 10분' },
      { en: 'That one\'s for cupboard doors.', ko: '서랍장 문에 다는 버튼입니다.' }],
    [{ en: 'Really leave', ko: '진짜 나가기' }, { en: 'one sock', ko: '양말 한 짝' },
      { en: '"Really" is just the brand name.', ko: '이름만 진짜 나가기입니다.' }],
    [{ en: 'OK', ko: '확인' }, { en: 'one yawn', ko: '하품 한 번' },
      { en: 'It says OK. That\'s all it does.', ko: '확인했습니다. 그게 전부입니다.' }],
    [{ en: 'Exit', ko: '출구' }, { en: 'one rumor', ko: '소문 하나' },
      { en: 'That\'s for basement exits. We don\'t have a basement.', ko: '지하 2층 출구용입니다. 여기는 단층입니다.' }],
    [{ en: 'Close', ko: '닫기' }, { en: '3 buttons', ko: '단추 세 개' },
      { en: 'The shop door is closed already.', ko: '가게 문은 이미 닫혀 있습니다.' }],
  ];
  const WORDS = {
    goal: { en: 'Open the shop door and leave.', ko: '가게 문을 열고 나가세요.' },
    mat: { en: 'Doormat. Step outside', ko: '발판. 안녕히 가세요' },
    handle: { en: 'Our customers leave with their hands full, so we never put a handle on the door.', ko: '양손 가득 사 가는 분이 많아 문에 손잡이를 달지 않았습니다.' },
    sample: { en: 'sample', ko: '견본' },
    nudge: { en: '"Most people just use their feet."', ko: '"다들 발로 여시던데요."' },
    // What the picture shows, for screen readers only.
    door: { en: 'The door doesn\'t budge, but something in front of it gives a little jump.', ko: '문은 꿈쩍하지 않고, 문 앞에서 뭔가 들썩입니다.' },
    tell: { en: 'The floor gives a little under your foot, and the door clicks.', ko: '발밑이 살짝 꺼지더니 문이 딸깍합니다.' },
    glance: { en: 'The shopkeeper looks at the floor.', ko: '주인이 바닥을 봅니다.' },
    wares: WARES,
  };
  const PATIENCE = 5;
  const SHAKE_MS = 400;
  const LEAVE_MS = 350;

  const CSS = `
    .room-disguise .mat { padding: 0; background: none; border: 0; }
    .room-disguise .shelf { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px 6px; margin: 0; padding: 14px 6px; list-style: none; text-align: center; }
    .room-disguise .shelf li { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 6px; }
    .room-disguise .shelf .btn { padding: 6px 5px; white-space: nowrap; }
    .room-disguise .price { padding: 0 4px; white-space: nowrap; }
    .room-disguise .is-sample .btn { background: var(--paper); color: var(--ink-soft); box-shadow: inset 3px 3px var(--shade-dark), 0 0 0 3px var(--edge); }
    .room-disguise .is-sample .price-tag { background: var(--edge); color: var(--ink-soft); }
    .room-disguise .say { min-height: 3em; }
    .room-disguise .spoken { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .room-disguise .is-bumped { animation: disguise-bump 0.9s step-end; }
    /* The flat mat is part of the background, so hiding the crooked one makes it flap. */
    @keyframes disguise-bump { 0%, 60% { opacity: 1; } 30% { opacity: 0; } }
    /* The shelf comes before the picture in Tab order, but below it on a phone. */
    @media (max-width: 1099px) {
      .room-disguise { display: flex; flex-direction: column; }
      .room-disguise .shelf { order: 1; }
      .room-disguise .panel { order: 2; }
    }
    /* The longest name takes what the short ones leave, and a second line if that is not enough. */
    @media (max-width: 359px) {
      .room-disguise:lang(en) .shelf { grid-template-columns: repeat(3, auto); }
      .room-disguise:lang(en) .shelf .btn { white-space: normal; overflow-wrap: normal; }
    }
    @media (min-width: 1100px) {
      .room-disguise .shelf { z-index: 1; grid-template-rows: 1fr 1fr; gap: 0; padding: 0; }
      .room-disguise .shelf .btn { padding: 6px 18px; }
      .room-disguise .price { padding: 0 8px; }
      .room-disguise .say { min-height: 0; }
    }
  `;

  Escape.addRoom({
    id: 'disguise',
    title: { en: 'The button shop', ko: '버튼 파는 가게' },
    maker: { en: 'Product Planning', ko: '상품기획' },
    art: true,
    why: {
      en: 'Everything that looked like a button was for sale, and it was the doormat that opened the door. When the thing you need doesn\'t look like a button, you end up pressing everything on the page to find it.',
      ko: '버튼처럼 생긴 여섯 개는 모두 파는 물건이었고, 문은 발판이 열었습니다. 누를 수 있는 것이 그렇게 보이지 않으면 실제 화면에서도 하나하나 눌러 보며 찾게 됩니다.',
    },
    words: WORDS,

    mount(root, api) {
      root.innerHTML = `
        <style>${CSS}</style>
        <p class="goal" data-text="goal"></p>
        <ul class="over shelf">${WARES.map((_, i) => `
          <li><button type="button" class="btn" data-text="wares.${i}.0"></button><span class="price price-tag" data-text="wares.${i}.1"></span></li>`).join('')}
        </ul>
        ${Art.scene('disguise', ['door-shake', 'eyes-down', 'mat-loose', 'mat-press'].map((name) => Art.sprite(`disguise/${name}`)).join('') + `
          <div class="at door-art" ${Art.spot('disguise/door')}></div>
          <button type="button" class="at mat" data-label="mat" ${Art.spot('disguise/mat')}></button>`)}
        <div class="panel">
          <p data-text="handle"></p>
          <p class="say" aria-live="polite"></p>
        </div>
        <p class="spoken" aria-live="polite"></p>`;
      Lang.fill(root, WORDS);
      const say = root.querySelector('.say');
      const spoken = root.querySelector('.spoken');
      const mat = root.querySelector('.mat');
      const looseMat = root.querySelector('[data-art="disguise/mat-loose"]');
      let misses = 0;
      let loose = false;
      let leaving = false;
      let shakeTimer;
      let leaveTimer;

      function press(down) {
        Art.show(root, 'disguise/mat-press', down);
        Art.show(root, 'disguise/mat-loose', loose && !down);
      }
      // The mat stays crooked afterwards, so the change shows without motion too.
      function bump() {
        loose = true;
        press(false);
        looseMat.classList.remove('is-bumped');
        void looseMat.offsetWidth; // restarts the animation
        looseMat.classList.add('is-bumped');
      }
      function miss(line, heard) {
        misses += 1;
        const tired = misses >= PATIENCE;
        Lang.tell(say, tired ? WORDS.nudge : line);
        Lang.tell(spoken, tired ? WORDS.glance : heard);
        Art.show(root, 'disguise/eyes-down', tired);
        if (tired) bump();
      }
      function shake() {
        clearTimeout(shakeTimer);
        Art.show(root, 'disguise/door-shake', true);
        shakeTimer = setTimeout(() => Art.show(root, 'disguise/door-shake', false), SHAKE_MS);
      }
      const step = () => { press(true); Lang.text(spoken, WORDS.tell); };
      const stepOff = () => { if (!leaving) press(false); };

      root.querySelectorAll('.shelf li').forEach((ware, i) => {
        ware.querySelector('.btn').addEventListener('click', () => {
          ware.classList.add('is-sample');
          Lang.text(ware.querySelector('.price'), WORDS.sample);
          miss(WARES[i][2], null);
        });
      });
      root.querySelector('.door-art').addEventListener('click', () => {
        miss(null, WORDS.door);
        shake();
        bump();
      });
      mat.addEventListener('pointerenter', step);
      mat.addEventListener('focus', step);
      mat.addEventListener('pointerleave', stepOff);
      mat.addEventListener('blur', stepOff);
      mat.addEventListener('click', () => {
        if (leaving) return;
        leaving = true;
        press(true);
        shake();
        leaveTimer = setTimeout(api.clear, LEAVE_MS);
      });
      return () => { clearTimeout(shakeTimer); clearTimeout(leaveTimer); };
    },

    async solve(root) {
      root.querySelector('.shelf .btn').click();
      root.querySelector('.mat').click();
    },
  });
})();
