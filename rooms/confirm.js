(function () {
  // yes: whether [확인] is the answer that keeps the visitor leaving.
  // plain: the same question in easy words, shown after STUCK misses on it.
  const QUESTIONS = [
    { ask: '이 방에서 나가시겠습니까?', yes: true, plain: '나갈까요?' },
    { ask: '나가기를 취소할까요?', yes: false, plain: '나가지 말까요?' },
    { ask: '나가기를 취소하지 않는 쪽으로 진행할까요?', yes: true, plain: '그대로 나갈까요?' },
    { ask: '그럼 여기 남는 것을 취소할까요?', yes: true, plain: '남지 말까요?' },
    { ask: '남는 것을 취소하셨습니다. 그 취소를 취소할까요?', yes: false, plain: '다시 남을까요?' },
    { ask: '마지막입니다. 나가지 않겠다는 말씀은 없으셨습니다. 이 사실을 없던 일로 할까요?', yes: false, plain: '나가지 않겠다고 하신 것으로 바꿀까요?' },
  ];
  const STUCK = 4;

  const LEAVE_MS = 700; // long enough to see the last lamp come on

  const CSS = `
    .room-confirm .where.is-back { color: var(--warn); }
    .room-confirm .ask { min-height: 3em; }
    .room-confirm .choice { display: flex; align-items: center; gap: 15px; }
    .room-confirm .choice .btn { flex: none; min-width: 96px; }
    .room-confirm .is-refused .art { animation: confirm-shake 0.4s; }
    .room-confirm [data-art^="confirm/lamp-"] { animation: confirm-lamp 0.4s steps(3); }
    @keyframes confirm-shake { 25% { transform: translateX(6px); } 50% { transform: translateX(-3px); } 75% { transform: translateX(3px); } }
    @keyframes confirm-lamp { from { opacity: 0; } }
    @media (min-width: 1100px) {
      .room-confirm .panel { --ph: 120; display: flex; flex-direction: column; justify-content: space-between; }
    }
    @media (max-width: 1099px) { .room-confirm .panel { display: grid; gap: 18px; } }
  `;

  Escape.addRoom({
    id: 'confirm',
    title: '정말 나가시겠습니까',
    maker: '사업검증',
    art: true,
    why: '확인과 취소는 내내 같은 뜻이었고 질문만 꼬였습니다. 실제 버튼에는 "예약 취소", "예약 유지"처럼 일어날 일을 적으면 덜 헷갈립니다.',

    mount(root, api) {
      const pictures = QUESTIONS.map((_, i) => Art.sprite(`confirm/lamp-${i + 1}`)).join('') + Art.sprite('confirm/eyes-shut');
      root.innerHTML = `
        <style>${CSS}</style>
        <p class="goal">끝까지 나가겠다고 답하면 문이 열립니다.</p>
        <div class="picture" role="img">${Art.scene('confirm', pictures)}</div>
        <div class="panel is-paper">
          <div class="stack" aria-live="polite">
            <p class="where"></p>
            <p class="ask say"></p>
            <p class="plain" hidden></p>
          </div>
          <div class="stack">
            <div class="choice">
              <button type="button" class="btn yes" aria-describedby="confirm-yes">확인</button>
              <span id="confirm-yes">물어본 대로 합니다</span>
            </div>
            <div class="choice">
              <button type="button" class="btn no" aria-describedby="confirm-no">취소</button>
              <span id="confirm-no">물어본 대로 하지 않습니다</span>
            </div>
          </div>
        </div>`;
      const find = (selector) => root.querySelector(selector);
      const picture = find('.picture');
      const misses = QUESTIONS.map(() => 0);
      let step = 0;
      let leaving;

      // One lamp by the door per answered question; the clerk shuts their eyes after a miss.
      function drawPicture(missed) {
        QUESTIONS.forEach((_, i) => Art.show(root, `confirm/lamp-${i + 1}`, i < step));
        Art.show(root, 'confirm/eyes-shut', missed);
        picture.setAttribute('aria-label', `문 옆의 등 ${QUESTIONS.length}개 중 ${step}개가 켜져 있습니다.`);
        picture.classList.remove('is-refused');
        if (!missed) return;
        void picture.offsetWidth; // restarts the animation
        picture.classList.add('is-refused');
      }

      // where is only given after a miss.
      function draw(where = '') {
        const { ask, plain } = QUESTIONS[step];
        const stuck = misses[step] >= STUCK;
        find('.where').textContent = where || `${step + 1}번 질문`;
        find('.where').classList.toggle('is-back', where !== '');
        find('.ask').textContent = ask;
        find('.plain').hidden = !stuck;
        find('.plain').textContent = stuck ? `쉽게 말하면 이렇습니다. ${plain}` : '';
        drawPicture(where !== '');
      }

      function answer(yes) {
        if (leaving) return;
        if (yes === QUESTIONS[step].yes) {
          step += 1;
          if (step < QUESTIONS.length) { draw(); return; }
          drawPicture(false);
          leaving = setTimeout(api.clear, LEAVE_MS);
          return;
        }
        misses[step] += 1;
        // The first question has nothing before it, so the count is what changes there.
        const where = step > 0
          ? `남겠다는 답이라 ${step}번 질문으로 돌아왔습니다.`
          : `남겠다는 답이라 1번 질문을 다시 여쭙니다.${misses[0] > 1 ? ` (${misses[0]}번째)` : ''}`;
        step = Math.max(0, step - 1);
        draw(where);
      }

      find('.yes').addEventListener('click', () => answer(true));
      find('.no').addEventListener('click', () => answer(false));
      draw();
      return () => clearTimeout(leaving);
    },

    async solve(root) {
      for (const { yes } of QUESTIONS) root.querySelector(yes ? '.yes' : '.no').click();
    },
  });
})();
