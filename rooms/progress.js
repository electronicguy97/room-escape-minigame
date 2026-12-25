(function () {
  // Each answer is [words, follow-up]. An answer without a follow-up moves on to the next step.
  const STEPS = [
    {
      percent: 8,
      ask: { en: 'How long did you sit in the waiting room chair?', ko: '대기실 의자에는 얼마나 앉아 계셨습니까?' },
      answers: [
        [{ en: 'Not long', ko: '잠깐 앉았습니다' }],
        [{ en: 'Quite a while', ko: '꽤 오래 앉았습니다' }],
        [{ en: 'It was taken, so I stood', ko: '자리가 없어서 서 있었습니다' }],
      ],
    },
    {
      percent: 62,
      ask: { en: 'How many legs did the chair have?', ko: '의자 다리는 몇 개였습니까?' },
      answers: [
        [{ en: 'Four', ko: '네 개' }],
        [{ en: 'Three', ko: '세 개' }],
        [{ en: 'I didn\'t count', ko: '세어 보지 않았습니다' }],
      ],
    },
    {
      percent: 99,
      ask: { en: 'Is there anything else you would like to say about the chair?', ko: '의자에 대해 더 하실 말씀이 있습니까?' },
      answers: [
        [{ en: 'It was a little high', ko: '조금 높았습니다' }, {
          ask: { en: 'You said it was a little high. Did your feet reach the floor?', ko: '조금 높았다고 하셔서 여쭙니다. 발은 바닥에 닿았습니까?' },
          answers: [{ en: 'They did', ko: '닿았습니다' }, { en: 'Only my toes', ko: '발끝만 닿았습니다' }],
        }],
        [{ en: 'No', ko: '없습니다' }],
        [{ en: 'I liked the color', ko: '색이 마음에 들었습니다' }, {
          ask: { en: 'You said you liked the color. What color was it?', ko: '색이 마음에 들었다고 하셔서 여쭙니다. 무슨 색이었습니까?' },
          answers: [{ en: 'Brown', ko: '갈색' }, { en: 'Now that you ask, I have no idea', ko: '막상 물으시니 모르겠습니다' }],
        }],
      ],
    },
    {
      percent: 57,
      ask: { en: 'When would you like the next survey? As soon as it\'s time, we\'ll carry straight on.', ko: '다음 설문은 언제 보내 드릴까요? 그때가 되면 바로 이어서 여쭙겠습니다.' },
      answers: [
        [{ en: 'In a little while', ko: '조금 뒤에' }, {
          ask: { en: 'A little while has passed. Have you been thinking about the chair?', ko: '조금 뒤가 되었습니다. 그동안 의자 생각을 하셨습니까?' },
          answers: [{ en: 'I have', ko: '했습니다' }, { en: 'I haven\'t', ko: '하지 않았습니다' }],
        }],
        [{ en: 'Next week', ko: '다음 주에' }, {
          ask: { en: 'Our calendar runs fast, so it\'s already next week. How is the chair?', ko: '저희 달력은 빨라서 벌써 다음 주입니다. 의자는 잘 지냅니까?' },
          answers: [{ en: 'Doing well', ko: '잘 지냅니다' }, { en: 'We\'ve lost touch', ko: '소식을 못 들었습니다' }],
        }],
        [{ en: 'No need to send one', ko: '보내지 않으셔도 됩니다' }],
      ],
    },
    {
      percent: 21,
      ask: { en: 'We still have 412 questions for you. What should we do with them?', ko: '아직 여쭙지 않은 질문이 412개 있습니다. 어떻게 할까요?' },
      answers: [
        [{ en: 'Ask them all at once to save time', ko: '빨리 끝나게 한꺼번에 받기' }, {
          ask: { en: 'All at once, then. How were the chair and the desk and the window and the plant?', ko: '한꺼번에 여쭙니다. 의자와 책상과 창문과 화분은 모두 안녕했습니까?' },
          answers: [{ en: 'All fine', ko: '모두 안녕했습니다' }, { en: 'I can\'t speak for the plant', ko: '화분은 잘 모르겠습니다' }],
        }],
        [{ en: 'Throw them away', ko: '질문지를 버리기' }],
        [{ en: 'Ask them slowly, one by one', ko: '하나씩 천천히 받기' }, {
          ask: { en: 'Slowly, then. Did... the chair... have... armrests?', ko: '천천히 여쭙니다. 의자에, 팔걸이가, 있었습니까?' },
          answers: [{ en: 'It did', ko: '있었습니다' }, { en: 'On one side', ko: '한쪽만 있었습니다' }],
        }],
      ],
    },
    {
      percent: 2,
      ask: { en: 'We have nothing left to ask. Thank you for your time.', ko: '더 여쭐 것이 없습니다. 수고하셨습니다.' },
      answers: [[{ en: 'Hand it in and leave', ko: '설문지 내고 나가기' }]],
    },
  ];
  const WORDS = {
    goal: { en: 'Finish the survey to get out.', ko: '설문을 끝내면 나갑니다.' },
    progress: { en: 'Progress', ko: '진행률' },
    added: { en: (n) => (n === 1 ? '+1 question' : `+${n} questions`), ko: (n) => `질문 +${n}` },
    notice: { en: 'Your answers keep giving us questions.', ko: '질문은 답에서 나옵니다.' },
    pile: { en: (n) => `Question sheets are piled ${n} high on the desk.`, ko: (n) => `책상에 질문지가 ${n}단으로 쌓여 있습니다.` },
    noPile: { en: 'There is no pile of question sheets on the desk.', ko: '책상에 더 쌓인 질문지가 없습니다.' },
    steps: STEPS,
  };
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
    title: { en: 'A one-minute survey', ko: '1분이면 되는 설문' },
    maker: { en: 'Market Research', ko: '시장조사' },
    art: true,
    why: {
      en: 'The progress bar had nothing to do with how many questions were left, and any answer they could ask more about added another one. If a bar doesn\'t show what\'s left, you can\'t tell whether to keep going or give up.',
      ko: '진행률은 남은 질문과 상관없이 움직였고, 질문은 답에서 이야깃거리가 나올 때마다 늘었습니다. 진행률이 남은 양과 다르면 계속할지 그만둘지 정할 수 없습니다.',
    },
    words: WORDS,

    mount(root, api) {
      const stacks = [1, 2, 3, 4, 5].map((n) => `progress/stack-${n}`);
      root.innerHTML = `
        <style>${CSS}</style>
        <p class="goal" data-text="goal"></p>
        <div class="picture" role="img">${Art.scene('progress', stacks.map((name) => Art.sprite(name)).join('') + Art.sprite('progress/eyes-side'))}</div>
        <div class="panel">
          <p class="meter-top"><span data-text="progress"></span><strong class="percent"></strong></p>
          <div class="meter" role="progressbar" data-label="progress" aria-valuemin="0" aria-valuemax="100"><div class="meter-fill"></div></div>
          <p class="question" tabindex="-1"></p>
          <div class="answers stack"></div>
          <p class="notice small" aria-live="polite"></p>
        </div>`;
      Lang.fill(root, WORDS);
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
        Lang.label(root.querySelector('.picture'), height ? WORDS.pile : WORDS.noPile, height);
      }

      function show(percent, ask, choices) {
        root.querySelector('.percent').textContent = `${percent}%`;
        root.querySelector('.meter').setAttribute('aria-valuenow', percent);
        root.querySelector('.meter-fill').style.width = `${percent}%`;
        Lang.text(question, ask);
        answers.replaceChildren(...choices.map(([words, pick, added]) => {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'btn';
          const text = document.createElement('span');
          Lang.text(text, words);
          button.append(text);
          if (added) {
            const more = document.createElement('span');
            more.className = 'more';
            Lang.text(more, WORDS.added, added);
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
          list.map(([words, more], i) => [words, () => (more ? detour(i, more) : advance()), used[i]]),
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
        show(86, ask, list.map((words) => [words, () => {
          returns += 1;
          showStep();
        }]));
        if (detours === PATIENCE) Lang.text(root.querySelector('.notice'), WORDS.notice);
      }

      showStep();
    },

    async solve(root) {
      for (const { answers } of STEPS) {
        root.querySelectorAll('.answers .btn')[answers.findIndex(([, more]) => !more)].click();
        await new Promise((resolve) => setTimeout(resolve, 60));
      }
    },
  });
})();
