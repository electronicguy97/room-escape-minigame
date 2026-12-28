(function () {
  const WORDS = {
    goal: { en: 'Leave the lounge.', ko: '라운지에서 나가세요.' },
    leave: { en: 'Leave', ko: '나가기' },
    longer: { en: 'Get more time', ko: '이용 시간 늘리기' },
    staff: { en: 'Call the staff', ko: '직원 부르기' },
    stay: { en: 'I\'m still here', ko: '아직 있어요' },
    replies: {
      leave: { en: 'You\'re using the lounge right now. You can only leave when you\'re not using it.', ko: '지금 이용 중이십니다. 이용 중인 분은 내보내 드릴 수 없습니다.' },
      longer: { en: 'We\'ve added 30 minutes. You seem to like it here.', ko: '30분 늘려 드렸습니다. 마음에 드신 것 같아서요.' },
      staff: { en: 'There\'s no staff here. We\'ve noted that you\'re still around.', ko: '여기는 직원이 없습니다. 아직 계신다고 적어 두었습니다.' },
      stay: { en: 'Oh, you\'re here. Take your time.', ko: '계셨군요. 편히 계세요.' },
    },
    more: { en: 'Every press tells the lounge you\'re still using it.', ko: '누르실 때마다 아직 이용 중인 것으로 칩니다.' },
    asking: {
      en: (n) => `It looks like you've gone. We'll see you out in ${n} ${n === 1 ? 'second' : 'seconds'}.`,
      ko: (n) => `자리를 비우신 것 같습니다. ${n}초 뒤 밖으로 모십니다.`,
    },
  };
  const QUIET_MS = 7000; // from the last press to the notice
  const NOTICE_MS = 10000; // from the notice to the way out
  const TICK_MS = 100;
  const PATIENCE = 5; // presses before the lounge says what they do

  // The notice keeps its place while it is not there, so nothing moves when it comes.
  const CSS = `
    .room-away .screen { min-height: 99px; margin-top: 17px; padding: 9px 12px; background: var(--edge); box-shadow: inset 3px 3px var(--shade-dark), inset -3px -3px var(--shade); }
    .room-away .more { color: var(--warn); }
    .room-away .notice { visibility: hidden; }
    .room-away .notice.is-open { visibility: visible; animation: away-open 0.3s steps(3); }
    .room-away .stay { margin-top: 12px; }
    .room-away .spoken { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    @keyframes away-open { from { opacity: 0; } }
    @media (min-width: 1100px) {
      .room-away .panel { display: flex; flex-direction: column; }
      .room-away .screen { flex: 1; }
      .room-away .stay { align-self: flex-start; }
    }
  `;

  Escape.addRoom({
    id: 'away',
    title: { en: 'Are you still there?', ko: '아직 계신가요?' },
    maker: { en: 'Product Development', ko: '제품개발' },
    art: true,
    why: {
      en: 'Every press told the lounge you were still using it. It let you out once you stopped. When a real page does this while you pause to think, you can lose what you were writing.',
      ko: '버튼을 누를 때마다 이용 중으로 치는 라운지였습니다. 가만히 있으니 내보내 줬습니다. 글을 쓰다 잠깐 생각하는 사이에 이런 화면을 만나면 쓰던 글을 잃기도 합니다.',
    },
    words: WORDS,

    mount(root, api) {
      root.innerHTML = `
        <style>${CSS}</style>
        <p class="goal" data-text="goal"></p>
        <div aria-hidden="true">${Art.scene('away', Art.sprite('away/busy') + Art.sprite('away/gone'))}</div>
        <div class="panel">
          <div class="row">
            <button type="button" class="btn btn-strong leave" data-text="leave"></button>
            <button type="button" class="btn longer" data-text="longer"></button>
            <button type="button" class="btn staff" data-text="staff"></button>
          </div>
          <div class="screen" aria-live="polite"><p class="reply"></p><p class="more"></p></div>
        </div>
        <div class="panel is-paper notice">
          <p class="asking"></p>
          <button type="button" class="btn stay" data-text="stay"></button>
        </div>
        <p class="spoken" aria-live="polite"></p>`;
      Lang.fill(root, WORDS);
      const find = (selector) => root.querySelector(selector);
      const notice = find('.notice');
      const spoken = find('.spoken');
      let state = 'idle'; // no time is counted until the first press; then 'quiet', and 'asking' with the notice up
      let waited = 0; // ms in this state
      let last = 0;
      let presses = 0;

      const seconds = () => Math.ceil((NOTICE_MS - waited) / 1000);
      // Read out once. After a change of the language it says the seconds left by then.
      const saidNow = { en: () => WORDS.asking.en(seconds()), ko: () => WORDS.asking.ko(seconds()) };

      function enter(next) {
        state = next;
        waited = 0;
        const asking = state === 'asking';
        notice.classList.toggle('is-open', asking);
        Lang.text(find('.asking'), WORDS.asking, seconds());
        Lang.text(spoken, asking ? saidNow : null);
        Art.show(root, 'away/busy', state === 'quiet');
        Art.show(root, 'away/gone', asking);
        if (asking) notice.scrollIntoView({ block: 'nearest' });
      }

      // The time starts again at the notice, so after a sleeping computer it is still seen before the way out.
      // True once the player is out.
      function tick() {
        const now = performance.now();
        if (state === 'idle' || document.hidden) return false;
        waited += now - last;
        last = now;
        if (state === 'quiet' && waited >= QUIET_MS) enter('asking');
        else if (state === 'asking' && waited >= NOTICE_MS) { api.clear({ byTime: true }); return true; }
        else if (state === 'asking') Lang.text(find('.asking'), WORDS.asking, seconds());
        return false;
      }

      function press(name) {
        if (tick()) return; // the time was up before the press
        presses += 1;
        const held = document.activeElement === find('.stay');
        last = performance.now();
        enter('quiet');
        Lang.tell(find('.reply'), WORDS.replies[name]);
        if (presses === PATIENCE) Lang.text(find('.more'), WORDS.more);
        find('.screen').scrollIntoView({ block: 'nearest' }); // on a phone it can be under the edge
        if (held) {
          find('.leave').focus({ preventScroll: true });
          find('.leave').scrollIntoView({ block: 'nearest' });
        }
      }

      const onKey = ({ key }) => { if (key === 'Escape' && state === 'asking') press('stay'); };
      const onShown = () => { last = performance.now(); }; // the time in another tab does not count

      for (const name of Object.keys(WORDS.replies)) find(`.${name}`).addEventListener('click', () => press(name));
      document.addEventListener('keydown', onKey);
      document.addEventListener('visibilitychange', onShown);
      const ticking = setInterval(tick, TICK_MS);
      enter('idle');
      return () => {
        clearInterval(ticking);
        document.removeEventListener('keydown', onKey);
        document.removeEventListener('visibilitychange', onShown);
      };
    },

    // The rest is waiting; the tests move the clock on.
    solve(root) {
      root.querySelector('.leave').click();
    },
  });
})();
