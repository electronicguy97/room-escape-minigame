(function () {
  // Listed in screen order. Turning an item off turns `wakes` back on.
  const ITEMS = [
    { id: 'first', name: '첫 빵 알림', wakes: 'vote',
      note: '끄면 남은 빵이 \'빵 이름 투표\'를 다시 켭니다.' },
    { id: 'sale', name: '마감 할인 소식' },
    { id: 'boss', name: '사장님 안부 문자', wakes: 'first',
      note: '끄면 일찍 나온 사장님이 \'첫 빵 알림\'을 다시 켭니다.' },
    { id: 'vote', name: '빵 이름 투표', wakes: 'sale',
      note: '끄면 이름 없는 빵이 \'마감 할인 소식\'을 다시 켭니다.' },
    { id: 'cat', name: '가게 고양이 출근 보고', wakes: 'boss',
      note: '끄면 서운한 사장님이 \'사장님 안부 문자\'를 다시 켭니다.' },
  ];
  const PATIENCE = 5;

  const CSS = `
    .room-consent .items { margin: 0; padding: 0; list-style: none; }
    .room-consent .items li + li { box-shadow: 0 -3px var(--shade); }
    .room-consent .check { min-height: 44px; padding: 5px 8px; }
    .room-consent .check .small { display: block; }
    .room-consent .items li.is-woken, .room-consent .items li.is-left { background: #ffe08a; box-shadow: inset 6px 0 #8a4b00; }
    .room-consent .items li.is-woken .small, .room-consent .items li.is-left .small { color: var(--ink); }
    .room-consent .row { margin-top: 9px; gap: 6px 14px; }
    .room-consent .status { white-space: pre-line; }
    .room-consent .status.is-quiet { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    .room-consent .sprite.is-ringing { animation: consent-ring 0.5s steps(2); }
    @keyframes consent-ring { 25% { transform: translateY(-12px); } 50% { transform: translateY(0); } 75% { transform: translateY(-6px); } }
  `;

  Escape.addRoom({
    id: 'consent',
    title: '빵은 안 사도 됩니다',
    maker: '고객개척',
    art: true,
    why: '항목 하나를 끄면 다른 항목이 다시 켜지는 방이었습니다. 실제 화면이 이러면 다 끈 줄 알고 넘어가 원치 않는 광고를 계속 받습니다.',

    mount(root, api) {
      root.innerHTML = `
        <style>${CSS}</style>
        <p class="goal">빵집 소식을 모두 끄고 나가세요.</p>
        <div aria-hidden="true">${Art.scene('consent', ITEMS.map((item) => Art.sprite(`consent/${item.id}`, true)).join(''))}</div>
        <div class="panel is-paper">
          <ul class="items">${ITEMS.map((item) => `
            <li><label class="check">
              <input type="checkbox" data-id="${item.id}" checked>
              <span><strong>${item.name}</strong>${item.note ? `<span class="small">${item.note}</span>` : ''}</span>
            </label></li>`).join('')}
          </ul>
          <div class="row">
            <button type="button" class="btn">이대로 나가기</button>
            <p class="status" aria-live="polite"></p>
          </div>
        </div>`;
      const status = root.querySelector('.status');
      const box = (id) => root.querySelector(`[data-id="${id}"]`);
      let woken = 0;

      // quiet: the picture and the row already show it, so the text is only for screen readers.
      function tell(text, quiet) {
        status.classList.toggle('is-quiet', quiet);
        status.textContent = text;
      }
      // Shows the things that are on, then rings and marks the ones to look at.
      function mark(ids, name) {
        for (const row of root.querySelectorAll('.items li')) row.classList.remove('is-woken', 'is-left');
        for (const sprite of root.querySelectorAll('.sprite')) sprite.classList.remove('is-ringing');
        for (const item of ITEMS) Art.show(root, `consent/${item.id}`, box(item.id).checked);
        void root.offsetWidth; // lets the ring play again on the same thing
        for (const id of ids) {
          box(id).closest('li').classList.add(name);
          root.querySelector(`[data-art="consent/${id}"]`).classList.add('is-ringing');
        }
      }

      root.querySelector('.items').addEventListener('change', (event) => {
        const item = ITEMS.find((i) => i.id === event.target.dataset.id);
        const wakes = !event.target.checked && item.wakes && !box(item.wakes).checked;
        if (wakes) {
          box(item.wakes).checked = true;
          woken += 1;
        }
        mark(wakes ? [item.wakes] : [], 'is-woken');
        const extra = woken >= PATIENCE ? '다시 켜는 쪽을 먼저 꺼야 합니다.' : '';
        const news = wakes ? `다시 켜진 항목: ${ITEMS.find((i) => i.id === item.wakes).name}` : '';
        tell([news, extra].filter(Boolean).join('\n'), !extra);
      });

      root.querySelector('.btn').addEventListener('click', () => {
        const left = ITEMS.filter((i) => box(i.id).checked).map((i) => i.id);
        if (left.length === 0) return api.clear();
        mark(left, 'is-left');
        tell(`아직 ${left.length}개가 켜져 있습니다.`, false);
      });
    },

    solve(root) {
      for (const id of ['cat', 'boss', 'first', 'vote', 'sale']) {
        const input = root.querySelector(`[data-id="${id}"]`);
        if (input.checked) input.click();
      }
      root.querySelector('.btn').click();
    },
  });
})();
