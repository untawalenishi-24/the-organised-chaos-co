/**
 * Payday: five people stand in a line along the back of a slab, and a pile of
 * five payslips lies on a low tray in front of them. The pointer picks a
 * person by where they stand; the payslips leave the pile from the top and
 * slide out to the feet of everyone up to that person, one after another. With
 * the last one picked everybody has theirs and the tray is empty. The slider
 * is the stagger.
 *
 * The pattern: a discrete choice. A tween per payslip carries it from its
 * place in the pile to its place on the floor, staggered by distance from the
 * person picked; the pick is made on places that never move.
 */
const {
  Cam, circ, facing, fit, hull, lerp, open, poly, prism, proj, ringAt, rrect, run, seg,
  tween, tset, tval, tdone, mk, put, solid, pointer, register, disposer,
} = HL;

const N = 5, PITCH = 18, LINE_Y = 8, SLIP_Y = 27, THICK = 1.5, TRAY = [46, 60], TH = 2.4, BASE = 5;
const X0 = -6, Y0 = -6, X1 = 98, Y1 = 78;
const lineX = (i) => 10 + i * PITCH;
const HW = 6.4, HL_ = 8.2;

// A person: a tapered body under a round head, like a game piece.
const FOOT = 4.8, TOP = 2.8, BODY = 13, HEAD = 3.6, NECK = 0.4;
function person(parent, P, front, x, y) {
  const at = (r) => circ(r, 24).map((q) => ({ ...q, u: q.u + x, v: q.v + y }));
  const el = solid(parent);
  put(el, {
    sil: poly(hull(ringAt(P, at(FOOT), 0).concat(ringAt(P, at(TOP), BODY)))),
    crease: open(ringAt(P, run(at(TOP - 0.8), front), BODY)),
  });
  const hz = BODY + NECK + HEAD, c = P(x, y, hz), e = P(x + HEAD * Math.SQRT1_2, y - HEAD * Math.SQRT1_2, hz), r = Math.abs(e[0] - c[0]);
  const head = mk("ellipse", { class: "sil", cx: c[0].toFixed(2), cy: c[1].toFixed(2), rx: r.toFixed(2), ry: r.toFixed(2) }, el.g);
  return [el.sil, head];
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let stag = value;

  const C = Cam(45, 0.5, 2.35);
  fit(C, [[X0, Y0, -BASE], [X1, Y1, -BASE], [X1, Y0, -BASE], [X0, Y1, -BASE], [lineX(0), LINE_Y, BODY + NECK + 2 * HEAD]], 200, 164);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  put(solid(g), prism(P, front, rrect(X0, Y0, X1, Y1, 14, 14), rrect(X0 + 2, Y0 + 2, X1 - 2, Y1 - 2, 12, 14), -BASE, 0));
  // Where each payslip goes, dashed on the floor at their feet.
  for (let i = 0; i < N; i++) mk("path", { class: "nf dash", d: poly(ringAt(P, rrect(lineX(i) - HW, SLIP_Y - HL_, lineX(i) + HW, SLIP_Y + HL_, 1.6), 0)) }, g);
  const people = Array.from({ length: N }, (_, i) => person(g, P, front, lineX(i), LINE_Y));
  put(solid(g), prism(P, front, rrect(TRAY[0] - HW - 3, TRAY[1] - HL_ - 3, TRAY[0] + HW + 3, TRAY[1] + HL_ + 3, 3.4), rrect(TRAY[0] - HW - 1.8, TRAY[1] - HL_ - 1.8, TRAY[0] + HW + 1.8, TRAY[1] + HL_ + 1.8, 2.4), 0, TH));

  // The pile, painted from the bottom up: the first payslip to leave is the one on top.
  const slips = [];
  for (let i = N - 1; i >= 0; i--) {
    const grp = mk("g", {}, g);
    slips[i] = { i, el: solid(grp), lines: mk("path", { class: "nf lo" }, grp), coin: mk("ellipse", { class: "nf lo" }, grp), t: tween(0), drawn: NaN };
  }
  function drawSlip(s, t) {
    if (Math.abs(t - s.drawn) < 0.002) return;
    s.drawn = t;
    const x = lerp(TRAY[0], lineX(s.i), t), y = lerp(TRAY[1], SLIP_Y, t);
    const pile = TH + (N - 1 - s.i) * THICK, z = lerp(pile, 0, t * t) + Math.sin(Math.PI * t) * 5;
    const ring = rrect(x - HW, y - HL_, x + HW, y + HL_, 1.6), inner = rrect(x - HW + 0.9, y - HL_ + 0.9, x + HW - 0.9, y + HL_ - 0.9, 0.8);
    put(s.el, prism(P, front, ring, inner, z, z + THICK * 0.8));
    const on = (u, v) => P(x + u, y + v, z + THICK * 0.8);
    s.lines.setAttribute("d", seg(on(-3.6, -4.6), on(3.6, -4.6)) + seg(on(-3.6, -1.6), on(1.4, -1.6)));
    const c = on(1.4, 3.6);
    for (const [k, v] of [["cx", c[0]], ["cy", c[1]], ["rx", 5.4], ["ry", 2.7]]) s.coin.setAttribute(k, v.toFixed(2));
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const s of slips) { drawSlip(s, tval(s.t, now)); if (!tdone(s.t, now)) moving = true; }
    return moving;
  });
  bag.add(B.unregister);

  let act = null;
  function setActive(a) {
    if (a === act) return;
    const now = performance.now();
    for (const s of slips) tset(s.t, s.i <= a ? 1 : 0, now, Math.abs(s.i - Math.max(act ?? 0, 0)) * stag);
    act = a;
    people.forEach((marks, i) => marks.forEach((m) => m.classList.toggle("hi", i === a)));
    slips[0].el.sil.classList.toggle("hi", a < 0);
    read.textContent = a < 0 ? "rest" : `0${a + 1}`;
    B.wake();
  }
  // The person whose place, or whose payslip's place, is nearest the pointer.
  const spots = Array.from({ length: N }, (_, i) => P(lineX(i), (LINE_Y + SLIP_Y) / 2, 6));
  function hit([sx, sy]) {
    let best = -1, near = 44;
    spots.forEach(([x, y], i) => { const d = Math.hypot((x - sx) * 1.2, y - sy); if (d < near) { near = d; best = i; } });
    return best;
  }
  bag.add(pointer(stage, { move: (p) => setActive(hit(p)), leave: () => setActive(-1) }));
  bag.add(() => svg.replaceChildren());
  setActive(-1);

  return { set: (v) => { stag = v; }, destroy: bag.dispose, at: P };
}

hairline({
  name: "payday",
  means: "Five people stand in a line; payslips leave a pile one after another and slide to the feet of each of them.",
  rules: [1, 2, 4, 5],
  range: [0, 70, 120],
  tour: [[175, 92], [235, 122], [295, 152], null],
  mount,
});
