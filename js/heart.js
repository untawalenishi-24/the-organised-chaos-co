/**
 * Heart: three people stand together on a low plinth in the middle of a round
 * slab, all at one height. Around them lie eight sheets of paperwork. At rest
 * the sheets are loose: turned at odd angles, at uneven distances, two of them
 * lying on their neighbours, and the one on top of the nearer pile carries the
 * bright edge. Order spreads from the pointer: every sheet whose place is within
 * reach of it turns to face the people and slides onto one even ring around
 * them, later the further it is from the pointer. With the pointer on the
 * people the ring is whole, and the plinth they stand on rises a little and
 * takes the bright edge. The slider is the reach.
 *
 * The pattern: a choice per item, made by distance. A tween per sheet carries
 * it between its two poses; which pose it takes is read from the pointer's
 * place on the slab and the sheet's place on the ring, neither of which moves.
 */
const {
  Cam, circ, clamp, facing, fit, hull, lerp, open, poly, prism, proj, rad, ringAt, rrect, run, seg, unproj,
  tween, tset, tval, tdone, mk, put, solid, pointer, register, disposer,
} = HL;

const SLAB = 52, BASE = 4, PLINTH = 13.5, PH = 3, RISE = 2;
const N = 8, RING = 34, LEN = 8.6, WID = 6.2, THICK = 0.8, STAG = 5;
// Each sheet's loose pose: [distance from the centre, bearing in degrees, turn away from facing the centre, height off the slab].
// Sheet k's place on the ring is at bearing 22.5 + 45k, so nothing lies straight in front of the people.
const LOOSE = [
  [39, 36, 47.5, 0], [35, 85, -47.5, THICK], [40, 101, 37.5, 0], [28, 165, -47.5, 0],
  [40, 214, 37.5, 0], [34, 230, -42.5, THICK], [27, 284, 47.5, 0], [38, 330, -47.5, 0],
];
const MESS = 1;
// Where the three people stand on the plinth, back to front.
const PEOPLE = [[-5, -5], [6.8, -1.8], [-1.8, 6.8]];

const SHEET = rrect(-LEN, -WID, LEN, WID, 1.6), FACE = rrect(-LEN + 0.9, -WID + 0.9, LEN - 0.9, WID - 0.9, 0.8);
// A footprint turned about its own centre and set down at (x, y): the samples and their normals turn together.
const posed = (ring, x, y, a) => {
  const c = Math.cos(a), s = Math.sin(a);
  return ring.map((q) => ({ u: x + q.u * c - q.v * s, v: y + q.u * s + q.v * c, nu: q.nu * c - q.nv * s, nv: q.nu * s + q.nv * c }));
};
const ease = (t) => t * t * (3 - 2 * t);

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
  let reach = value;

  const C = Cam(45, 0.5, 2.9);
  const rim = [];
  for (let k = 0; k < 8; k++) rim.push([SLAB * Math.cos(k * Math.PI / 4), SLAB * Math.sin(k * Math.PI / 4), -BASE]);
  fit(C, rim.concat([[0, 0, PH + RISE + BODY + NECK + 2 * HEAD]]), 200, 162);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  put(solid(g), prism(P, front, circ(SLAB, 72), circ(SLAB - 2, 72), -BASE, 0));

  // The sheets lie flat on the slab, clear of the plinth, so all of them are painted before the people.
  const layer = mk("g", {}, g);
  const sheets = LOOSE.map(([r, at, turn, z], id) => {
    const b = rad(22.5 + 45 * id), grp = mk("g", {}, layer);
    return {
      id, turn, z, grp, el: solid(grp), lines: mk("path", { class: "nf lo" }, grp),
      bearing: 22.5 + 45 * id, sx: RING * Math.cos(b), sy: RING * Math.sin(b),
      lx: r * Math.cos(rad(at)), ly: r * Math.sin(rad(at)),
      t: tween(0), want: 0, drawn: NaN, key: 0,
    };
  });

  function drawSheet(s, t) {
    if (Math.abs(t - s.drawn) < 0.002) return;
    s.drawn = t;
    const x = lerp(s.lx, s.sx, t), y = lerp(s.ly, s.sy, t), a = rad(s.bearing + s.turn * (1 - t));
    // A sheet lying on another stays up until it has slid clear of it.
    const z = s.z * (1 - ease(clamp((t - 0.45) / 0.4, 0, 1)));
    put(s.el, prism(P, front, posed(SHEET, x, y, a), posed(FACE, x, y, a), z, z + THICK));
    // What is written on it: two full lines and a short one, across the sheet.
    const c = Math.cos(a), sn = Math.sin(a), on = (u, v) => P(x + u * c - v * sn, y + u * sn + v * c, z + THICK);
    s.lines.setAttribute("d", seg(on(-4, -3.4), on(-4, 3.4)) + seg(on(0, -3.4), on(0, 3.4)) + seg(on(4, -3.4), on(4, 0.4)));
    s.key = x + y + z * 200;
  }

  // Back to front, a sheet on top of another after the one it lies on.
  let painted = "";
  function order() {
    const seq = sheets.slice().sort((a, b) => a.key - b.key), sig = seq.map((s) => s.id).join();
    if (sig === painted) return;
    painted = sig;
    for (const s of seq) layer.append(s.grp);
  }

  // The people, on their plinth, all at one height.
  const plinth = solid(g), pr = circ(PLINTH, 48), pi = circ(PLINTH - 1.1, 48);
  const people = PEOPLE.map(() => person(g, P, front));
  const lift = tween(0);
  let liftDrawn = NaN;
  function drawCentre(dz) {
    if (Math.abs(dz - liftDrawn) < 0.005) return;
    liftDrawn = dz;
    put(plinth, prism(P, front, pr, pi, 0, PH + dz));
    people.forEach((p, i) => p.draw(PEOPLE[i][0], PEOPLE[i][1], PH + dz));
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const s of sheets) { drawSheet(s, tval(s.t, now)); if (!tdone(s.t, now)) moving = true; }
    order();
    drawCentre(tval(lift, now));
    if (!tdone(lift, now)) moving = true;
    return moving;
  });
  bag.add(B.unregister);

  // Order spreads from the pointer. A sheet's pose is chosen by how far its place on the ring is
  // from the pointer's place on the slab, and it starts later the further away that is.
  let last = [0, 0];
  function aim(pt, held) {
    const now = performance.now();
    if (held) last = pt;
    let tidy = 0;
    for (const s of sheets) {
      const d = Math.hypot(last[0] - s.sx, last[1] - s.sy);
      s.want = held && d < reach ? 1 : 0;
      tidy += s.want;
      tset(s.t, s.want, now, d * STAG);
    }
    const all = tidy === N, some = tidy > 0 && !all;
    for (const s of sheets) s.el.sil.classList.toggle("hi", some ? s.want === 1 : !all && s.id === MESS);
    plinth.sil.classList.toggle("hi", all);
    tset(lift, all ? RISE : 0, now, all ? 240 : 0);
    const text = tidy > 0 ? `tidy ${tidy}` : "rest";
    if (read.textContent !== text) read.textContent = text;
    B.wake();
  }

  // The pick is made on the slab's own surface, which never moves.
  bag.add(pointer(stage, {
    move: (pt) => aim(unproj(C, pt[0], pt[1], 0), true),
    leave: () => aim(last, false),
  }));
  bag.add(() => svg.replaceChildren());
  aim(last, false);

  return {
    set: (v) => { reach = v; },
    destroy: bag.dispose,
    at: P,
  };
}

hairline({
  name: "heart",
  means: "Three people at the centre of loose paperwork; the sheets near the pointer turn to face them and settle into one even ring.",
  rules: [1, 2, 3, 5],
  range: [35.5, 40, 48],
  tour: [[290, 152], [110, 152], [200, 152], null],
  mount,
});
