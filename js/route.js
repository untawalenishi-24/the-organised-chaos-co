/**
 * Route: a board with seven stepping tiles winding away from the viewer, a
 * person standing near the start, and a flag planted past the last tile. The
 * pointer picks a tile by its resting place; the person walks there along the
 * route, tile by tile, and every tile up to them settles under the weight, so
 * the way already travelled sits low and the way ahead stands proud. On the
 * last tile the flag answers: it rises and takes the bright edge. The slider
 * is the stagger of the settling tiles.
 *
 * The pattern: discrete items. One tween carries the person along the route,
 * one per tile carries its height, staggered by distance from where the
 * person set off. The pick is made on the board's own plane, which never moves.
 */
const {
  Cam, circ, clamp, facing, fillet, fit, hull, lerp, open, poly, prism, proj, rings, ringAt, run, unproj,
  tween, tset, tval, tdone, mk, put, solid, pointer, register, disposer,
} = HL;

const T = 14, PITCH = 21, BASE = 5, HIGH = 5, LOW = 1.2, POLE = 37, LIFT = 6, REACH = 15;
// The route, start to end, as cells of the board; the flag stands on the cell past the last tile.
const CELLS = [[0, 3], [1, 3], [2, 3], [2, 2], [2, 1], [1, 1], [1, 0]];
const FLAG = [T / 2, T / 2];
const N = CELLS.length, REST = 1;
const mid = ([i, j]) => [i * PITCH + T / 2, j * PITCH + T / 2];
const MIDS = CELLS.map(mid);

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

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let stag = value;
  const X1 = 2 * PITCH + T + 6, Y1 = 3 * PITCH + T + 6;

  const C = Cam(45, 0.5, 2.55);
  fit(C, [[-6, -6, -BASE], [X1, Y1, -BASE], [X1, -6, -BASE], [-6, Y1, -BASE], [...FLAG, POLE + LIFT + 1]], 200, 164);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  const [sr, si] = rings(-6, -6, X1, Y1, 10, 2);
  put(solid(g), prism(P, front, sr, si, -BASE, 0));

  // The way, dashed on the board from the first tile to the flag; the tiles are painted over it.
  mk("path", { class: "nf dash", d: open([...MIDS, FLAG].map(([x, y]) => P(x, y, 0))) }, g);

  // The flag, furthest back: a foot, a thin pole, and a pennant flying away from the last tile.
  const [fr, fi] = rings(FLAG[0] - 5, FLAG[1] - 5, FLAG[0] + 5, FLAG[1] + 5, 5, 1);
  put(solid(g), prism(P, front, fr, fi, 0, 2.5));
  const [pr, pi] = rings(FLAG[0] - 0.9, FLAG[1] - 0.9, FLAG[0] + 0.9, FLAG[1] + 0.9, 0.9, 0.3);
  const pole = solid(g), pennant = mk("path", { class: "sil" }, g);
  let flagDrawn = NaN;
  function drawFlag(dz) {
    if (Math.abs(dz - flagDrawn) <= 0.005) return;
    flagDrawn = dz;
    const top = POLE + dz, [x, y] = FLAG;
    put(pole, { sil: prism(P, front, pr, pi, 2.5, top).sil, crease: "" });
    pennant.setAttribute("d", poly(fillet([P(x, y, top - 0.5), P(x, y, top - 11.5), P(x - 10, y + 10, top - 6)], [0.6, 0.6, 1.2])));
  }

  // The tiles, back to front: ascending x + y.
  const tiles = CELLS.map(([i, j], n) => {
    const [ring, inner] = rings(i * PITCH, j * PITCH, i * PITCH + T, j * PITCH + T, 3.2, 1);
    return { n, ring, inner, depth: MIDS[n][0] + MIDS[n][1], h: tween(n <= REST ? LOW : HIGH), drawn: NaN };
  });
  const byDepth = tiles.slice().sort((a, b) => a.depth - b.depth);
  for (const t of byDepth) t.el = solid(g);
  function drawTile(t, h) {
    if (Math.abs(h - t.drawn) <= 0.005) return;
    t.drawn = h;
    put(t.el, prism(P, front, t.ring, t.inner, 0, h));
  }

  // The person, kept in front of every tile behind them and behind every tile in front.
  const who = person(g, P, front), at = tween(REST);
  let behind = null, whoDrawn = "";
  function drawWho(pos, now) {
    const a = clamp(Math.floor(pos), 0, N - 2), f = pos - a;
    const x = lerp(MIDS[a][0], MIDS[a + 1][0], f), y = lerp(MIDS[a][1], MIDS[a + 1][1], f);
    const z = lerp(tval(tiles[a].h, now), tval(tiles[a + 1].h, now), f);
    const key = `${x.toFixed(2)} ${y.toFixed(2)} ${z.toFixed(2)}`;
    if (key === whoDrawn) return;
    whoDrawn = key;
    let last = null;
    for (const t of byDepth) if (t.depth <= x + y + 0.01) last = t;
    if (last !== behind) { behind = last; (last ? last.el.g : pennant).after(who.el.g); }
    who.draw(x, y, z);
  }

  const lift = tween(0);
  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const t of tiles) { drawTile(t, tval(t.h, now)); if (!tdone(t.h, now)) moving = true; }
    drawFlag(tval(lift, now));
    drawWho(tval(at, now), now);
    if (!tdone(lift, now) || !tdone(at, now)) moving = true;
    return moving;
  });
  bag.add(B.unregister);

  // The pick: the tile whose resting centre is nearest the pointer on the board's plane, which never moves.
  // The flag, by its foot or anywhere up its pole, picks the last tile.
  const poleFoot = P(...FLAG, 0), poleTop = P(...FLAG, POLE);
  function hit([sx, sy]) {
    if (sx > poleFoot[0] - 40 && sx < poleFoot[0] + 14 && sy > poleTop[1] - 22 && sy < poleFoot[1] - 6) return N - 1;
    const [wx, wy] = unproj(C, sx, sy, HIGH / 2);
    let best = -1, near = REACH;
    MIDS.forEach(([x, y], n) => { const d = Math.hypot(x - wx, y - wy); if (d < near) { near = d; best = n; } });
    if (Math.hypot(FLAG[0] - wx, FLAG[1] - wy) < near) best = N - 1;
    return best;
  }

  let act = null, stood = REST;
  function setActive(a) {
    if (a === act) return;
    const now = performance.now(), to = a >= 0 ? a : REST, from = stood;
    act = a;
    stood = to;
    tset(at, to, now, 0);
    for (const t of tiles) tset(t.h, t.n <= to ? LOW : HIGH, now, Math.abs(t.n - from) * stag);
    const arrived = a === N - 1;
    tset(lift, arrived ? LIFT : 0, now, arrived ? Math.abs(N - 1 - from) * stag : 0);
    const flagLit = a < 0 || arrived;
    pole.sil.classList.toggle("hi", flagLit);
    pennant.classList.toggle("hi", flagLit);
    for (const m of who.marks) m.classList.toggle("hi", !flagLit);
    read.textContent = a < 0 ? "rest" : arrived ? "flag" : `tile ${a + 1}`;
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
  name: "route",
  means: "A person on a winding route of tiles walks to the tile under the pointer; on the last one the flag rises.",
  rules: [1, 2, 4, 5],
  range: [0, 45, 90],
  tour: [[181, 237], [257, 199], [257, 161], null],
  mount,
});
