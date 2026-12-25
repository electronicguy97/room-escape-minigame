(function () {
  // Resting places on the floor, in percent of the free space.
  const SPOTS = [[45, 40], [100, 10], [0, 85], [88, 100], [4, 5], [62, 90], [100, 60], [28, 0], [74, 20], [22, 100]];
  // One entry per escape. It reacts later (px), runs a shorter way (share of the floor width)
  // and takes longer each time, then sits down.
  const RUNS = [
    { near: 60, reach: 0.6, ms: 260 },
    { near: 48, reach: 0.45, ms: 330 },
    { near: 34, reach: 0.33, ms: 410 },
    { near: 18, reach: 0.24, ms: 500 },
    { near: 6 },
  ];
  const TIRED = RUNS.length;
  const REST_MS = 260; // one approach counts once
  const STEP_MS = 90;
  const POSES = ['stand', 'run1', 'run2', 'tired'];
  const WORDS = {
    goal: { en: 'Press OK to get out.', ko: '확인을 누르면 나갑니다.' },
    ok: { en: 'OK', ko: '확인' },
  };

  const CSS = `
    .room-runaway .picture { position: relative; }
    .room-runaway .field { position: absolute; inset: 42% 12px 3%; touch-action: manipulation; }
    .room-runaway .runner { --size: 2px; position: absolute; transition: left var(--ms) ease-out, top var(--ms) ease-out, transform var(--ms) ease-out; }
    .room-runaway .torso { position: relative; z-index: 1; transform: translateY(calc(var(--sink) * var(--size))); }
    .room-runaway .torso .btn { display: block; min-width: 112px; }
    .room-runaway .is-panting .btn { animation: runaway-pant var(--pant) steps(1) infinite; }
    .room-runaway .legs { display: flex; justify-content: center; }
    .room-runaway .is-tired .legs { transform: translateY(calc(var(--sink) * var(--size))); }
    .room-runaway .drop { position: absolute; }
    .room-runaway .drop:nth-of-type(1) { right: calc(100% + 3 * var(--size)); top: 0; }
    .room-runaway .drop:nth-of-type(2) { left: calc(100% + 3 * var(--size)); top: calc(3 * var(--size)); }
    .room-runaway .drop:nth-of-type(3) { right: calc(100% + 4 * var(--size)); top: calc(10 * var(--size)); }
    .room-runaway .drop:nth-of-type(4) { left: calc(100% + 4 * var(--size)); top: calc(13 * var(--size)); }
    @media (min-width: 1100px) {
      .room-runaway .field { inset: 42% 30px 3%; }
      .room-runaway .runner { --size: 3px; }
      .room-runaway .torso .btn { min-width: 150px; min-height: 54px; }
    }
    @keyframes runaway-pant { 50% { transform: translateY(var(--size)); } }
  `;

  Escape.addRoom({
    id: 'runaway',
    title: { en: 'Just press OK', ko: '확인만 누르면 됩니다' },
    maker: { en: 'Product Development', ko: '제품개발' },
    art: true,
    why: {
      en: 'The button gets tired after five chases, and a keyboard could press it from the start. An ad that loads late and shoves a button aside makes you press the wrong thing in just the same way.',
      ko: '버튼은 다섯 번 쫓기면 지치고, 키보드로는 처음부터 눌렸습니다. 늦게 뜬 광고가 버튼을 밀어내는 화면에서도 이렇게 엉뚱한 곳을 누르게 됩니다.',
    },
    words: WORDS,

    mount(root, api) {
      root.innerHTML = `
        <style>${CSS}</style>
        <p class="goal" data-text="goal"></p>
        <div class="picture">
          ${Art.scene('runaway')}
          <div class="field">
            <div class="runner">
              <div class="torso">
                <button type="button" class="btn btn-strong" data-text="ok"></button>
                ${`<span class="drop" hidden>${Art.pic('runaway/drop')}</span>`.repeat(TIRED - 1)}
              </div>
              <div class="legs">${POSES.map((pose) => Art.pic(`runaway/legs-${pose}`)).join('')}</div>
            </div>
          </div>
        </div>`;
      Lang.fill(root, WORDS);
      const field = root.querySelector('.field');
      const runner = root.querySelector('.runner');
      const button = root.querySelector('.btn');
      const drops = root.querySelectorAll('.drop');
      const still = matchMedia('(prefers-reduced-motion: reduce)');
      let escapes = 0;
      let spot = 0;
      let lastRun = -Infinity;
      let stepping;

      function pose(name) {
        for (const each of POSES) Art.show(root, `runaway/legs-${each}`, each === name);
      }

      function place(ms) {
        const [x, y] = SPOTS[spot];
        runner.style.setProperty('--ms', `${ms}ms`);
        // One cell lower on each run. The tired legs are 6 cells shorter, so then all of it drops to the floor.
        runner.style.setProperty('--sink', escapes === TIRED ? 6 : escapes);
        runner.style.setProperty('--pant', `${1500 - escapes * 180}ms`);
        runner.style.left = `${x}%`;
        runner.style.top = `${y}%`;
        runner.style.transform = `translate(-${x}%, -${y}%)`;
        runner.classList.toggle('is-panting', escapes >= 2);
        runner.classList.toggle('is-tired', escapes === TIRED);
        drops.forEach((drop, i) => { drop.hidden = i >= escapes; });
      }

      function moveLegs(ms) {
        clearInterval(stepping);
        if (still.matches) return;
        const end = performance.now() + ms;
        let step = 0;
        pose('run1');
        stepping = setInterval(() => {
          step += 1;
          if (performance.now() < end) { pose(step % 2 ? 'run2' : 'run1'); return; }
          clearInterval(stepping);
          pose('stand');
        }, STEP_MS);
      }

      // The spot whose distance from the pointer is closest to how far it can still run.
      function nextSpot(event, reach) {
        const box = field.getBoundingClientRect();
        const others = SPOTS.map(([x, y], i) => ({
          i,
          distance: Math.hypot(
            (box.width - runner.offsetWidth) * x / 100 + runner.offsetWidth / 2 - (event.clientX - box.left),
            (box.height - runner.offsetHeight) * y / 100 + runner.offsetHeight / 2 - (event.clientY - box.top)),
        })).filter(({ i }) => i !== spot);
        const gap = ({ distance }) => Math.abs(distance - reach * box.width);
        const away = others.filter(({ distance }) => distance >= 130).sort((a, b) => gap(a) - gap(b));
        // On a phone the floor is so small that nothing may be that far away.
        return (away[0] || others.sort((a, b) => b.distance - a.distance)[0]).i;
      }

      function run(event) {
        if (escapes === TIRED || performance.now() - lastRun < REST_MS) return;
        lastRun = performance.now();
        const { reach, ms } = RUNS[escapes];
        escapes += 1;
        if (escapes === TIRED) {
          clearInterval(stepping);
          pose('tired');
          place(0);
          return;
        }
        spot = nextSpot(event, reach);
        place(ms);
        moveLegs(ms);
      }

      field.addEventListener('pointermove', (event) => {
        if (escapes === TIRED) return;
        const box = button.getBoundingClientRect();
        const dx = Math.max(box.left - event.clientX, 0, event.clientX - box.right);
        const dy = Math.max(box.top - event.clientY, 0, event.clientY - box.bottom);
        if (Math.hypot(dx, dy) < RUNS[escapes].near) run(event);
      });
      button.addEventListener('pointerdown', run);
      button.addEventListener('click', (event) => {
        // detail is 0 when the click comes from a keyboard or a screen reader.
        // The press that wears it out does not count, so the change can be seen.
        const settled = performance.now() - lastRun >= REST_MS;
        if (event.detail === 0 || (escapes === TIRED && settled)) api.clear();
        else run(event);
      });
      pose('stand');
      place(0);
      return () => clearInterval(stepping);
    },

    async solve(root) {
      const button = root.querySelector('.btn');
      const at = () => {
        const box = button.getBoundingClientRect();
        return { bubbles: true, clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 };
      };
      for (let i = 0; i < TIRED; i += 1) {
        button.dispatchEvent(new PointerEvent('pointermove', at()));
        await new Promise((resolve) => setTimeout(resolve, REST_MS + 40));
      }
      button.dispatchEvent(new MouseEvent('click', { ...at(), detail: 1 }));
    },
  });
})();
