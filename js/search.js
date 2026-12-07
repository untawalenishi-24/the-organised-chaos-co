/**
 * Search: a line of five candidates along the back of a slab, and nearer the
 * viewer a team of three standing in a row with one place among them left
 * open, marked on the floor.
 * A search ring lies on the floor at the start of the line. The pointer moves
 * the ring to the candidate it is nearest. Most only lift a little while the
 * ring is on them and are set down again. One is the right one: they take the
 * bright edge, leave the line, walk across the slab into the open place, and
 * the team closes up round them, leaving a gap in the line. Pointing at the
 * team brings them too. Leaving sends them back. The slider is the stagger.
 *
 * The pattern: a discrete choice. Tweens for the ring, the lift, the walk and
 * the team closing up, staggered by how far the ring has to travel and then by
 * distance from the open place; the pick is made on the rest pose of the line
 * and one fixed zone over the team, never on the pose on screen.
 */
const {
  Cam, circ, facing, fit, hull, open, poly, prism, proj, rrect, ringAt, run,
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

const TALL = BODY + NECK + 2 * HEAD, BASE = 5, LIFT = 3;
const X0 = -6, Y0 = -6, X1 = 88, Y1 = 78;
// The line: five candidates along the back of the slab. The fourth is the right one.
const N = 5, RIGHT = 3, PITCH = 16, LINE_Y = 8;
const lineX = (i) => 10 + i * PITCH;
// The team: four places in a shallow arc across the front, loose until it is complete; the third is the open place.
// The arc is laid out in the screen's own directions (l runs across to the right, d comes towards the viewer),
// so that nobody stands straight behind anyone else.
const Q = Math.SQRT1_2, TEAM = [-4.2, 72.1], LOOSE = 12.5, CLOSE = 10.8;
const BOW = [4, 0.5, 0, 5], OPEN = 2;
const spot = (k, h) => { const l = TEAM[0] + (k - 1.5) * h, d = TEAM[1] + BOW[k]; return [(l + d) * Q, (d - l) * Q]; };

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let stag = value;

  const C = Cam(45, 0.5, 2.5);
  fit(C, [[X0, Y0, -BASE], [X1, Y1, -BASE], [X1, Y0, -BASE], [X0, Y1, -BASE], [lineX(0), LINE_Y, TALL + LIFT]], 200, 164);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  put(solid(g), prism(P, front, rrect(X0, Y0, X1, Y1, 14, 14), rrect(X0 + 2, Y0 + 2, X1 - 2, Y1 - 2, 12, 14), -BASE, 0));

  // On the floor, painted before anyone who could stand on them: the search ring and the open place's footprint.
  const ring = mk("path", { class: "nf dash" }, g), lens = circ(FOOT + 4.2, 40);
  const place = mk("path", { class: "nf dash" }, g), print = circ(FOOT + 1.8, 28);
  const floorAt = (shape, x, y) => poly(ringAt(P, shape.map((q) => ({ ...q, u: q.u + x, v: q.v + y })), 0));
  const ringX = tween(lineX(0)), gap = { h: tween(LOOSE), drawn: NaN };
  let ringDrawn = NaN;

  // Everyone who keeps their place, back to front: ascending x + y.
  const line = [], team = [];
  for (let i = 0; i < N; i++) if (i !== RIGHT) line.push({ i, x: lineX(i), depth: lineX(i) + LINE_Y, z: tween(0), drawn: NaN });
  for (const k of [0, 1, 3]) {
    const [x, y] = spot(k, LOOSE);
    team.push({ k, depth: x + y, h: tween(LOOSE), drawn: NaN, far: Math.abs(k - OPEN) });
  }
  const still = [...line, ...team].sort((a, b) => a.depth - b.depth);
  for (const s of still) s.p = person(g, P, front);

  // The right one walks, so their place in the paint order follows them.
  // They step out in front of the line and come round to the open place from behind it, clear of everyone on the way.
  const who = person(g, P, front), walk = tween(0), home = [lineX(RIGHT), LINE_Y], VIA = [39.6, 31.1];
  let behind, seen = "";
  function drawWho(t, h) {
    const to = spot(OPEN, h), u = 1 - t;
    const x = u * u * home[0] + 2 * u * t * VIA[0] + t * t * to[0], y = u * u * home[1] + 2 * u * t * VIA[1] + t * t * to[1];
    const key = `${x.toFixed(2)} ${y.toFixed(2)}`;
    if (key === seen) return;
    seen = key;
    let last = null;
    for (const s of still) if (s.depth <= x + y + 0.01) last = s;
    if (last !== behind) { behind = last; (last ? last.p.el.g : place).after(who.el.g); }
    who.draw(x, y, 0);
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    const rx = tval(ringX, now);
    if (!(Math.abs(rx - ringDrawn) <= 0.005)) { ringDrawn = rx; ring.setAttribute("d", floorAt(lens, rx, LINE_Y)); }
    for (const c of line) {
      const z = tval(c.z, now);
      if (!(Math.abs(z - c.drawn) <= 0.005)) { c.drawn = z; c.p.draw(c.x, LINE_Y, z); }
      if (!tdone(c.z, now)) moving = true;
    }
    for (const m of team) {
      const h = tval(m.h, now);
      if (!(Math.abs(h - m.drawn) <= 0.005)) { m.drawn = h; m.p.draw(...spot(m.k, h), 0); }
      if (!tdone(m.h, now)) moving = true;
    }
    const h = tval(gap.h, now);
    if (!(Math.abs(h - gap.drawn) <= 0.005)) { gap.drawn = h; place.setAttribute("d", floorAt(print, ...spot(OPEN, h))); }
    drawWho(tval(walk, now), h);
    if (!tdone(ringX, now) || !tdone(gap.h, now) || !tdone(walk, now)) moving = true;
    return moving;
  });
  bag.add(B.unregister);

  // The pick: the candidate whose resting place is nearest the pointer, or the team's own ground, which brings the right one.
  // Neither the line's places nor the team's zone moves.
  const spots = Array.from({ length: N }, (_, i) => P(lineX(i), LINE_Y, 10));
  const ground = P((TEAM[0] + TEAM[1]) * Q, (TEAM[1] - TEAM[0]) * Q, 9);
  function hit([sx, sy]) {
    let best = -1, near = 26;
    spots.forEach(([x, y], i) => { const d = Math.hypot(x - sx, (y - sy) * 0.7); if (d < near) { near = d; best = i; } });
    if (best >= 0) return best;
    return Math.hypot((sx - ground[0]) / 66, (sy - ground[1]) / 44) < 1 ? RIGHT : -1;
  }

  let act = null, ringOn = 0;
  function setActive(a) {
    if (a === act) return;
    const now = performance.now(), found = a === RIGHT, to = a >= 0 ? a : 0, far = Math.abs(to - ringOn);
    act = a;
    ringOn = to;
    tset(ringX, lineX(to), now, 0);
    for (const c of line) tset(c.z, c.i === a ? LIFT : 0, now, c.i === a ? far * stag : 0);
    // The right one lights up at once and sets off once the ring has all but reached them; the team closes up as they arrive.
    tset(walk, found ? 1 : 0, now, found ? (far + 2) * stag : 0);
    tset(gap.h, found ? CLOSE : LOOSE, now, found ? (far + 6) * stag : 0);
    for (const m of team) tset(m.h, found ? CLOSE : LOOSE, now, found ? (far + 6 + m.far) * stag : 0);
    place.classList.toggle("hi", a < 0);
    ring.classList.toggle("hi", a >= 0 && !found);
    for (const m of who.marks) m.classList.toggle("hi", found);
    read.textContent = a < 0 ? "rest" : found ? "fit" : `0${a + 1}`;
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
  name: "search",
  means: "A search ring moves along a line of candidates; the right one lights up, leaves the line and takes the open place in the team.",
  rules: [1, 2, 4, 5],
  range: [0, 45, 90],
  tour: [[223, 111], [251, 125], [280, 140], null],
  mount,
});
