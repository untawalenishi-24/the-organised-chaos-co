/**
 * Chart: seven people, each on a round plinth, on a round slab. At rest they
 * stand about anywhere, and the plan of an organisation lies dashed on the
 * floor under them: one at the back, two in the middle, four at the front.
 * The pointer picks a side of the plan, and that side's people glide to their
 * places on it, sooner the nearer they are to the pointer, and their lines
 * take the bright edge. At the back of the slab it calls both sides.
 *
 * The pattern: a choice per item. A tween per person carries them between two
 * poses; which pose is read from the pointer's place on the slab, which never moves.
 */
const {
  Cam, circ, facing, fit, hull, lerp, open, poly, prism, proj, ringAt, run, unproj,
  tween, tset, tval, tdone, mk, put, solid, pointer, register, disposer,
} = HL;

const SLAB = 58, BASE = 4, PLINTH = 7.6, PH = 2.6, Q = Math.SQRT1_2;
// The plan in the screen's own directions: across to the right, and towards the viewer.
// [place across, place forward, loose across, loose forward, side]; the side is -1 left, 1 right, 0 the one both share.
const SEATS = [
  [0, -36, 13, -44, 0],
  [-24, -3, -33, -22, -1], [24, -3, 36, -14, 1],
  [-37, 29, -8, -15, -1], [-12.5, 29, -33, 13, -1], [12.5, 29, 3, 14, 1], [37, 29, 25, 31, 1],
];
const MIDDLE = -19.5, FRONT = 13;
const world = (l, d) => [(l + d) * Q, (d - l) * Q];

// A person: a tapered body under a round head, like a game piece.
const FOOT = 4.8, TOP = 2.8, BODY = 13, HEAD = 3.6, NECK = 0.4;
function person(parent, P, front) {
  const foot = circ(FOOT, 24), top = circ(TOP, 24), inner = circ(TOP - 0.8, 24);
  const el = solid(parent);
  const head = mk("ellipse", { class: "sil" }, el.g);
  const shift = (ring, x, y) => ring.map((q) => ({ ...q, u: q.u + x, v: q.v + y }));
  return (x, y, z) => {
    const sil = poly(hull(ringAt(P, shift(foot, x, y), z).concat(ringAt(P, shift(top, x, y), z + BODY))));
    put(el, { sil, crease: open(ringAt(P, run(shift(inner, x, y), front), z + BODY)) });
    const hz = z + BODY + NECK + HEAD, c = P(x, y, hz), e = P(x + HEAD * Q, y - HEAD * Q, hz), r = Math.abs(e[0] - c[0]);
    for (const [k, v] of [["cx", c[0]], ["cy", c[1]], ["rx", r], ["ry", r]]) head.setAttribute(k, v.toFixed(2));
  };
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let stag = value;

  const C = Cam(45, 0.5, 2.55);
  const rim = [];
  for (let k = 0; k < 8; k++) rim.push([SLAB * Math.cos(k * Math.PI / 4), SLAB * Math.sin(k * Math.PI / 4), -BASE]);
  fit(C, rim.concat([[...world(0, -44), PH + BODY + NECK + 2 * HEAD]]), 200, 162);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  put(solid(g), prism(P, front, circ(SLAB, 72), circ(SLAB - 2, 72), -BASE, 0));

  // The plan, dashed on the floor: each side's lines, from the one at the back to its own four corners.
  const at = (l, d) => P(...world(l, d), 0);
  const plan = [-1, 1].map((s) => mk("path", {
    class: "nf dash",
    d: open([at(0, -36), at(0, MIDDLE), at(24 * s, MIDDLE), at(24 * s, FRONT)])
      + open([at(12.5 * s, 29), at(12.5 * s, FRONT), at(37 * s, FRONT), at(37 * s, 29)]),
  }, g));

  const ring = circ(PLINTH, 36), inner = circ(PLINTH - 1, 36);
  const people = SEATS.map(([l, d, ll, ld, side], id) => {
    const grp = mk("g", {}, g), el = solid(grp);
    return { id, side, l, d, ll, ld, grp, el, draw: person(grp, P, front), t: tween(0), drawn: NaN, key: 0 };
  });
  function drawOne(p, t) {
    if (Math.abs(t - p.drawn) < 0.002) return;
    p.drawn = t;
    const [x, y] = world(lerp(p.ll, p.l, t), lerp(p.ld, p.d, t));
    const set = (r) => r.map((q) => ({ ...q, u: q.u + x, v: q.v + y }));
    put(p.el, prism(P, front, set(ring), set(inner), 0, PH));
    p.draw(x, y, PH);
    p.key = x + y;
  }
  let painted = "";
  function order() {
    const seq = people.slice().sort((a, b) => a.key - b.key), sig = seq.map((p) => p.id).join();
    if (sig === painted) return;
    painted = sig;
    for (const p of seq) g.append(p.grp);
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const p of people) { drawOne(p, tval(p.t, now)); if (!tdone(p.t, now)) moving = true; }
    order();
    return moving;
  });
  bag.add(B.unregister);

  let act = null;
  function setActive(a, from) {
    if (a === act) return;
    act = a;
    const now = performance.now();
    for (const p of people) {
      const on = a !== 0 && (a === 2 || p.side === a || p.side === 0);
      tset(p.t, on ? 1 : 0, now, Math.hypot(p.l - from[0], p.d - from[1]) / 25 * stag);
    }
    plan[0].setAttribute("class", a === -1 || a === 2 ? "nf hi" : "nf dash");
    plan[1].setAttribute("class", a === 1 || a === 2 ? "nf hi" : "nf dash");
    people[0].el.sil.classList.toggle("hi", a === 0);
    read.textContent = a === 0 ? "rest" : a === 2 ? "whole" : a < 0 ? "left" : "right";
    B.wake();
  }
  // Picked on the floor: near the back it is the whole plan, otherwise the side the pointer is on.
  function choose([sx, sy]) {
    const [x, y] = unproj(C, sx, sy, 0), l = (x - y) * Q, d = (x + y) * Q;
    if (Math.hypot(l, d) > SLAB + 12) return setActive(0, [l, d]);
    setActive(d < MIDDLE ? 2 : l < 0 ? -1 : 1, [l, d]);
  }
  bag.add(pointer(stage, { move: choose, leave: () => setActive(0, [0, 0]) }));
  bag.add(() => svg.replaceChildren());
  setActive(0, [0, 0]);

  return { set: (v) => { stag = v; }, destroy: bag.dispose, at: P };
}

hairline({
  name: "chart",
  means: "Seven people standing about anywhere glide to their places on an organisation chart drawn on the floor.",
  rules: [1, 2, 4, 5],
  range: [0, 45, 90],
  tour: [[140, 190], [260, 190], [200, 105], null],
  mount,
});
