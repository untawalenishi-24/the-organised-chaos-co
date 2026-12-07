/**
 * Team: five people gathered in a ring on a round plinth, with one place in
 * the ring left open and marked on the floor, and one more person standing
 * apart, who carries the bright edge. Point at the team and that person walks
 * into the open place while the others close up around them, nearest first.
 * Point at the person alone and they lift, like a piece picked up. Leaving
 * sends them back to where they stood. The slider is the stagger.
 *
 * The pattern: a discrete choice. Tweens for the walk, the lift and the ring
 * closing, staggered by distance from the open place; the pick is made on two
 * fixed zones of the rest pose, never on the pose on screen.
 */
const {
  Cam, circ, facing, fit, hull, open, poly, prism, proj, rad, ringAt, run,
  tween, tset, tval, tdone, mk, put, solid, pointer, register, disposer,
} = HL;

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

const Q = Math.SQRT1_2, TALL = BODY + NECK + 2 * HEAD;
// The floor, in the screen's own directions: l runs across to the right, d comes towards the viewer.
const at = (l, d) => [(l + d) * Q, (d - l) * Q];
const DISC = 42, BASE = 5, LOOSE = 18, CLOSE = 15, LIFT = 4;
const G = [-12, 0], APART = [27, 9];
// Where each of the five stands on the ring, in degrees round from the viewer's side, back to front.
// The ring is turned a little so that nobody stands straight behind anyone else; the open place is at the front.
const TEAM = [195, 135, 255, 75, 315], GAP = 15;
const spot = (deg, R) => at(G[0] + R * Math.sin(rad(deg)), G[1] + R * Math.cos(rad(deg)));

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let stag = value;

  const C = Cam(45, 0.5, 3.5);
  fit(C, [
    [...at(-DISC, 0), -BASE], [...at(DISC, 0), -BASE], [...at(0, DISC), -BASE], [...at(0, -DISC), 0],
    [...spot(195, LOOSE), TALL], [...spot(135, LOOSE), TALL], [...at(...APART), TALL + LIFT],
  ], 200, 162);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  put(solid(g), prism(P, front, circ(DISC, 96), circ(DISC - 2, 96), -BASE, 0));

  // The open place: a dashed footprint on the floor, painted before anyone who could stand on it.
  const place = mk("path", { class: "nf dash" }, g), print = circ(FOOT + 1.8, 28);
  const gap = { r: tween(LOOSE), drawn: NaN };

  // Back to front. The newcomer is never behind anyone they overlap, so they are painted last.
  const team = TEAM.map((deg) => {
    const turn = Math.abs(deg - GAP);
    return { deg, p: person(g, P, front), r: tween(LOOSE), drawn: NaN, far: Math.min(turn, 360 - turn) / 60 };
  });
  const guest = person(g, P, front), walk = tween(0), lift = tween(0);
  guest.marks.forEach((m) => m.classList.add("hi"));
  const from = at(...APART), to = spot(GAP, CLOSE);
  let seen = "";

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const m of team) {
      const r = tval(m.r, now);
      if (!(Math.abs(r - m.drawn) <= 0.005)) { m.drawn = r; m.p.draw(...spot(m.deg, r), 0); }
      if (!tdone(m.r, now)) moving = true;
    }
    const r = tval(gap.r, now);
    if (!(Math.abs(r - gap.drawn) <= 0.005)) {
      gap.drawn = r;
      const [x, y] = spot(GAP, r);
      place.setAttribute("d", poly(ringAt(P, print.map((q) => ({ ...q, u: q.u + x, v: q.v + y })), 0)));
    }
    const t = tval(walk, now), z = tval(lift, now), key = `${t.toFixed(4)} ${z.toFixed(3)}`;
    if (key !== seen) { seen = key; guest.draw(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, z); }
    if (!tdone(gap.r, now) || !tdone(walk, now) || !tdone(lift, now)) moving = true;
    return moving;
  });
  bag.add(B.unregister);

  // The pick: two fixed zones on the rest pose, the ring of people and the person apart. Neither moves.
  const ring = P(...at(...G), 9), alone = P(...from, 10);
  function hit([sx, sy]) {
    if (Math.hypot((sx - ring[0]) / 86, (sy - ring[1]) / 74) < 1) return 1;
    if (Math.hypot(sx - alone[0], sy - alone[1]) < 46) return 0;
    return -1;
  }

  let act = null;
  function setActive(a) {
    if (a === act) return;
    const now = performance.now();
    act = a;
    for (const m of team) tset(m.r, a === 1 ? CLOSE : LOOSE, now, m.far * stag);
    tset(gap.r, a === 1 ? CLOSE : LOOSE, now, 0);
    tset(walk, a === 1 ? 1 : 0, now, 0);
    tset(lift, a === 0 ? LIFT : 0, now, 0);
    read.textContent = a === 1 ? "team" : a === 0 ? "new" : "rest";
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
  name: "team",
  means: "A team in a ring with one place left open; point at them and the person standing apart walks in while the ring closes up.",
  rules: [1, 2, 4, 5],
  range: [0, 45, 90],
  tour: [[294, 150], [150, 128], [172, 180], null],
  mount,
});
