(function () {
  // yes: whether OK is the answer that keeps the visitor leaving.
  // plain: the same question in easy words, shown after STUCK misses on it.
  const QUESTIONS = [
    { yes: true, ask: { en: 'Would you like to leave this room?', ko: '이 방에서 나가시겠습니까?' }, plain: { en: 'Leave?', ko: '나갈까요?' } },
    { yes: false, ask: { en: 'Cancel your departure?', ko: '나가기를 취소할까요?' }, plain: { en: 'Stay instead?', ko: '나가지 말까요?' } },
    { yes: true, ask: { en: 'Proceed without canceling your departure?', ko: '나가기를 취소하지 않는 쪽으로 진행할까요?' }, plain: { en: 'Leave as planned?', ko: '그대로 나갈까요?' } },
    { yes: true, ask: { en: 'Then shall we cancel your stay?', ko: '그럼 여기 남는 것을 취소할까요?' }, plain: { en: 'So you\'re not staying?', ko: '남지 말까요?' } },
    { yes: false, ask: { en: 'Your stay has been canceled. Cancel that cancellation?', ko: '남는 것을 취소하셨습니다. 그 취소를 취소할까요?' }, plain: { en: 'Stay after all?', ko: '다시 남을까요?' } },
    { yes: false, ask: { en: 'Last question. You never said you weren\'t leaving. Shall we pretend you did?', ko: '마지막입니다. 나가지 않겠다는 말씀은 없으셨습니다. 이 사실을 없던 일로 할까요?' },
      plain: { en: 'Shall we say you\'re staying?', ko: '나가지 않겠다고 하신 것으로 바꿀까요?' } },
  ];
  const WORDS = {
    goal: { en: 'Keep saying you want to leave, right to the end, and the door will open.', ko: '끝까지 나가겠다고 답하면 문이 열립니다.' },
    ok: { en: 'OK', ko: '확인' },
    okMeans: { en: 'Yes, do that', ko: '물어본 대로 합니다' },
    cancel: { en: 'Cancel', ko: '취소' },
    cancelMeans: { en: 'No, don\'t do that', ko: '물어본 대로 하지 않습니다' },
    lamps: { en: (on, all) => `${on} of the ${all} lamps by the door are lit.`, ko: (on, all) => `문 옆의 등 ${all}개 중 ${on}개가 켜져 있습니다.` },
    where: { en: (n) => `Question ${n}`, ko: (n) => `${n}번 질문` },
    plainly: { en: (plain) => `In plain words: ${plain}`, ko: (plain) => `쉽게 말하면 이렇습니다. ${plain}` },
    back: { en: (n) => `That means you want to stay, so we're back to question ${n}.`, ko: (n) => `남겠다는 답이라 ${n}번 질문으로 돌아왔습니다.` },
    again: { en: 'That means you want to stay, so here\'s question 1 again.', ko: '남겠다는 답이라 1번 질문을 다시 여쭙니다.' },
    againCount: { en: (n) => `That means you want to stay, so here's question 1 again. (${n} times so far)`, ko: (n) => `남겠다는 답이라 1번 질문을 다시 여쭙니다. (${n}번째)` },
    questions: QUESTIONS,
  };
  const STUCK = 4;

  const LEAVE_MS = 700; // long enough to see the last lamp come on

  const CSS = `
    .room-confirm .where.is-back { color: var(--warn); }
    .room-confirm .ask { min-height: 3em; }
    .room-confirm .choice { display: flex; align-items: center; gap: 15px; }
    .room-confirm .choice .btn { flex: none; min-width: 108px; }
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
    title: { en: 'Are you sure you want to leave?', ko: '정말 나가시겠습니까' },
    maker: { en: 'Business Review', ko: '사업검증' },
    art: true,
    why: {
      en: 'OK always meant yes, and Cancel always meant no. Only the questions got twisted. Buttons that say what will happen, like "Cancel booking" and "Keep booking", are much harder to mix up.',
      ko: '확인은 늘 물어본 대로 한다는 뜻이었고, 취소는 늘 하지 않는다는 뜻이었습니다. 꼬인 것은 질문입니다. 실제 버튼에는 "예약 취소", "예약 유지"처럼 일어날 일을 적으면 덜 헷갈립니다.',
    },
    words: WORDS,

    mount(root, api) {
      const pictures = QUESTIONS.map((_, i) => Art.sprite(`confirm/lamp-${i + 1}`)).join('') + Art.sprite('confirm/eyes-shut');
      root.innerHTML = `
        <style>${CSS}</style>
        <p class="goal" data-text="goal"></p>
        <div class="picture" role="img">${Art.scene('confirm', pictures)}</div>
        <div class="panel is-paper">
          <div class="stack" aria-live="polite">
            <p class="where"></p>
            <p class="ask say"></p>
            <p class="plain" hidden></p>
          </div>
          <div class="stack">
            <div class="choice">
              <button type="button" class="btn yes" aria-describedby="confirm-yes" data-text="ok"></button>
              <span id="confirm-yes" data-text="okMeans"></span>
            </div>
            <div class="choice">
              <button type="button" class="btn no" aria-describedby="confirm-no" data-text="cancel"></button>
              <span id="confirm-no" data-text="cancelMeans"></span>
            </div>
          </div>
        </div>`;
      Lang.fill(root, WORDS);
      const find = (selector) => root.querySelector(selector);
      const picture = find('.picture');
      const misses = QUESTIONS.map(() => 0);
      let step = 0;
      let leaving;

      // One lamp by the door per answered question; the clerk shuts their eyes after a miss.
      function drawPicture(missed) {
        QUESTIONS.forEach((_, i) => Art.show(root, `confirm/lamp-${i + 1}`, i < step));
        Art.show(root, 'confirm/eyes-shut', missed);
        Lang.label(picture, WORDS.lamps, step, QUESTIONS.length);
        picture.classList.remove('is-refused');
        if (!missed) return;
        void picture.offsetWidth; // restarts the animation
        picture.classList.add('is-refused');
      }

      // where is only given after a miss.
      function draw(...where) {
        const { ask, plain } = QUESTIONS[step];
        const stuck = misses[step] >= STUCK;
        const missed = where.length > 0;
        if (missed) Lang.text(find('.where'), ...where);
        else Lang.text(find('.where'), WORDS.where, step + 1);
        find('.where').classList.toggle('is-back', missed);
        Lang.text(find('.ask'), ask);
        find('.plain').hidden = !stuck;
        Lang.text(find('.plain'), stuck ? WORDS.plainly : null, plain);
        drawPicture(missed);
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
        let where = [WORDS.again];
        if (step > 0) where = [WORDS.back, step];
        else if (misses[0] > 1) where = [WORDS.againCount, misses[0]];
        step = Math.max(0, step - 1);
        draw(...where);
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
