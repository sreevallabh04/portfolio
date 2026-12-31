// Exercises, from the side. The angles come from where the bar and the feet are, so that the bar stays over the middle of the foot.
import { cover, dashes, faint, full, group, line, r1, range, shift, solid, tint, W } from './kit.mjs';
import { figure, J, joints, onTorso, reach, stride } from './figure.mjs';
import { pullup } from './front.mjs';

/** A loaded bar from the end: light enough to see the body through it. */
const plates = (x, y, r = 20.600) => [tint({ c: [x, y, r] }, 'gold', 0.1, { part: 'plate' }), line({ c: [x, y, r] }, 'gold', W.out, { part: 'plate' }), faint({ c: [x, y, r * 0.84] }, 'gold', 0.45, W.fine, { part: 'plate' }), faint({ c: [x, y, r * 0.4] }, 'gold', 0.6, W.fine, { part: 'plate' }), full({ c: [x, y, 2.600] }, 'gold', { part: 'bar' })];
const floor = (a, b) => [tint({ e: [(a + b) / 2, 3.500, (b - a) / 2 - 4, 3.500] }, 'mint', 0.12), faint(`M${a} 1H${b}`, 'ink', 0.45, W.mid)];
const path = (x1, y1, x2, y2) => faint(`M${r1(x1)} ${r1(y1)}L${r1(x2)} ${r1(y2)}`, 'gold', 0.55, W.fine, { part: 'path' });
const GRIP = J.grip;
/** Every turn in a pose, in reading order. */
const turns = (bits) => bits.flatMap((b) => (b.g ? [b.turn ?? 0, ...turns(b.g)] : []));
/** at(t) gives the angles at t = 0..1. Puts everything in one box with the ground near the bottom. */
const make = ({ x, top, w, works, root, at, n = 6, loop, before = [], between = [], opts = {}, marks, bottom = 10 }) => {
  const bits = (a) => [...before.flat(), ...((f) => [f[0], ...between, ...f.slice(1)])(figure(a, { root, look: { lit: works, shorts: 'sky' }, ...opts }))], ends = [at(0), at(loop ? 0.5 : 1)];
  return {
    box: [w, r1(bottom - top)], works, ...(loop && { loop }), anchors: ends.map((a) => Object.fromEntries(Object.entries(marks(a)).map(([k, p]) => [k, [r1(p[0] + x), r1(p[1] - top)]]))),
    shift: [x, -top], bits: bits(ends[0]), frames: range(loop ? n : n + 1, (i) => turns(bits(at(i / n)))),
  };
};
const mix = (a, b, t) => Object.fromEntries(Object.keys(a).map((k) => [k, typeof a[k] === 'number' ? a[k] + (b[k] - a[k]) * t : a[k]]));
const between = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
const twin = (a) => ({ ...a, far: { ua: a.ua, fa: a.fa, ...a.far } });
const body = (a, root) => { const j = joints(a, root); return { hip: j.hip, knee: j.knee, foot: j.ankle, shoulder: j.shoulder, elbow: j.elbow, ...(j.grip ? { bar: j.grip } : {}), back: [(j.hip[0] + j.shoulder[0]) / 2, (j.hip[1] + j.shoulder[1]) / 2] }; };

const BACK = [-12, -128.500];
const SQUAT = [{ shank: 5, thigh: 3, torso: 12, head: 4 }, { shank: 36, thigh: -95, torso: 43, head: 20 }];
const squat = (t) => { const a = mix(...SQUAT, t); return twin(reach(a, 'foot', onTorso(a, 'foot', BACK), -1)); };
const DEAD = [{ shank: 14, thigh: -72, torso: 63, head: 42 }, { shank: 0, thigh: 0, torso: -3, head: 0 }], BAR = [[8.500, -20.600], [11.500, -73]];
const dead = (t) => { const a = mix(...DEAD, t), s = joints({ ...a, ua: 0, fa: 0 }, 'foot').shoulder, x = BAR[0][0] + (BAR[1][0] - BAR[0][0]) * t; return twin(reach(a, 'foot', t === 0 ? BAR[0] : t === 1 ? BAR[1] : [x, s[1] + Math.sqrt(57.200 ** 2 - (s[0] - x) ** 2)], 1)); };
const ROW = { shank: 6, thigh: -42, torso: 62, head: 44 }, TO = onTorso(ROW, 'foot', [13, -103]);
const row = (t) => twin(reach(ROW, 'foot', between([12, -38], TO, t), 1));
const press = (t) => twin(reach(mix({ shank: 0, thigh: 0, torso: -2, head: -8 }, { shank: 0, thigh: 0, torso: 2, head: 4 }, t), 'foot', between([13, -131], [3, -187], t), 1));
const curls = (t) => twin(mix({ shank: 0, thigh: 0, torso: 0, head: 0, ua: 3, fa: -12 }, { shank: 0, thigh: 0, torso: -2, head: 0, ua: -8, fa: -142 }, t));
const LIE = { torso: -88, head: -88, thigh: -74, shank: 10, foot: 0 }, S = joints({ ...LIE, ua: 0, fa: 0 }, 'hip').shoulder;
// The bar goes up first and then back over the shoulders, so the forearms stay under it
const bench = (t) => twin(reach(LIE, 'hip', [S[0] + 21 - 19 * t ** 2.200, S[1] - 15.500 - 41.500 * t], 1));
const TOE = [-79, -1];
const split = (t) => { const heel = 40 + 22 * t, hip = between([-39.500, -74.800], [-38, -45], t), c = Math.cos((heel * Math.PI) / 180), s = Math.sin((heel * Math.PI) / 180), v = [J.ankle[0] - J.toe[0], J.ankle[1] - J.toe[1]], ankle = [TOE[0] + v[0] * c - v[1] * s, TOE[1] + v[0] * s + v[1] * c]; return { torso: 2 + 2 * t, head: 0, ...stride(J.ankle, hip), ua: 0, fa: -6, far: { ...stride(ankle, hip), foot: heel, ua: 0, fa: -6 } }; };
/* One leg through a whole step: push off, swing through, knee up, reach, land, stand. The other leg is half a step further. */
const STEP = [[24, 42, 48], [13, 78, 82], [-18, 84, 80], [-50, 60, 46], [-66, 26, 12], [-52, -10, -14], [-31, -4, -5], [-7, 17, 1]].map(([thigh, shank, foot]) => ({ thigh, shank, foot }));
const run = (t) => { const k = Math.round(t * 8), swing = (1 + Math.cos(2 * Math.PI * t)) / 2, limb = (s) => mix({ ua: 48, fa: -40 }, { ua: -42, fa: -136 }, s); return { torso: 9, head: 2, ...STEP[k % 8], ...limb(swing), far: { ...STEP[(k + 4) % 8], ...limb(1 - swing) } }; };
const plank = (t) => mix({ fa: -90, ua: 0, torso: 70, head: 68, thigh: 71, shank: 107, foot: 92 }, { fa: -90, ua: 0, torso: 82.500, head: 80, thigh: 82.500, shank: 83, foot: 90 }, t);
const bell = (x, y) => [solid(`M${x - 11} ${y - 6.500}H${x - 6}V${y + 6.500}H${x - 11}ZM${x + 6} ${y - 6.500}H${x + 11}V${y + 6.500}H${x + 6}Z`, 'gold', { w: W.mid, part: 'dumbbell' }), tint(`M${x - 11} ${y - 6.500}H${x - 6}V${y + 6.500}H${x - 11}ZM${x + 6} ${y - 6.500}H${x + 11}V${y + 6.500}H${x + 6}Z`, 'gold', 0.3), line(`M${x - 6} ${y}H${x + 6}`, 'gold', 2.400)];

/* The bench goes between the far leg and the rest. */
const BENCH = [solid('M-64-31L-61-68H-56L-57-31ZM-8-31L-10-68H-5L-1-31Z', 'dim', { w: W.mid }), solid({ r: [-78, -75, 80, 8, 3.500] }, 'ink', { w: W.mid, part: 'bench' }), tint({ r: [-78, -75, 80, 8, 3.500] }, 'sky', 0.3)];
export const AKA = { squats: 'squat', 'back squat': 'squat', 'bench press': 'bench', deadlifts: 'deadlift', running: 'run', jogging: 'run', sprint: 'run', 'bent over row': 'row', 'barbell row': 'row', 'overhead press': 'press', 'shoulder press': 'press', 'military press': 'press', 'pull-up': 'pullup', 'pull up': 'pullup', 'chin-up': 'pullup', pullups: 'pullup', 'bicep curl': 'curl', 'biceps curl': 'curl', lunges: 'lunge', 'split squat': 'lunge', planks: 'plank' };
export default {
  squat: make({ x: 48, top: -166, w: 104, root: 'foot', works: ['quads', 'glutes', 'adductors', 'lower-back', 'hamstrings'], at: squat, before: [floor(-44, 52), path(4, -132, 4.500, -90)], marks: (a) => body(a, 'foot'), opts: { farLeg: [4, -1.500], over: plates(...BACK) } }),
  bench: make({ x: 92, top: -170, bottom: -18, w: 160, root: 'hip', works: ['chest', 'front-delts', 'triceps'], at: bench, before: [shift(floor(-86, 66), 0, -29.200)], between: BENCH, marks: (a) => body(a, 'hip'), opts: { hold: plates(...GRIP) } }),
  deadlift: make({ x: 52, top: -168, w: 104, root: 'foot', works: ['glutes', 'hamstrings', 'lower-back', 'quads', 'upper-back', 'traps', 'forearms'], at: dead, before: [floor(-46, 48), path(8.500, -20.600, 11.500, -73)], marks: (a) => body(a, 'foot'), opts: { farLeg: [4, -1.500], hold: plates(...GRIP) } }),
  run: make({ x: 74, top: -166, w: 152, root: 'hip', works: ['quads', 'hamstrings', 'glutes', 'calves', 'hip-flexors'], at: run, n: 8, loop: true, before: [floor(-62, 66)], marks: (a) => { const { bar, ...b } = body(a, 'hip'); return b; }, opts: {} }),
  row: make({ x: 50, top: -132, w: 110, root: 'foot', works: ['upper-back', 'lats', 'rear-delts', 'biceps', 'traps', 'lower-back'], at: row, before: [floor(-46, 56)], marks: (a) => body(a, 'foot'), opts: { farLeg: [4, -1.500], hold: plates(...GRIP) } }),
  press: make({ x: 40, top: -212, w: 84, root: 'foot', works: ['front-delts', 'side-delts', 'triceps', 'traps'], at: press, before: [floor(-34, 40)], marks: (a) => body(a, 'foot'), opts: { farLeg: [4, -1.500], hold: plates(...GRIP) } }),
  pullup: (() => { const works = ['lats', 'upper-back', 'biceps', 'rear-delts', 'traps', 'forearms'], at = (t) => pullup(t, works); return { box: [116, 228], works, anchors: [56.500, 9].map((y) => ({ bar: [58, 24], hand: [89, 24], shoulder: [75, r1(y + 24)], lats: [70, r1(y + 44)], hip: [58, r1(y + 67)] })), shift: [58, 24], bits: at(0), frames: range(7, (i) => turns(at(i / 6))) }; })(),
  curl: make({ x: 36, top: -166, w: 84, root: 'foot', works: ['biceps', 'forearms'], at: curls, before: [floor(-30, 44)], marks: (a) => body(a, 'foot'), opts: { farLeg: [4, -1.500], hold: plates(...GRIP, 11) } }),
  lunge: make({ x: 104, top: -164, w: 142, root: 'foot', works: ['quads', 'glutes', 'hamstrings', 'adductors', 'calves'], at: split, before: [floor(-98, 34)], marks: (a) => { const { bar, ...b } = body(a, 'foot'); return { ...b, dumbbell: bar }; }, opts: { hold: bell(...GRIP), farLeg: [-92, 0] } }),
  plank: make({ x: 164, top: -122, bottom: -56, w: 180, root: 'hand', works: ['core', 'front-delts', 'glutes', 'quads'], at: plank, before: [shift(floor(-160, 12), 0, -67)], marks: (a) => body(a, 'hand'), opts: {} }),
};
