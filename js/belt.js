/**
 * Belt: a roller conveyor carrying nine blocks. At the far end they are a
 * jumble: turned at odd angles, off the centre line, two of them tipped onto
 * the others. At the near end they stand square on the centre line and finish
 * in a neat stack, whose top block carries the bright edge at rest. A low gate
 * straddles the belt where order begins. The pointer moves the gate along the
 * belt; every block on the near side of it straightens, slides onto the line
 * and settles, staggered by its distance from the gate. The slider is the
 * stagger.
 *
 * The pattern: a scrub and a choice. A spring carries the gate to where the
 * pointer is; a tween per block carries it between its two poses. Which pose
 * a block takes is read from the gate's target, never from where it is drawn.
 */
const {
  Cam, clamp, facing, fit, lerp, poly, prism, proj, rad, rings, rrect, unproj,
  spring, stepS, tween, tset, tval, tdone, mk, put, solid, pointer, register, disposer,
} = HL;

const L = 146, W = 40, M = 6, FRAME = 7, FOOT = 8, CY = W / 2;
const HB = 7.5, BH = 10;
const GH = 26, GMIN = 3, GMAX = 119, REST = 78.5;
// Each block: its place in the line, and its pose in the jumble [x, y, turn in degrees, height off the belt].
// The jumble keeps to the far end, so at rest the gate's lintel crosses none of it.
const BLOCKS = [
  [12, [10, 12, 45, 0]], [31, [27, 30, -20, 0]], [50, [34, 10, 25, 0]],
  [69, [22, 19, 62, BH]], [88, [62, 30, 32, 0]], [107, [76, 12, -40, 0]],
];
const STACK = 132;

const SQUARE = rrect(-HB, -HB, HB, HB, 2.4), LID = rrect(-HB + 1, -HB + 1, HB - 1, HB - 1, 1.4);
// A footprint turned about its own centre and set down at (x, y): the samples and their normals turn together.
const posed = (ring, x, y, a) => {
  const c = Math.cos(a), s = Math.sin(a);
  return ring.map((q) => ({ u: x + q.u * c - q.v * s, v: y + q.u * s + q.v * c, nu: q.nu * c - q.nv * s, nv: q.nu * s + q.nv * c }));
};
const ease = (t) => t * t * (3 - 2 * t);

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let stag = value;

  const C = Cam(45, 0.5, 2.1);
  const low = -(FRAME + FOOT), high = GH + 3.6;
  fit(C, [[-M, -M, low], [L + M, W + M, low], [L + M, -M, low], [-M, W + M, low], [GMIN, -5, high], [GMAX, W + 5, high], [STACK, CY, 3 * BH]], 200, 164);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  // The conveyor: two feet, a frame, and the ends of its rollers along the near side.
  for (const x of [12, L - 30]) {
    const [fr, fi] = rings(x, 3, x + 18, W - 3, 3, 1);
    put(solid(g), prism(P, front, fr, fi, low, -FRAME));
  }
  const [br, bi] = rings(-M, -M, L + M, W + M, 9, 2);
  put(solid(g), prism(P, front, br, bi, -FRAME, 0));
  let caps = "";
  for (let x = 8; x <= L - 8; x += 12.4) {
    const pts = [];
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; pts.push(P(x + 2.2 * Math.cos(a), W + M, -FRAME / 2 + 2.2 * Math.sin(a))); }
    caps += poly(pts);
  }
  mk("path", { class: "nf lo", d: caps }, g);

  // The gate: a far post, painted before every block, and a near post under a lintel, painted between the blocks behind it and the blocks ahead.
  const farPost = solid(g);
  const layer = mk("g", {}, g);
  const gateG = mk("g", {}, layer);
  const nearPost = solid(gateG), lintel = solid(gateG);
  const gateMarks = [farPost.sil, nearPost.sil, lintel.sil];
  const gate = spring(REST);
  let gateDrawn = NaN;
  function drawGate(x) {
    if (Math.abs(x - gateDrawn) < 0.02) return;
    gateDrawn = x;
    const [ar, ai] = rings(x - 1.6, -4.6, x + 1.6, -1.4, 1.2, 0.5);
    put(farPost, prism(P, front, ar, ai, 0, GH));
    const [nr, ni] = rings(x - 1.6, W + 1.4, x + 1.6, W + 4.6, 1.2, 0.5);
    put(nearPost, prism(P, front, nr, ni, 0, GH));
    const [lr, li] = rings(x - 2, -5, x + 2, W + 5, 1.4, 0.6);
    put(lintel, prism(P, front, lr, li, GH, GH + 3.6));
  }

  const blocks = BLOCKS.map(([slot, jumble], id) => ({ id, slot, jumble, oz: 0, el: solid(layer), t: tween(slot > REST ? 1 : 0), drawn: NaN, x: 0, key: 0 }));
  for (let k = 0; k < 3; k++) blocks.push({ id: 6 + k, slot: STACK, jumble: [STACK, CY, 0, k * BH], oz: k * BH, el: solid(layer), t: tween(1), drawn: NaN, x: 0, key: 0 });
  const top = blocks[blocks.length - 1];

  function drawBlock(b, t) {
    if (Math.abs(t - b.drawn) < 0.002) return;
    b.drawn = t;
    const [jx, jy, ja, jz] = b.jumble;
    const x = lerp(jx, b.slot, t), y = lerp(jy, CY, t), a = rad(lerp(ja, 0, t));
    // A block tipped onto the others stays up until it has slid clear of them.
    const z = b.oz + (jz - b.oz) * (1 - ease(clamp((t - 0.5) / 0.45, 0, 1)));
    put(b.el, prism(P, front, posed(SQUARE, x, y, a), posed(LID, x, y, a), z, z + BH));
    b.x = x;
    b.key = x + y + z * 3;
  }

  // Back to front: the blocks behind the gate, the gate, the blocks ahead of it; each set from the far corner forwards.
  let painted = "";
  function order() {
    const seq = blocks.slice().sort((a, b) => a.key - b.key), at = gate.x;
    const sig = seq.map((b) => (b.x < at ? "b" : "a") + b.id).join();
    if (sig === painted) return;
    painted = sig;
    for (const b of seq) if (b.x < at) layer.append(b.el.g);
    layer.append(gateG);
    for (const b of seq) if (b.x >= at) layer.append(b.el.g);
  }

  const B = register(stage, (dt, now) => {
    let moving = stepS(gate, dt);
    drawGate(gate.x);
    for (const b of blocks) { drawBlock(b, tval(b.t, now)); if (!tdone(b.t, now)) moving = true; }
    order();
    return moving;
  });
  bag.add(B.unregister);

  // Where order begins. A block's pose is chosen by the gate's target, and it starts later the further the gate has to travel to reach it.
  function aim(to, held) {
    const now = performance.now();
    let tidy = 0;
    gate.t = to;
    for (const b of blocks) {
      const t = b.slot > to ? 1 : 0;
      tidy += t;
      tset(b.t, t, now, Math.abs(b.slot - gate.x) * stag);
    }
    for (const el of gateMarks) el.classList.toggle("hi", held);
    top.el.sil.classList.toggle("hi", !held);
    const text = held ? `tidy ${tidy}` : "rest";
    if (read.textContent !== text) read.textContent = text;
    B.wake();
  }

  // The pick is made on the belt's own surface, which never moves.
  bag.add(pointer(stage, {
    move: (pt) => aim(clamp(unproj(C, pt[0], pt[1], 0)[0], GMIN, GMAX), true),
    leave: () => aim(REST, false),
  }));
  bag.add(() => svg.replaceChildren());
  aim(REST, false);

  return {
    set: (v) => { stag = v; },
    destroy: bag.dispose,
    at: P,
  };
}

hairline({
  name: "belt",
  means: "A conveyor of blocks, jumbled at one end and in line at the other; the gate follows the pointer and tidies every block it passes.",
  rules: [1, 2, 5, 8],
  range: [0, 5, 10],
  tour: [[258, 203], [181, 164], [98, 122], null],
  mount,
});
