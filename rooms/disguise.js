(function () {
  // [label, price, what the shopkeeper says when it is pressed]
  const WARES = [
    ['나가기', '휘파람 두 번', '견본입니다. 눌리는 느낌만 납니다.'],
    ['문 열기', '낮잠 10분', '서랍장 문에 다는 버튼입니다.'],
    ['진짜 나가기', '양말 한 짝', '이름만 진짜 나가기입니다.'],
    ['확인', '하품 한 번', '확인했습니다. 그게 전부입니다.'],
    ['출구', '소문 하나', '지하 2층 출구용입니다. 여기는 단층입니다.'],
    ['닫기', '단추 세 개', '가게 문은 이미 닫혀 있습니다.'],
  ];
  // What the picture shows, for screen readers only.
  const DOOR = '문은 꿈쩍하지 않고, 문 앞에서 뭔가 들썩입니다.';
  const TELL = '발밑이 살짝 꺼지더니 문이 딸깍합니다.';
  const GLANCE = '주인이 바닥을 봅니다.';
  const NUDGE = '"다들 발로 여시던데요."';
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
    @media (min-width: 1100px) {
      .room-disguise .shelf { z-index: 1; grid-template-rows: 1fr 1fr; gap: 0; padding: 0; }
      .room-disguise .shelf .btn { padding: 6px 18px; }
      .room-disguise .price { padding: 0 8px; }
      .room-disguise .say { min-height: 0; }
    }
  `;

  Escape.addRoom({
    id: 'disguise',
    title: '버튼 파는 가게',
    maker: '상품기획',
    art: true,
    why: '버튼처럼 생긴 여섯 개는 모두 파는 물건이었고, 문은 발판이 열었습니다. 누를 수 있는 것이 그렇게 보이지 않으면 실제 화면에서도 하나하나 눌러 보며 찾게 됩니다.',

    mount(root, api) {
      root.innerHTML = `
        <style>${CSS}</style>
        <p class="goal">가게 문을 열고 나가세요.</p>
        <ul class="over shelf">${WARES.map(([label, price]) => `
          <li><button type="button" class="btn">${label}</button><span class="price price-tag">${price}</span></li>`).join('')}
        </ul>
        ${Art.scene('disguise', ['door-shake', 'eyes-down', 'mat-loose', 'mat-press'].map((name) => Art.sprite(`disguise/${name}`)).join('') + `
          <div class="at door-art" ${Art.spot('disguise/door')}></div>
          <button type="button" class="at mat" aria-label="발판. 안녕히 가세요" ${Art.spot('disguise/mat')}></button>`)}
        <div class="panel">
          <p>양손 가득 사 가는 분이 많아 문에 손잡이를 달지 않았습니다.</p>
          <p class="say" aria-live="polite"></p>
        </div>
        <p class="spoken" aria-live="polite"></p>`;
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
        say.textContent = tired ? NUDGE : line;
        spoken.textContent = tired ? GLANCE : heard;
        Art.show(root, 'disguise/eyes-down', tired);
        if (tired) bump();
      }
      function shake() {
        clearTimeout(shakeTimer);
        Art.show(root, 'disguise/door-shake', true);
        shakeTimer = setTimeout(() => Art.show(root, 'disguise/door-shake', false), SHAKE_MS);
      }
      const step = () => { press(true); spoken.textContent = TELL; };
      const stepOff = () => { if (!leaving) press(false); };

      root.querySelectorAll('.shelf li').forEach((ware, i) => {
        ware.querySelector('.btn').addEventListener('click', () => {
          ware.classList.add('is-sample');
          ware.querySelector('.price').textContent = '견본';
          miss(WARES[i][2], '');
        });
      });
      root.querySelector('.door-art').addEventListener('click', () => {
        miss('', DOOR);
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
