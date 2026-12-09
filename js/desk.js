/**
 * Desk: three things on a slab, the three ways to reach someone. A globe at the
 * back, a letter on a stand at the left, a desk calendar at the front right:
 * one above the other as seen from the left, where the page's cards stand. At rest
 * they sit still and the letter carries the bright edge. The
 * pointer picks the thing whose resting centre it is nearest; that one lifts
 * off the desk and takes the bright edge, and the others settle. The slider is
 * how high it lifts.
 *
 * The pattern: discrete items at different heights. Tweens for the lift, and a
 * pick made on the rest pose of each part, never on the pose on screen.
 */
const {
  Cam, circ, facing, fillet, fit, open, poly, prism, proj, rings, ringAt, run, seg,
  tween, tset, tval, tdone, mk, put, solid, pointer, register, disposer,
} = HL;

const SIDE = 84, BASE = 5, R = 15, GZ = 14 + R, REACH = 50;
const LETTER = [22, 62], GLOBE = [22, 22], CAL = [74, 46];
// Each part's name and resting centre: where it is picked from.
const PARTS = [["letter", [...LETTER, 15]], ["globe", [...GLOBE, GZ]], ["calendar", [...CAL, 16]]];
// The direction the camera looks from, to keep only the near half of a line on the globe.
const VIEW = [0.612, 0.612, 0.5];

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let lift = value;

  const C = Cam(45, 0.5, 2.3);
  fit(C, [[-6, -6, -BASE], [SIDE + 6, SIDE + 6, -BASE], [SIDE + 6, -6, -BASE], [-6, SIDE + 6, -BASE], [...GLOBE, GZ + R + 12]], 200, 164);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  const [sr, si] = rings(-6, -6, SIDE + 6, SIDE + 6, 12, 2);
  put(solid(g), prism(P, front, sr, si, -BASE, 0));

  // Back to front: the globe, then the letter and the calendar in front of it.
  // The globe: a foot, a stem, and a ball with its equator and two meridians.
  const [fr, fi] = rings(GLOBE[0] - 9, GLOBE[1] - 9, GLOBE[0] + 9, GLOBE[1] + 9, 9, 1.2);
  put(solid(g), prism(P, front, fr, fi, 0, 3));
  const [tr, ti] = rings(GLOBE[0] - 1.8, GLOBE[1] - 1.8, GLOBE[0] + 1.8, GLOBE[1] + 1.8, 1.8, 0.5);
  const stem = solid(g);
  const ball = mk("ellipse", { class: "sil" }, g), lines = mk("path", { class: "nf lo" }, g);
  const equator = run(circ(R, 28).map((q) => ({ ...q, u: q.u + GLOBE[0], v: q.v + GLOBE[1] })), front);
  const a0 = Math.atan2(-VIEW[0], VIEW[2]);
  const meridian = (dx, dy, z) => {
    const pts = [];
    for (let k = 0; k <= 14; k++) { const a = a0 + (k / 14) * Math.PI; pts.push(P(GLOBE[0] + dx * R * Math.cos(a), GLOBE[1] + dy * R * Math.cos(a), z + R * Math.sin(a))); }
    return open(pts);
  };
  function drawGlobe(dz) {
    const z = GZ + dz, c = P(GLOBE[0], GLOBE[1], z), e = P(GLOBE[0] + R * Math.SQRT1_2, GLOBE[1] - R * Math.SQRT1_2, z);
    put(stem, prism(P, front, tr, ti, 3, z - R + 1));
    const r = Math.abs(e[0] - c[0]);
    for (const [k, v] of [["cx", c[0]], ["cy", c[1]], ["rx", r], ["ry", r]]) ball.setAttribute(k, v.toFixed(2));
    lines.setAttribute("d", open(ringAt(P, equator, z)) + meridian(1, 0, z) + meridian(0, 1, z));
  }

  // The letter: a stand, and an envelope standing on it, its flap drawn as one fold.
  const [hr, hi] = rings(LETTER[0] - 12, LETTER[1] - 12, LETTER[0] + 12, LETTER[1] + 12, 3, 1);
  put(solid(g), prism(P, front, hr, hi, 0, 5));
  const lBack = mk("path", { class: "lo" }, g), lFace = mk("path", { class: "sil" }, g), lFlap = mk("path", { class: "nf" }, g);
  function drawLetter(dz) {
    const y0 = LETTER[1] - 14, y1 = LETTER[1] + 14, z0 = 5 + dz, z1 = 25 + dz;
    const at = (x) => (y, z) => P(x, y, z), f = at(LETTER[0]), b = at(LETTER[0] - 1.4);
    const sheet = (w) => poly(fillet([w(y0, z0), w(y1, z0), w(y1, z1), w(y0, z1)], [1.4, 1.4, 1.4, 1.4]));
    lBack.setAttribute("d", sheet(b));
    lFace.setAttribute("d", sheet(f));
    lFlap.setAttribute("d", open([f(y0 + 1.2, z1 - 1), f(LETTER[1], z0 + 9), f(y1 - 1.2, z1 - 1)]));
  }

  // The calendar: a foot, and a page with its heading and three rows of days, one of them marked.
  const [cr, ci] = rings(CAL[0] - 12, CAL[1] - 12, CAL[0] + 12, CAL[1] + 12, 3, 1);
  put(solid(g), prism(P, front, cr, ci, 0, 5));
  const cBack = mk("path", { class: "lo" }, g), cFace = mk("path", { class: "sil" }, g);
  const cHead = mk("path", { class: "nf" }, g), cDays = mk("path", { class: "nf lo" }, g), cDay = mk("path", { class: "nf" }, g);
  function drawCalendar(dz) {
    const x0 = CAL[0] - 14, x1 = CAL[0] + 14, z0 = 5 + dz, z1 = 28 + dz;
    const at = (y) => (x, z) => P(x, y, z), f = at(CAL[1]), b = at(CAL[1] - 1.4);
    const page = (w) => poly(fillet([w(x0, z0), w(x1, z0), w(x1, z1), w(x0, z1)], [1.4, 1.4, 1.4, 1.4]));
    cBack.setAttribute("d", page(b));
    cFace.setAttribute("d", page(f));
    cHead.setAttribute("d", seg(f(x0 + 3, z1 - 5), f(x1 - 3, z1 - 5)));
    let days = "";
    for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) {
      const d = seg(f(x0 + 4 + col * 5.6, z1 - 10 - row * 4.4), f(x0 + 7 + col * 5.6, z1 - 10 - row * 4.4));
      if (row === 1 && col === 2) cDay.setAttribute("d", d); else days += d;
    }
    cDays.setAttribute("d", days);
  }

  const parts = [
    { draw: drawLetter, marks: [lFace, lFlap], z: tween(0), drawn: NaN },
    { draw: drawGlobe, marks: [ball], z: tween(0), drawn: NaN },
    { draw: drawCalendar, marks: [cFace, cDay], z: tween(0), drawn: NaN },
  ];

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const p of parts) {
      const dz = tval(p.z, now);
      if (!(Math.abs(dz - p.drawn) <= 0.005)) { p.drawn = dz; p.draw(dz); }
      if (!tdone(p.z, now)) moving = true;
    }
    return moving;
  });
  bag.add(B.unregister);

  // The pick: the part whose resting centre is nearest the pointer, within reach. The centres never move.
  const centres = PARTS.map(([, c]) => P(...c));
  function hit([sx, sy]) {
    let best = -1, near = REACH;
    centres.forEach(([x, y], i) => { const d = Math.hypot(x - sx, y - sy); if (d < near) { near = d; best = i; } });
    return best;
  }

  let act = null;
  function setActive(a) {
    if (a === act) return;
    const now = performance.now();
    act = a;
    parts.forEach((p, i) => {
      const lit = a >= 0 ? i === a : i === 0;
      tset(p.z, i === a ? lift : 0, now, 0);
      for (const el of p.marks) el.classList.toggle("hi", lit);
    });
    read.textContent = a >= 0 ? PARTS[a][0] : "rest";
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
  name: "desk",
  means: "A desk with a letter, a globe and a calendar; the one nearest the pointer lifts and takes the bright edge.",
  rules: [1, 4, 5, 8],
  range: [4, 8, 12],
  tour: [[200, 102], [135, 162], [246, 190], null],
  mount,
});
