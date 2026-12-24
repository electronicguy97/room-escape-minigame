(function () {
  // Each answer is [text, follow-up]. An answer without a follow-up moves on to the next step.
  const STEPS = [
    {
      percent: 8,
      ask: '대기실 의자에는 얼마나 앉아 계셨습니까?',
      answers: [['잠깐 앉았습니다'], ['꽤 오래 앉았습니다'], ['자리가 없어서 서 있었습니다']],
    },
    {
      percent: 62,
      ask: '의자 다리는 몇 개였습니까?',
      answers: [['네 개'], ['세 개'], ['세어 보지 않았습니다']],
    },
    {
      percent: 99,
      ask: '의자에 대해 더 하실 말씀이 있습니까?',
      answers: [
        ['조금 높았습니다', { ask: '조금 높았다고 하셔서 여쭙니다. 발은 바닥에 닿았습니까?', answers: ['닿았습니다', '발끝만 닿았습니다'] }],
        ['없습니다'],
        ['색이 마음에 들었습니다', { ask: '색이 마음에 들었다고 하셔서 여쭙니다. 무슨 색이었습니까?', answers: ['갈색', '막상 물으시니 모르겠습니다'] }],
      ],
    },
    {
      percent: 57,
      ask: '다음 설문은 언제 보내 드릴까요? 그때가 되면 바로 이어서 여쭙겠습니다.',
      answers: [
        ['조금 뒤에', { ask: '조금 뒤가 되었습니다. 그동안 의자 생각을 하셨습니까?', answers: ['했습니다', '하지 않았습니다'] }],
        ['다음 주에', { ask: '저희 달력은 빨라서 벌써 다음 주입니다. 의자는 잘 지냅니까?', answers: ['잘 지냅니다', '소식을 못 들었습니다'] }],
        ['보내지 않으셔도 됩니다'],
      ],
    },
    {
      percent: 21,
      ask: '아직 여쭙지 않은 질문이 412개 있습니다. 어떻게 할까요?',
      answers: [
        ['빨리 끝나게 한꺼번에 받기', { ask: '한꺼번에 여쭙니다. 의자와 책상과 창문과 화분은 모두 안녕했습니까?', answers: ['모두 안녕했습니다', '화분은 잘 모르겠습니다'] }],
        ['질문지를 버리기'],
        ['하나씩 천천히 받기', { ask: '천천히 여쭙니다. 의자에, 팔걸이가, 있었습니까?', answers: ['있었습니다', '한쪽만 있었습니다'] }],
      ],
    },
    {
      percent: 2,
      ask: '더 여쭐 것이 없습니다. 수고하셨습니다.',
      answers: [['설문지 내고 나가기']],
    },
  ];
  // Coming back to the same question creeps closer to 100 and never arrives.
  const ALMOST = [99.5, 99.9, 99.99, 99.999];
  const PATIENCE = 5;

  const CSS = `
    .room-progress .meter-top { display: flex; justify-content: space-between; }
    .room-progress .meter { height: 24px; margin: 6px 3px 0; background: var(--edge); box-shadow: 0 0 0 3px var(--edge); }
    .room-progress .meter-fill { height: 100%; background: var(--ink); transition: width 500ms steps(10); }
    .room-progress .question { margin: 18px 0 14px; }
    .room-progress .answers .btn { width: 100%; }
    .room-progress .answers .is-used { background: var(--paper); box-shadow: inset 3px 3px var(--shade-dark), inset -3px -3px var(--shade-light), 0 0 0 3px var(--edge); }
    .room-progress .more { display: inline-block; margin-left: 9px; padding: 0 9px; background: var(--ink); color: var(--paper); white-space: nowrap; }
    .room-progress .notice { margin-top: 14px; }
  `;

  Escape.addRoom({
    id: 'progress',
    title: '1분이면 되는 설문',
    maker: '시장조사',
    art: true,
    why: '진행률은 남은 질문과 상관없이 움직였고, 질문은 답에서 이야깃거리가 나올 때마다 늘었습니다. 진행률이 남은 양과 다르면 계속할지 그만둘지 정할 수 없습니다.',

    mount(root, api) {
      const stacks = [1, 2, 3, 4, 5].map((n) => `progress/stack-${n}`);
      root.innerHTML = `
        <style>${CSS}</style>
        <p class="goal">설문을 끝내면 나갑니다.</p>
        <div class="picture" role="img">${Art.scene('progress', stacks.map((name) => Art.sprite(name)).join('') + Art.sprite('progress/eyes-side'))}</div>
        <div class="panel">
          <p class="meter-top"><span>진행률</span><strong class="percent"></strong></p>
          <div class="meter" role="progressbar" aria-label="진행률" aria-valuemin="0" aria-valuemax="100"><div class="meter-fill"></div></div>
          <p class="question" tabindex="-1"></p>
          <div class="answers stack"></div>
          <p class="notice small" aria-live="polite"></p>
        </div>`;
      const question = root.querySelector('.question');
      const answers = root.querySelector('.answers');
      let step = 0;
      let detours = 0;
      let returns = 0;
      let used = {};

      // The pile on the desk grows with every added question and is gone once none are left.
      function drawDesk(asking) {
        const height = step === STEPS.length - 1 ? 0 : Math.min(detours, stacks.length);
        stacks.forEach((name, i) => Art.show(root, name, i + 1 === height));
        Art.show(root, 'progress/eyes-side', asking);
        root.querySelector('.picture').setAttribute('aria-label', height ? `책상에 질문지가 ${height}단으로 쌓여 있습니다.` : '책상에 더 쌓인 질문지가 없습니다.');
      }

      function show(percent, ask, choices) {
        root.querySelector('.percent').textContent = `${percent}%`;
        root.querySelector('.meter').setAttribute('aria-valuenow', percent);
        root.querySelector('.meter-fill').style.width = `${percent}%`;
        question.textContent = ask;
        answers.replaceChildren(...choices.map(([text, pick, added]) => {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'btn';
          button.textContent = text;
          if (added) {
            const more = document.createElement('span');
            more.className = 'more';
            more.textContent = `질문 +${added}`;
            button.classList.add('is-used');
            button.append(' ', more);
          }
          button.addEventListener('click', () => {
            pick();
            // The pressed button is gone, so keyboard users continue from the new question.
            question.focus({ preventScroll: true });
          });
          return button;
        }));
      }

      function showStep() {
        const { percent, ask, answers: list } = STEPS[step];
        drawDesk(false);
        show(
          returns ? ALMOST[Math.min(returns, ALMOST.length) - 1] : percent,
          ask,
          list.map(([text, more]) => [text, () => (more ? detour(text, more) : advance()), used[text]]),
        );
      }

      function advance() {
        step += 1;
        returns = 0;
        used = {};
        if (step === STEPS.length) api.clear();
        else showStep();
      }

      function detour(from, { ask, answers: list }) {
        detours += 1;
        used[from] = (used[from] ?? 0) + 1;
        drawDesk(true);
        show(86, ask, list.map((text) => [text, () => {
          returns += 1;
          showStep();
        }]));
        if (detours === PATIENCE) root.querySelector('.notice').textContent = '질문은 답에서 나옵니다.';
      }

      showStep();
    },

    async solve(root) {
      for (const { answers } of STEPS) {
        const [text] = answers.find(([, more]) => !more);
        [...root.querySelectorAll('.answers .btn')].find((button) => button.textContent === text).click();
        await new Promise((resolve) => setTimeout(resolve, 60));
      }
    },
  });
})();
