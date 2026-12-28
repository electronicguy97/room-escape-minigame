(function () {
  const ITEMS = [
    { id: 'umbrella', name: { en: 'Umbrella', ko: '우산' }, weight: 3 },
    { id: 'plant', name: { en: 'Plant', ko: '화분' }, weight: 9 },
    { id: 'cat', name: { en: 'Cat', ko: '고양이' }, weight: 15 },
    { id: 'glove', name: { en: 'Glove', ko: '장갑' }, weight: 1 },
    { id: 'books', name: { en: 'Books', ko: '책 더미' }, weight: 7 },
    { id: 'radio', name: { en: 'Radio', ko: '라디오' }, weight: 8 },
    { id: 'kettle', name: { en: 'Kettle', ko: '주전자' }, weight: 6 },
  ];

  const sum = (picked) => picked.reduce((total, item) => total + item.weight, 0);

  // Each rule stays unknown until a paper breaks it. look is the part that shows what went wrong.
  const RULES = [
    { text: { en: 'Weight of at least 20', ko: '무게는 20 이상' }, ok: (picked) => sum(picked) >= 20, look: '.weight', no: { en: 'Too light.', ko: '너무 가볍습니다.' } },
    { text: { en: 'No more than three pieces', ko: '짐은 세 개까지' }, ok: (picked) => picked.length <= 3, look: '.ring', no: { en: 'Too many pieces.', ko: '짐이 너무 많습니다.' } },
    { text: { en: 'Weight must be an odd number', ko: '무게는 홀수' }, ok: (picked) => sum(picked) % 2 === 1, look: '.weight', no: { en: 'We don\'t accept even numbers.', ko: '짝수는 안 받습니다.' } },
    { text: { en: 'The cat stays here', ko: '고양이는 두고 가기' }, ok: (picked) => !picked.some((item) => item.id === 'cat'), look: '.load [data-art="form/cat"]',
      no: { en: 'The cat works here.', ko: '고양이는 직원입니다.' } },
  ];
  const PATIENCE = 5;
  const WORDS = {
    goal: { en: 'Fill in the weight of the luggage you\'re taking, then hand in the form.', ko: '가져갈 짐의 무게를 채워 서류를 내면 나갑니다.' },
    shelf: { en: 'Luggage in storage', ko: '보관 중인 짐' },
    unknown: { en: 'Wt. ?', ko: '무게 ?' },
    tag: { en: (weight) => `Wt. ${weight}`, ko: (weight) => `무게 ${weight}` },
    weight: { en: 'Luggage weight', ko: '짐 무게' },
    send: { en: 'Hand it in', ko: '서류 내기' },
    rules: { en: 'Rules so far', ko: '지금까지 나온 조건' },
    caught: { en: ' (not met)', ko: ' (걸림)' },
    scale: { en: (weight) => `Scale ${weight}`, ko: (weight) => `저울 ${weight}` },
    noTyping: { en: 'No typing here. This box only reads the scale.', ko: '글자 말고 저울만 읽습니다.' },
    returned: { en: (n, no) => `Rejection #${n}. ${no}`, ko: (n, no) => `${n}번째 반려. ${no}` },
    aside: { en: 'The clerk has filled in all the weights for you. The three heaviest add up to an even number.', ko: '직원이 무게를 다 적어 주었습니다. 가장 무거운 세 개를 더하면 짝수입니다.' },
    spoken: { en: (n, no, rule) => `Rejection #${n}. ${no} Rule: ${rule}.`, ko: (n, no, rule) => `${n}번째 반려. ${no} 조건: ${rule}.` },
    spokenAside: { en: (n, no, rule, aside) => `Rejection #${n}. ${no} Rule: ${rule}. ${aside}`, ko: (n, no, rule, aside) => `${n}번째 반려. ${no} 조건: ${rule}. ${aside}` },
    items: ITEMS,
    checks: RULES,
  };
  const DIALS = [1, 2, 3, 4];

  // The plate is 92 cells wide and a piece 30, so more than three have to overlap.
  const PLATE = 92;
  const PIECE = 30;

  const CSS = `
    .room-form .shelf { display: grid; grid-template-columns: repeat(4, 1fr); gap: 9px 3px; padding: 12px 6px; background: #45263a; }
    .room-form .item { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; padding: 0; background: none; border: 0; line-height: 1.25; }
    .room-form .item .pic { --size: 2px; }
    .room-form .item:hover .pic { filter: brightness(1.2); }
    .room-form .item[aria-pressed="true"] .pic { visibility: hidden; }
    .room-form .item:focus-visible { outline-offset: 0; }
    .room-form .price-tag { margin: 3px 0; }
    .room-form .load { display: flex; align-items: flex-end; justify-content: center; }
    .room-form .load .pic { flex: none; cursor: pointer; pointer-events: auto; }
    .room-form .load .pic + .pic { margin-left: calc(var(--lap) * -1 * var(--k)); }
    .room-form .load .is-new { animation: room-form-drop 0.25s steps(4); }
    .room-form .ring { --x: 127; --y: 87; --w: 98; --h: 74; pointer-events: none; }
    .room-form .weight { font-family: PixelTitle, Pixel, sans-serif; margin-top: 6px; cursor: not-allowed; }
    .room-form .field { display: block; }
    .room-form .desk { display: grid; grid-template-columns: 1fr 1fr; align-items: end; gap: 9px 14px; }
    .room-form .note { grid-column: 1 / -1; min-height: 1.4em; }
    .room-form .paper { scroll-margin-bottom: 12px; }
    .room-form .rules { margin: 6px 0; padding-left: 22px; }
    .room-form .rules .is-look { color: var(--warn); }
    .room-form .rules li:not(.is-look) .caught { display: none; }
    .room-form .weight.is-look { border-color: #ffe07a; box-shadow: 0 0 0 3px #ffe07a; }
    .room-form .ring.is-look, .room-form .load .is-look { box-shadow: 0 0 0 3px #0a0c1a, 0 0 0 9px #ffe07a, 0 0 0 12px #0a0c1a; }
    .room-form .is-look { animation: room-form-shake 0.35s steps(6); }
    .room-form .spoken { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    @keyframes room-form-shake { 30% { transform: translateX(-6px); } 70% { transform: translateX(6px); } }
    @keyframes room-form-drop { from { transform: translateY(-30px); } }
    @media (min-width: 1100px) {
      .room-form .shelf { grid-template-columns: repeat(7, 1fr); gap: 0; padding: 0; background: none; }
      .room-form .item .pic { --size: 3px; }
      .room-form .desk { grid-template-columns: 1fr; gap: 18px; }
      .room-form > .panel { --ph: 74; }
      .room-form > .panel.is-paper.paper { height: auto; }
    }
  `;

  Escape.addRoom({
    id: 'form',
    title: { en: 'Luggage claim form', ko: '짐 찾아가는 서류' },
    maker: { en: 'Chloro', ko: '클로로' },
    art: true,
    why: {
      en: 'You couldn\'t type in the box, and each rule came out only after you broke it. Sign-up pages do the same thing when they reveal their password rules one failed try at a time.',
      ko: '입력칸은 글자를 받지 않았고, 조건은 틀려야만 하나씩 나왔습니다. 비밀번호 규칙을 틀릴 때마다 하나씩 알려 주는 가입 화면이 이렇습니다.',
    },
    words: WORDS,

    mount(root, api) {
      root.innerHTML = `
        <style>${CSS}</style>
        <p class="goal" data-text="goal"></p>
        ${Art.scene('form', DIALS.map((n) => Art.sprite(`form/dial-${n}`)).join('') + Art.sprite('form/eyes-down')
          + `<div class="at load" ${Art.spot('form/plate')}></div><div class="at ring"></div>`)}
        <p class="spoken" aria-live="polite"></p>
        <div class="over shelf" role="group" data-label="shelf">
          ${ITEMS.map((item, i) => `
            <button type="button" class="item" data-id="${item.id}" aria-pressed="false">
              ${Art.pic(`form/${item.id}`)}<span data-text="items.${i}.name"></span><span class="price-tag" data-text="unknown"></span>
            </button>`).join('')}
        </div>
        <div class="panel">
          <div class="desk">
            <label class="field"><span data-text="weight"></span><input class="input weight" value="0" readonly autocomplete="off"></label>
            <button type="button" class="btn btn-strong send" data-text="send"></button>
            <p class="note"></p>
          </div>
        </div>
        <div class="panel is-paper paper" hidden>
          <p class="answer"></p>
          <ul class="rules" data-label="rules"></ul>
          <p class="aside"></p>
        </div>`;
      Lang.fill(root, WORDS);
      const weight = root.querySelector('.weight');
      const load = root.querySelector('.load');
      const note = root.querySelector('.note');
      const paper = root.querySelector('.paper');
      const spoken = root.querySelector('.spoken');
      const buttons = [...root.querySelectorAll('.item')];
      const known = [];
      let picked = [];
      let returned = 0;

      const writeTag = (i) => Lang.text(buttons[i].querySelector('.price-tag'), WORDS.tag, ITEMS[i].weight);

      // Marks stay until the next change, so they also work without motion.
      const lookAt = (...parts) => {
        root.querySelectorAll('.is-look').forEach((part) => part.classList.remove('is-look'));
        void root.offsetWidth; // lets the same part shake again
        parts.forEach((part) => part.classList.add('is-look'));
        Art.show(root, 'form/eyes-down', parts.length > 0);
      };

      function toggle(i) {
        const item = ITEMS[i];
        const on = !picked.includes(item);
        picked = on ? [...picked, item] : picked.filter((other) => other !== item);
        buttons[i].setAttribute('aria-pressed', on);
        writeTag(i);
        weight.value = sum(picked);
        load.innerHTML = picked.map(({ id }) => Art.pic(`form/${id}`)).join('');
        load.style.setProperty('--lap', Math.max(0, (PIECE * picked.length - PLATE) / (picked.length - 1 || 1)));
        if (on) load.lastElementChild.classList.add('is-new');
        const dial = Math.min(DIALS.length, Math.ceil((sum(picked) + 1) / 10));
        DIALS.forEach((n) => Art.show(root, `form/dial-${n}`, picked.length > 0 && n === dial));
        Lang.text(note, null);
        Lang.text(spoken, WORDS.scale, sum(picked));
        lookAt();
      }
      buttons.forEach((button, i) => button.addEventListener('click', () => toggle(i)));
      // A piece on the scale can also be taken off right there. Its shelf button does the same for the keyboard.
      load.addEventListener('click', (event) => {
        const at = [...load.children].indexOf(event.target);
        if (at >= 0) toggle(ITEMS.indexOf(picked[at]));
      });

      const refuse = () => {
        Lang.text(note, WORDS.noTyping);
        Lang.tell(spoken, WORDS.noTyping);
        lookAt(root.querySelector('.ring'));
      };
      weight.addEventListener('click', refuse);
      weight.addEventListener('keydown', (event) => {
        if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) refuse();
      });

      root.querySelector('.send').addEventListener('click', () => {
        const broken = (rule) => !rule.ok(picked);
        let entry = known.find(({ rule }) => broken(rule));
        if (!entry) {
          const rule = RULES.find(broken);
          if (!rule) {
            api.clear();
            return;
          }
          entry = { rule, line: document.createElement('li') };
          entry.line.innerHTML = '<span></span><span class="caught"></span>';
          Lang.text(entry.line.firstChild, rule.text);
          Lang.text(entry.line.lastChild, WORDS.caught);
          root.querySelector('.rules').append(entry.line);
          known.push(entry);
        }
        returned += 1;
        paper.hidden = false;
        Lang.text(note, null);
        const answer = root.querySelector('.answer');
        const aside = root.querySelector('.aside');
        Lang.text(answer, WORDS.returned, returned, entry.rule.no);
        lookAt(entry.line, root.querySelector(entry.rule.look));
        if (returned === PATIENCE) {
          buttons.forEach((button, i) => writeTag(i));
          Lang.text(aside, WORDS.aside);
        }
        Lang.text(spoken, returned === PATIENCE ? WORDS.spokenAside : WORDS.spoken, returned, entry.rule.no, entry.rule.text, WORDS.aside);
        paper.scrollIntoView({ block: 'nearest' }); // on a phone it lies under the edge
      });
    },

    async solve(root) {
      const send = () => root.querySelector('.send').click();
      const toggle = (...ids) => ids.forEach((id) => root.querySelector(`[data-id="${id}"]`).click());
      send();
      toggle('cat', 'plant');
      send();
      toggle('plant', 'radio');
      send();
      toggle('cat', 'plant', 'kettle');
      send();
    },
  });
})();
