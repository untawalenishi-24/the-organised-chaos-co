/**
 * Steps: five blocks on a plinth, climbing away from the viewer like a flight
 * of stairs, the tallest at the back carrying a 3 × 3 dot mark on its lid. The
 * pointer picks a step by its resting position; that step rises to the top of
 * the flight, the ones before it climb evenly up to it, and the ones after it
 * settle low: room to grow, up to where you point. The slider is the stagger.
 *
 * The pattern: discrete items. Tweens staggered by distance, the pick made on
 * the rest pose (one row: nearest resting centre on screen), a mark that rides
 * the chosen lid.
 */
const {
  Cam, clamp, facing, fit, prism, proj, rings, flatDot, place,
  tween, tset, tval, tdone, mk, put, solid, pointer, register, disposer,
} = HL;

const N = 5, F = 18, G = 7, PITCH = F + G, PEAK = 62, LOW = 7, BASE = 5;
const REST = [12, 21, 31, 42, 54];
const yOf = (i) => (N - 1 - i) * PITCH; // step i sits further back as i grows

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let stag = value;
  const LEN = N * PITCH - G;

  const C = Cam(45, 0.5, 1.95);
  fit(C, [[-5, -5, -BASE], [F + 5, LEN + 5, -BASE], [F + 5, -5, -BASE], [-5, LEN + 5, -BASE], [0, 0, PEAK], [F, 0, PEAK]], 200, 166);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  const [pr, pi] = rings(-5, -5, F + 5, LEN + 5, 6, 1.6);
  put(solid(g), prism(P, front, pr, pi, -BASE, 0));

  // back to front is ascending y, so the tallest step (furthest back) is appended first
  const steps = [];
  for (let i = N - 1; i >= 0; i--) {
    const [ring, inner] = rings(0, yOf(i), F, yOf(i) + F, 2.6, 0.9);
    steps.push({ i, ring, inner, el: solid(g), h: tween(REST[i]), drawn: NaN });
  }
  steps.sort((a, b) => a.i - b.i);

  const mark = mk("g", {}, g), md = [];
  for (let k = 0; k < 9; k++) md.push(flatDot(mark, C, 0.6, k === 4 ? "dot" : "dot m"));
  let markOn = null;

  function draw(s, h) {
    if (Math.abs(h - s.drawn) < 0.01) return false;
    s.drawn = h;
    put(s.el, prism(P, front, s.ring, s.inner, 0, h));
    return true;
  }
  function drawMark(s) {
    if (markOn !== s) { markOn = s; s.el.g.after(mark); }
    const cx = F / 2, cy = yOf(s.i) + F / 2;
    md.forEach((el, k) => place(el, P(cx + ((k % 3) - 1) * 3, cy + (Math.floor(k / 3) - 1) * 3, s.drawn)));
  }

  let lit = N - 1;
  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const s of steps) { draw(s, tval(s.h, now)); if (!tdone(s.h, now)) moving = true; }
    drawMark(steps[lit]);
    return moving;
  });
  bag.add(B.unregister);

  // the pick: the step whose resting centre is nearest the pointer across the screen; steps never move sideways
  const cxs = steps.map((s) => P(F / 2, yOf(s.i) + F / 2, REST[s.i] / 2)[0]);
  const lo = Math.min(...cxs) - 30, hi = Math.max(...cxs) + 30;
  function hit([sx, sy]) {
    if (sx < lo || sx > hi || sy < 40 || sy > 290) return -1;
    let best = 0;
    cxs.forEach((x, i) => { if (Math.abs(x - sx) < Math.abs(cxs[best] - sx)) best = i; });
    return best;
  }

  let act = null;
  function setActive(a) {
    if (a === act) return;
    const now = performance.now(), from = a >= 0 ? a : act >= 0 ? act : N - 1;
    act = a;
    lit = a >= 0 ? a : N - 1;
    for (const s of steps) {
      const to = a < 0 ? REST[s.i] : s.i > a ? LOW : 12 + (PEAK - 12) * (a === 0 ? 1 : s.i / a);
      tset(s.h, clamp(to, LOW, PEAK), now, Math.abs(s.i - from) * stag);
      s.el.sil.classList.toggle("hi", s.i === lit);
    }
    read.textContent = a >= 0 ? `step ${a + 1}` : "rest";
    B.wake();
  }

  bag.add(pointer(stage, { move: (p) => setActive(hit(p)), leave: () => setActive(-1) }));
  bag.add(() => svg.replaceChildren());
  setActive(-1);

  return {
    set: (v) => { stag = v; },
    destroy: bag.dispose,
    at: P,
  };
}

hairline({
  name: "steps",
  means: "Five steps climbing away on a plinth; the step under the pointer rises to the top, the ones before it climb to meet it.",
  rules: [1, 2, 4, 5],
  range: [0, 45, 90],
  tour: [[150, 190], [262, 130], [205, 160], null],
  mount,
});
