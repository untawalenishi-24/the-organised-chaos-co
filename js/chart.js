/**
 * Chart: six people standing on a team chart laid out on a slab. One at the
 * back, two in the middle row, three at the front, each on a small tile, the
 * tiles joined by the elbow lines of an organisation chart. At rest the person
 * at the back carries the bright edge. The pointer picks the person whose
 * resting place it is nearest: their tile rises, they take the bright edge, the
 * lines joining them to the people around them light, and those people rise a
 * little with them. The slider is how high the chosen one rises.
 *
 * The pattern: discrete items. Tweens staggered by distance along the chart,
 * and a pick made on each person's rest pose, never on the pose on screen.
 */
const {
  Cam, circ, facing, fit, hull, open, poly, prism, proj, rings, ringAt, rrect, run,
  tween, tset, tval, tdone, mk, put, solid, pointer, register, disposer,
} = HL;

const BASE = 5, TILE = 8, PLATE = 2, DROP = 16, REACH = 36, STEP = 45;
// The slab: x from X0 to X1, y from Y0 to Y1, its corners rounded well in.
const X0 = -5, Y0 = -4, X1 = 82, Y1 = 96, ROUND = 26;
// Each person's place on the slab, and who they report to.
const PEOPLE = [
  { x: 45, y: 14, up: -1 },
  { x: 26, y: 46, up: 0 },
  { x: 64, y: 46, up: 0 },
  { x: 13, y: 78, up: 1 },
  { x: 39, y: 78, up: 1 },
  { x: 64, y: 78, up: 2 },
];
const LINKS = PEOPLE.map((p, i) => [p.up, i]).filter(([a]) => a >= 0);

// A person: a tapered body under a round head, like a game piece.
const FOOT = 4.8, TOP = 2.8, BODY = 13, HEAD = 3.6, NECK = 0.4;
function person(parent, P, front) {
  const foot = circ(FOOT, 24), top = circ(TOP, 24), inner = circ(TOP - 0.8, 24);
  const el = solid(parent);
  const head = mk("ellipse", { class: "sil" }, el.g);
  const shift = (ring, x, y) => ring.map((q) => ({ ...q, u: q.u + x, v: q.v + y }));
  function draw(x, y, z) {
    const sil = poly(hull(ringAt(P, shift(foot, x, y), z).concat(ringAt(P, shift(top, x, y), z + BODY))));
    put(el, { sil, crease: open(ringAt(P, run(shift(inner, x, y), front), z + BODY)) });
    const hz = z + BODY + NECK + HEAD, c = P(x, y, hz), e = P(x + HEAD * Math.SQRT1_2, y - HEAD * Math.SQRT1_2, hz);
    const r = Math.abs(e[0] - c[0]);
    for (const [k, v] of [["cx", c[0]], ["cy", c[1]], ["rx", r], ["ry", r]]) head.setAttribute(k, v.toFixed(2));
  }
  return { el, head, draw, marks: [el.sil, head] };
}

// How many lines apart two people are on the chart.
function apart(a, b) {
  const chain = (i) => { const out = []; for (let k = i; k >= 0; k = PEOPLE[k].up) out.push(k); return out; };
  const ca = chain(a), cb = chain(b);
  for (let i = 0; i < ca.length; i++) { const j = cb.indexOf(ca[i]); if (j >= 0) return i + j; }
  return ca.length + cb.length;
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let lift = value;

  const C = Cam(45, 0.5, 2.25);
  const TALL = PLATE + 10 + BODY + NECK + HEAD * 2;
  fit(C, [[X0, Y0, -BASE], [X1, Y1, -BASE], [X1, Y0, -BASE], [X0, Y1, -BASE], [45, 14, TALL], [64, 46, TALL], [13, 78, TALL]], 200, 162);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  // A round this large would show its sides at four steps a corner, so its two rings are built with more.
  const sr = rrect(X0, Y0, X1, Y1, ROUND, 14), si = rrect(X0 + 2, Y0 + 2, X1 - 2, Y1 - 2, ROUND - 2, 14);
  put(solid(g), prism(P, front, sr, si, -BASE, 0));

  // The chart's lines lie on the slab, under the tiles: all of them, and over them the lit ones.
  const route = ([a, b]) => {
    const p = PEOPLE[a], c = PEOPLE[b];
    return open([P(p.x, p.y, 0), P(p.x, p.y + DROP, 0), P(c.x, p.y + DROP, 0), P(c.x, c.y, 0)]);
  };
  const routes = LINKS.map(route);
  mk("path", { class: "nf sil", d: routes.join("") }, g);
  const lit = mk("path", { class: "nf hi" }, g);

  // Back to front: ascending x + y. Each person stands on a tile.
  const nodes = PEOPLE.map((p, i) => ({ ...p, i }))
    .sort((a, b) => a.x + a.y - (b.x + b.y))
    .map((p) => {
      const [ring, inner] = rings(p.x - TILE, p.y - TILE, p.x + TILE, p.y + TILE, 4, 1);
      return { ...p, ring, inner, tile: solid(g), who: person(g, P, front), z: tween(0), drawn: NaN };
    });

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const n of nodes) {
      const dz = tval(n.z, now);
      if (!(Math.abs(dz - n.drawn) <= 0.005)) {
        n.drawn = dz;
        put(n.tile, prism(P, front, n.ring, n.inner, 0, PLATE + dz));
        n.who.draw(n.x, n.y, PLATE + dz);
      }
      if (!tdone(n.z, now)) moving = true;
    }
    return moving;
  });
  bag.add(B.unregister);

  // The pick: the person whose resting middle is nearest the pointer, within reach. The middles never move.
  const centres = PEOPLE.map((p) => P(p.x, p.y, PLATE + BODY * 0.6));
  function hit([sx, sy]) {
    let best = -1, near = REACH;
    centres.forEach(([x, y], i) => { const d = Math.hypot(x - sx, y - sy); if (d < near) { near = d; best = i; } });
    return best;
  }

  let act = null;
  function setActive(a) {
    if (a === act) return;
    const now = performance.now(), from = a >= 0 ? a : act != null && act >= 0 ? act : 0;
    act = a;
    const bright = a >= 0 ? a : 0;
    for (const n of nodes) {
      const d = a >= 0 ? apart(n.i, a) : 0;
      tset(n.z, a < 0 ? 0 : d === 0 ? lift : d === 1 ? lift * 0.3 : 0, now, apart(n.i, from) * STEP);
      for (const m of n.who.marks) m.classList.toggle("hi", n.i === bright);
      n.tile.sil.classList.toggle("hi", n.i === bright);
    }
    lit.setAttribute("d", a >= 0 ? routes.filter((_, k) => LINKS[k].includes(a)).join("") : "");
    read.textContent = a >= 0 ? `0${a + 1}` : "rest";
    B.wake();
  }

  bag.add(pointer(stage, { move: (p) => setActive(hit(p)), leave: () => setActive(-1) }));
  bag.add(() => svg.replaceChildren());
  setActive(-1);

  return {
    set: (v) => { lift = v; },
    destroy: bag.dispose,
    at: P,
  };
}

hairline({
  name: "chart",
  means: "Six people on a team chart; the one under the pointer steps up, and the lines to the people around them light.",
  rules: [1, 2, 4, 5],
  range: [3, 6, 10],
  tour: [[261, 122], [109, 148], [241, 163], [180, 133], null],
  mount,
});
