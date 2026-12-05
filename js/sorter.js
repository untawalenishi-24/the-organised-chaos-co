/**
 * Sorter: a desk letter sorter, five slots between thin dividers, three sheets
 * standing in each. At rest it reads from chaos to clarity: the left slots'
 * sheets stick up crooked, leaning and jutting, and the right-most slot is neat,
 * its front sheet the one bright mark. The pointer is read on the tray's top,
 * which never moves; the sheets near it slide down, straighten and line up, the
 * farther the less. The slider is how far the tidying reaches, in slots.
 *
 * The pattern: a continuous field (Terrain's), one spring per sheet on how
 * ordered it is, with the slots numbered by dots on the tray's lip.
 */
const {
  Cam, clamp, facing, fit, hull, lerp, open, poly, prism, proj, rings, ringAt, run,
  spring, stepS, unproj, flatDot, mk, place, pointer, put, register, disposer, solid,
} = HL;

const SLOTS = 5, W = 30, Y0 = 6, Y1 = 38, T = 1.4, NEAT = 28, DIV = 22, BASE = 6;
const LEN = SLOTS * W;

/** The share of order at u radii from the pointer: 1 → .31 at 42% → .09 at the edge and beyond. */
const falloff = (u) =>
  u <= 0 ? 1 : u <= 0.417 ? 1 - (u / 0.417) * 0.6875 : u <= 1 ? 0.3125 - ((u - 0.417) / 0.583) * 0.2185 : 0.094;

// How each sheet sits when untidy: [extra height, sideways jut, lean], fixed so rest is composed.
const MESS = [
  [14, -6, 6], [5, 4, -4], [18, -2, 7],
  [9, 5, -6], [16, -4, 5], [4, 2, -3],
  [12, -5, -5], [7, 4, 6], [15, 1, -4],
  [6, -3, 5], [13, 5, -6], [8, -2, 3],
  [11, 4, -5], [5, -5, 4], [14, 3, 6],
];
// At rest the tray reads from chaos to clarity, left to right.
const REST = [0, 0.18, 0.42, 0.72, 1];

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  const C = Cam(45, 0.5, 1.7);
  fit(C, [[-4, -4, -BASE], [LEN + 4, Y1 + 10, -BASE], [LEN + 4, -4, -BASE], [-4, Y1 + 10, -BASE], [0, 0, 52], [LEN, Y1, 52]], 200, 166);
  const P = proj(C), front = facing(C);
  let R = value * W, over = null;

  const g = mk("g", {}, svg);
  const [br, bi] = rings(-4, -4, LEN + 4, Y1 + 10, 6, 1.6);
  put(solid(g), prism(P, front, br, bi, -BASE, 0));

  // The slots are numbered by dots on the tray's front lip: one dot for the first, five for the last.
  const lip = mk("g", {}, g), dots = [];
  for (let s = 0; s < SLOTS; s++) {
    const row = [];
    for (let k = 0; k <= s; k++) {
      const d = flatDot(lip, C, 0.5, "dot off");
      place(d, P(s * W + W / 2 + (k - s / 2) * 2.6, Y1 + 5, 0));
      row.push(d);
    }
    dots.push(row);
  }

  // Dividers and sheets, appended by x so nearer plates cover farther ones.
  const parts = [];
  for (let d = 0; d <= SLOTS; d++) parts.push({ x: d * W, kind: "divider" });
  for (let s = 0; s < SLOTS; s++) for (let k = 0; k < 3; k++) {
    const i = s * 3 + k, [h, jut, lean] = MESS[i];
    parts.push({ x: s * W + 9 + k * 6, kind: "sheet", s, h, jut, lean, sp: spring(REST[s], { eps: 0.002 }), drawn: NaN });
  }
  parts.sort((a, b) => a.x - b.x);
  for (const p of parts) {
    p.el = solid(g);
    if (p.kind === "divider") {
      const [r, inn] = rings(p.x - 0.9, 2, p.x + 0.9, Y1 + 4, 0.9, 0.4);
      put(p.el, prism(P, front, r, inn, 0, DIV));
    }
  }
  const sheets = parts.filter((p) => p.kind === "sheet");

  // A sheet leaning by `lean` at its top: the hull of its foot and its shifted top, and one crease.
  function drawSheet(p) {
    const o = clamp(p.sp.x, 0, 1);
    if (Math.abs(o - p.drawn) < 0.001) return;
    p.drawn = o;
    const h = NEAT + lerp(p.h, 0, o), jut = lerp(p.jut, 0, o), lean = lerp(p.lean, 0, o);
    const [foot] = rings(p.x, Y0 + jut, p.x + T, Y1 + jut, 0.7, 0.35);
    const [top, inner] = rings(p.x + lean, Y0 + jut, p.x + lean + T, Y1 + jut, 0.7, 0.35);
    put(p.el, {
      sil: poly(hull(ringAt(P, foot, 0).concat(ringAt(P, top, h)))),
      crease: open(ringAt(P, run(inner, front), h)),
    });
  }

  let lit = SLOTS - 1;
  function light(slot) {
    // The bright stroke marks one slot: the chosen one, or the neat one at rest.
    for (const p of sheets) p.el.sil.classList.toggle("hi", over ? p.s === slot : p.s === lit && p === lastSheet);
    dots.forEach((row, s) => row.forEach((d) => d.setAttribute("class", s === slot ? "dot" : "dot off")));
  }
  const lastSheet = sheets.filter((p) => p.s === SLOTS - 1).reduce((a, b) => (b.x > a.x ? b : a));

  const B = register(stage, (dt) => {
    let m = false;
    for (const p of sheets) { if (stepS(p.sp, dt)) m = true; drawSheet(p); }
    return m;
  });
  bag.add(B.unregister);

  function retarget() {
    let slot = lit;
    if (over) {
      slot = clamp(Math.floor(over[0] / W), 0, SLOTS - 1);
      for (const p of sheets) p.sp.t = falloff(Math.abs(p.s * W + W / 2 - over[0]) / R);
      read.textContent = `slot ${slot + 1}`;
    } else {
      for (const p of sheets) p.sp.t = REST[p.s];
      read.textContent = "rest";
    }
    light(slot);
    B.wake();
  }

  bag.add(pointer(stage, {
    move: (pt) => { over = unproj(C, pt[0], pt[1], 0); retarget(); },
    leave: () => { over = null; retarget(); },
  }));
  bag.add(() => svg.replaceChildren());
  retarget();

  return {
    set: (v) => { R = v * W; if (over) retarget(); },
    destroy: bag.dispose,
    at: P,
  };
}

hairline({
  name: "sorter",
  means: "A letter sorter, crooked at one end and neat at the other; the papers near the pointer slide down and line up.",
  rules: [1, 3, 4, 5],
  range: [0.8, 1.4, 2.2],
  tour: [[128, 161], [200, 197], [272, 234], null],
  mount,
});
