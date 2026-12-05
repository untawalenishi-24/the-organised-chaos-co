/**
 * Cabinet: a three-drawer filing cabinet, the place a business keeps its
 * people's records. At rest the middle drawer stands a little open, folders
 * showing, its front the one bright mark. The pointer picks a drawer on the
 * cabinet's resting front; it slides out to show its folders and the others
 * close, staggered outwards from it. The slider is the stagger, in ms.
 *
 * The pattern: discrete items (Riffle's). Tweens, a stagger by distance, and a
 * hit test on the closed front, which never moves.
 */
const {
  Cam, clamp, facing, fillet, fit, poly, prism, proj, rings,
  tween, tset, tval, tdone, mk, put, solid, pointer, register, disposer,
} = HL;

const D = 40, WD = 38, N = 3, DH = 20, HT = 2 + N * DH, LIP = 1.6;
const OPEN = 24, AJAR = 13, REST = 1, FOLD = 3;

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let stag = value;

  const C = Cam(45, 0.5, 2.05);
  fit(C, [[0, 0, -3], [D + LIP + OPEN, WD, -3], [D + LIP + OPEN, 0, -3], [0, WD, -3], [0, 0, HT], [D + LIP + OPEN, WD, HT + 7]], 200, 160);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  // the plinth and the body
  const [pr, pi] = rings(-2, -2, D + 2, WD + 2, 3, 1);
  put(solid(g), prism(P, front, pr, pi, -3, 0));
  const [br, bi] = rings(0, 0, D, WD, 2.5, 1.2);
  put(solid(g), prism(P, front, br, bi, 0, HT));

  // drawers bottom to top, then every drawer's folders, so a folder standing
  // proud of an open drawer covers the closed fronts above it
  const drawers = [];
  for (let i = 0; i < N; i++) {
    const el = solid(g), pull = mk("path", { class: "nf" }, g);
    drawers.push({ i, el, pull, z0: 2 + i * DH + 1, z1: 2 + (i + 1) * DH - 1, out: tween(i === REST ? AJAR : 0), drawn: NaN });
  }
  for (const d of drawers) {
    d.folders = [];
    for (let k = FOLD - 1; k >= 0; k--) d.folders.push({ k, el: mk("path", {}, g) });
  }

  /** The screen points of an outline drawn in the plane x = xf, from (y, z) pairs. */
  const onFace = (xf, pts) => pts.map(([y, z]) => P(xf, y, z));

  function draw(d, out) {
    if (Math.abs(out - d.drawn) < 0.01) return;
    d.drawn = out;
    const xf = D + LIP + out, mid = (d.z0 + d.z1) / 2, c = WD / 2;
    const [r, inn] = rings(D, 1.5, xf, WD - 1.5, 1.2, 0.4);
    put(d.el, prism(P, front, r, inn, d.z0, d.z1));
    const bar = onFace(xf, [[c - 7, mid - 1.3], [c + 7, mid - 1.3], [c + 7, mid + 1.3], [c - 7, mid + 1.3]]);
    d.pull.setAttribute("d", poly(fillet(bar, [1, 1, 1, 1])));
    // a folder stands in the drawn-out part only, each with its tab in a different place
    for (const f of d.folders) {
      const x = xf - 4 - f.k * 6;
      if (x < D + 2) { f.el.setAttribute("d", ""); continue; }
      const t = 5 + f.k * 9, zb = d.z1, zt = d.z1 + 4;
      const shape = onFace(x, [[4, zb], [WD - 4, zb], [WD - 4, zt], [t + 9, zt], [t + 9, zt + 3], [t, zt + 3], [t, zt], [4, zt]]);
      f.el.setAttribute("d", poly(fillet(shape, [0.5, 0.5, 1.2, 0.8, 1, 1, 0.8, 1.2])));
    }
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const d of drawers) { draw(d, tval(d.out, now)); if (!tdone(d.out, now)) moving = true; }
    return moving;
  });
  bag.add(B.unregister);

  // the hit test: where the pointer falls on the plane of the closed fronts, which never moves
  const o = P(D + LIP, 0, 0), ey = P(D + LIP, 1, 0), ez = P(D + LIP, 0, 1);
  const vy = [ey[0] - o[0], ey[1] - o[1]], vz = [ez[0] - o[0], ez[1] - o[1]], det = vy[0] * vz[1] - vy[1] * vz[0];
  function hit([sx, sy]) {
    const qx = sx - o[0], qy = sy - o[1];
    const y = (qx * vz[1] - qy * vz[0]) / det, z = (vy[0] * qy - vy[1] * qx) / det;
    if (y < -4 || y > WD + 34 || z < 0 || z > HT + 8) return -1;
    return clamp(Math.floor((z - 2) / DH), 0, N - 1);
  }

  let act = null;
  function setActive(a) {
    if (a === act) return;
    const now = performance.now(), from = a >= 0 ? a : REST;
    act = a;
    for (const d of drawers) {
      const lit = a >= 0 ? d.i === a : d.i === REST;
      tset(d.out, a >= 0 ? (lit ? OPEN : 0) : lit ? AJAR : 0, now, Math.abs(d.i - from) * stag);
      d.el.sil.classList.toggle("hi", lit);
      d.pull.classList.toggle("hi", lit);
    }
    read.textContent = a >= 0 ? `drawer ${N - a}` : "rest";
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
  name: "cabinet",
  means: "A filing cabinet with one drawer ajar; the drawer under the pointer slides out to show its folders.",
  rules: [1, 2, 5, 8],
  range: [0, 50, 100],
  tour: [[226, 112], [236, 196], [232, 152], null],
  mount,
});
