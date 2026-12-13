/**
 * Crew: a business as a floor with its people on it. One person on a small
 * tile; then three; then seven, in two teams; then seventeen, in four teams
 * and someone at the head. The floor grows to hold them, and each newcomer
 * comes down into place while the others move over to make room.
 * The person nearest the pointer gives a small hop.
 *
 * who.js picks the size, through go(0 to 3).
 */
const {
  Cam, circ, facing, fit, hull, lerp, open, poly, prism, proj, ringAt, rrect, run, spring, stepS,
  tween, tset, tval, tdone, mk, put, solid, pointer, register, disposer,
} = HL;

const BASE = 5, LEAD = [-38, -38];
const team = (x, y, g = 7.6) => [[x - g, y - g], [x + g, y - g], [x - g, y + g], [x + g, y + g]];
// Where everybody stands at each size, how far the floor reaches, and the teams marked on it.
const SIZES = [
  { half: 13, at: [[0, 0]], teams: [] },
  { half: 21, at: [[-9, -9], [10, -5], [-5, 10]], teams: [] },
  { half: 32, at: [[-20, -20], [8, -19], [22, -19], [15, -6], [-19, 8], [-19, 22], [-6, 15]], teams: [[15, -14, 12.5], [-14, 15, 12.5]] },
  { half: 54, at: [LEAD, ...team(3, -31), ...team(-31, 3), ...team(36, 0), ...team(0, 36)], teams: [[3, -31, 14.5], [-31, 3, 14.5], [36, 0, 14.5], [0, 36, 14.5]] },
];
const COUNT = SIZES[3].at.length;
const FOOT = 4.8, TOP = 2.8, BODY = 13, HEAD = 3.6, NECK = 0.4, DROP = 30;

function mount({ stage, svg, read }) {
  const bag = disposer();
  const C = Cam(45, 0.5, 2.1), far = SIZES[3].half;
  fit(C, [[-far, -far, 22], [far, far, -BASE], [far, -far, 0], [-far, far, 0]], 200, 162);
  const P = proj(C), front = facing(C);
  const g = mk("g", {}, svg);
  const floor = solid(g);
  const marks = SIZES.flatMap((size, s) => size.teams.map(([x, y, r]) => ({ s, el: mk("path", { class: "nf dash", d: poly(ringAt(P, rrect(x - r, y - r, x + r, y + r, 5), 0)) }, g) })));
  marks.forEach(({ el }) => { el.style.transition = "opacity .5s"; el.style.opacity = 0; });

  const foot = circ(FOOT, 20), top = circ(TOP, 20), inner = circ(TOP - 0.8, 20);
  const shift = (ring, x, y) => ring.map((q) => ({ ...q, u: q.u + x, v: q.v + y }));
  const people = Array.from({ length: COUNT }, (_, i) => {
    const grp = mk("g", {}, g), el = solid(grp), head = mk("ellipse", { class: "sil" }, el.g);
    const [x, y] = (SIZES.find((size) => size.at[i]) || SIZES[3]).at[i];
    grp.style.opacity = 0;
    return { i, grp, el, head, x: tween(x), y: tween(y), in: tween(0), hop: spring(0, { k: 190, c: 13 }), key: 0, drawn: "" };
  });
  const half = spring(SIZES[0].half, { k: 60, c: 13 });

  let size = -1, near = -1, painted = "", floorAt = 0;
  function draw(now) {
    if (Math.abs(half.x - floorAt) > 0.02) {
      floorAt = half.x;
      const r = Math.min(13, floorAt * 0.4);
      put(floor, prism(P, front, rrect(-floorAt, -floorAt, floorAt, floorAt, r, 12), rrect(-floorAt + 2, -floorAt + 2, floorAt - 2, floorAt - 2, r - 2, 12), -BASE, 0));
    }
    for (const p of people) {
      const x = tval(p.x, now), y = tval(p.y, now), t = tval(p.in, now), z = lerp(DROP, 0, t) + p.hop.x;
      const sig = `${x.toFixed(2)} ${y.toFixed(2)} ${z.toFixed(2)} ${t.toFixed(2)}`;
      if (sig === p.drawn) continue;
      p.drawn = sig;
      p.grp.style.opacity = t.toFixed(2);
      if (t < 0.01) continue;
      put(p.el, { sil: poly(hull(ringAt(P, shift(foot, x, y), z).concat(ringAt(P, shift(top, x, y), z + BODY)))), crease: open(ringAt(P, run(shift(inner, x, y), front), z + BODY)) });
      const hz = z + BODY + NECK + HEAD, c = P(x, y, hz), e = P(x + HEAD * Math.SQRT1_2, y - HEAD * Math.SQRT1_2, hz), r = Math.abs(e[0] - c[0]);
      for (const [k, v] of [["cx", c[0]], ["cy", c[1]], ["rx", r], ["ry", r]]) p.head.setAttribute(k, v.toFixed(2));
      p.key = x + y;
    }
    const seq = people.slice().sort((a, b) => a.key - b.key), order = seq.map((p) => p.i).join();
    if (order !== painted) { painted = order; seq.forEach((p) => g.append(p.grp)); }
  }
  const B = register(stage, (dt, now) => {
    let moving = stepS(half, dt);
    for (const p of people) if (stepS(p.hop, dt) || !tdone(p.x, now) || !tdone(p.y, now) || !tdone(p.in, now)) moving = true;
    draw(now);
    return moving;
  });
  bag.add(B.unregister);

  function go(next) {
    if (next === size) return;
    const now = performance.now(), { at, half: reach } = SIZES[next], before = size < 0 ? 0 : SIZES[size].at.length;
    size = next;
    half.t = reach;
    // A small business is seen from nearer.
    stage.style.transform = `scale(${[1.75, 1.5, 1.22, 1][next]})`;
    people.forEach((p, i) => {
      const here = i < at.length;
      if (here) { tset(p.x, at[i][0], now, 0); tset(p.y, at[i][1], now, 0); }
      tset(p.in, here ? 1 : 0, now, here && i >= before ? 260 + (i - before) * 55 : 0);
      p.el.sil.classList.toggle("hi", i === 0);
      p.head.classList.toggle("hi", i === 0);
    });
    marks.forEach(({ s, el }) => { el.style.opacity = s === next ? 1 : 0; });
    read.textContent = `0${next + 1}`;
    B.wake();
  }
  bag.add(pointer(stage, {
    move: ([sx, sy]) => {
      let best = -1, reach = 20;
      people.forEach((p) => {
        if (p.i >= SIZES[size].at.length) return;
        const [x, y] = SIZES[size].at[p.i], [px, py] = P(x, y, 9), d = Math.hypot(px - sx, (py - sy) * 0.7);
        if (d < reach) { reach = d; best = p.i; }
      });
      if (best === near) return;
      if (near >= 0) people[near].hop.t = 0;
      near = best;
      if (near >= 0) people[near].hop.t = 7;
      B.wake();
    },
    leave: () => { if (near >= 0) people[near].hop.t = 0; near = -1; B.wake(); },
  }));
  bag.add(() => svg.replaceChildren());
  go(0);
  return { set: () => {}, destroy: bag.dispose, at: P, go };
}

hairline({
  name: "crew",
  means: "A floor with people on it grows from one person to three, then two teams, then four teams with someone at the head.",
  rules: [1, 2, 4, 5],
  range: [0, 1, 2],
  tour: [[200, 160], null],
  mount,
});
