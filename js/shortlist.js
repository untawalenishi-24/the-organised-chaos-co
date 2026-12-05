/**
 * Shortlist: a card file of six profiles, each card carrying a portrait and a
 * few lines. At rest the cards lean back and one stands half up, the one that
 * fits, with the bright edge. The pointer picks a card on the resting top
 * edges; it stands up and lifts, the ones before it lean back and the ones
 * after it lean forward, staggered outwards from it. The slider is the stagger.
 *
 * The pattern: Riffle's. Tweens, a stagger by distance, identity carried by
 * geometry (the portrait), and hit bands along the resting top edges.
 */
const {
  Cam, clamp, facing, fillet, fit, hull, open, poly, proj, rad, ringAt, rrect, run, seg,
  tdone, tset, tval, tween, disposer, mk, pointer, register,
} = HL;

const N = 6, W = 66, H = 48, G = 14, TW = 18, TH = 7, TABS = [6, 26, 46], TK = 1.4;
const LEAN = -14, BACK = -26, FWD = 18, LIFT = 15, PICK = 3, HALF_UP = 8;
const X0 = -5, X1 = W + 5, Y0 = -9, Y1 = (N - 1) * G + 9, WH = 18, WR = 6, WT = 2.4;

const LR = (pts) => (pts[0][0] <= pts[pts.length - 1][0] ? pts : pts.slice().reverse());

/** The file box, which never moves: `far` before the cards, `near` after them. */
function box(P, front, outer, inner) {
  const far = [
    [poly(hull(ringAt(P, outer, 0).concat(ringAt(P, outer, WH)))), "sil"],
    [poly(ringAt(P, inner, WH)), "nf"],
    [open(ringAt(P, run(inner, (q) => !front(q)), 2.5)), "nf lo"],
  ];
  const iF = LR(ringAt(P, run(inner, front), WH)), oT = LR(ringAt(P, run(outer, front), WH)), oB = LR(ringAt(P, run(outer, front), 0));
  const near = [
    [poly([...iF, oT[oT.length - 1], ...oB.slice().reverse(), oT[0]]), "fo"],
    [open(oT), "nf lo"],
    [open(iF), "nf"],
    [open([oT[0], ...oB, oT[oT.length - 1]]), "nf sil"],
  ];
  return { far, near };
}

function card(i) {
  const t0 = TABS[i % 3];
  const shape = fillet(
    [[0, 0], [W, 0], [W, H], [t0 + TW, H], [t0 + TW, H + TH], [t0, H + TH], [t0, H], [0, H]],
    [1, 1, 3, 1.6, 2.2, 2.2, 1.6, 3],
  );
  return { t0, shape };
}

/** Card i leaning th degrees and lifted: its outline, its back edge, and the profile drawn on its face. */
function pose(P, i, shape, th, lift) {
  const yb = i * G, s = Math.sin(rad(th)), c = Math.cos(rad(th));
  const w = (u, v) => P(u, yb + v * s, v * c + lift);
  const wb = (u, v) => P(u, yb + v * s - TK * c, v * c + TK * s + lift);
  const cx = 17, cy = H - 17, ring = [], arch = [];
  for (let k = 0; k <= 16; k++) { const a = (k / 16) * Math.PI * 2; ring.push(w(cx + 6 * Math.cos(a), cy + 6 * Math.sin(a))); }
  for (let k = 0; k <= 10; k++) { const a = (k / 10) * Math.PI; arch.push(w(cx + 11 * Math.cos(a), 7 + 13 * Math.sin(a))); }
  return {
    back: poly(shape.map((p) => wb(p[0], p[1]))),
    face: poly(shape.map((p) => w(p[0], p[1]))),
    who: poly(ring) + open(arch),
    lines: [[H - 13, W - 7], [H - 20, W - 12], [H - 27, W - 18], [14, W - 7]].map(([v, u1]) => seg(w(35, v), w(u1, v))).join(""),
  };
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let stag = value;

  const C = Cam(45, 0.5, 1.78);
  fit(C, [[X0, Y0, 0], [X1, Y1, 0], [X1, Y0, 0], [X0, Y1, 0], [X0, Y0, H + TH], [X1, Y0, H + TH + LIFT]], 200, 166);
  const P = proj(C), front = facing(C);
  const outer = rrect(X0, Y0, X1, Y1, WR, 6), inner = rrect(X0 + WT, Y0 + WT, X1 - WT, Y1 - WT, WR - WT, 6);
  const paths = box(P, front, outer, inner);

  const g = mk("g", {}, svg);
  for (const [d, cls] of paths.far) mk("path", { d, class: cls }, g);
  const cards = [];
  for (let i = 0; i < N; i++) {
    const { shape } = card(i), grp = mk("g", {}, g);
    const back = mk("path", { class: "lo" }, grp), face = mk("path", { class: "sil" }, grp);
    const who = mk("path", { class: "nf" }, grp), lines = mk("path", { class: "nf lo" }, grp);
    cards.push({ shape, back, face, who, lines, a: tween(LEAN), z: tween(0) });
  }
  for (const [d, cls] of paths.near) mk("path", { d, class: cls }, g);

  // hit bands along the RESTING top edges; nothing draws them, and they never move
  const top = (i) => P(W / 2, i * G + H * Math.sin(rad(LEAN)), H * Math.cos(rad(LEAN)));
  const c0 = top(0), c1 = top(1), d = [c1[0] - c0[0], c1[1] - c0[1]];
  const px0 = P(0, 0, 0), px1 = P(1, 0, 0), ex = [px1[0] - px0[0], px1[1] - px0[1]];
  const HALF = W / 2 + 6, det = d[0] * ex[1] - d[1] * ex[0];
  function hit([x, y]) {
    const qx = x - c0[0], qy = y - c0[1];
    const s = (qx * ex[1] - qy * ex[0]) / det, r = (d[0] * qy - d[1] * qx) / det;
    if (Math.abs(r) > HALF || s < -0.5 || s > N + 1) return -1;
    return clamp(Math.round(s), 0, N - 1);
  }

  function draw(i, th, lift) {
    const cd = cards[i], q = pose(P, i, cd.shape, th, lift);
    cd.back.setAttribute("d", q.back);
    cd.face.setAttribute("d", q.face);
    cd.who.setAttribute("d", q.who);
    cd.lines.setAttribute("d", q.lines);
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    cards.forEach((cd, i) => { draw(i, tval(cd.a, now), tval(cd.z, now)); if (!tdone(cd.a, now) || !tdone(cd.z, now)) moving = true; });
    return moving;
  });
  bag.add(B.unregister);

  let act = null;
  /** Pulls card a; -1 is rest, where the one that fits stands half up. */
  function setActive(a) {
    if (a === act) return;
    const now = performance.now(), t = a >= 0 ? a : PICK, from = a >= 0 ? a : act >= 0 ? act : PICK;
    act = a;
    cards.forEach((cd, i) => {
      const delay = Math.abs(i - from) * stag;
      const th = a < 0 ? (i === t ? -4 : LEAN) : i < t ? BACK : i > t ? FWD : 0;
      tset(cd.a, th, now, delay); tset(cd.z, i === t ? (a < 0 ? HALF_UP : LIFT) : 0, now, delay);
      cd.face.classList.toggle("hi", i === t); cd.who.classList.toggle("hi", i === t);
    });
    read.textContent = a >= 0 ? `profile ${String(a + 1).padStart(2, "0")}` : "rest";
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
  name: "shortlist",
  means: "A card file of profiles with one standing half up; the card under the pointer stands up and the rest lean away.",
  rules: [1, 2, 8, 10],
  range: [0, 40, 90],
  tour: [[150, 150], [250, 110], [200, 128], null],
  mount,
});
