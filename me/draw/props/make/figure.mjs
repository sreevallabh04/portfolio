// The person: one jointed figure, 160 tall, facing right. Every pose of every person and exercise is this figure with other angles.
import { cover, curve, faint, group, line, mapPath, r1, shift, tint, W } from './kit.mjs';

/** Where the joints are when he stands straight: the soles on y = 0. Lengths follow the usual body proportions. */
export const J = { toe: [13, -1], ankle: [0, -6.500], knee: [0, -46], hip: [0, -85.500], shoulder: [0, -130], neck: [-0.500, -137], elbow: [0, -100.500], grip: [0.500, -72] };
/* Outlines. Each limb ends in a round around its joint, so bent joints close by themselves. A third number makes a corner. */
const BODY = {
  thigh: [[7.500, -92], [9.300, -80], [9.600, -69], [7.800, -57], [5.700, -50.500], [5.900, -45.500], [3.800, -41.400], [0, -40.700], [-3.800, -42.500], [-5, -47], [-5.700, -55], [-7.700, -66], [-8.800, -76], [-9, -86], [-5, -94], [2, -96]],
  shank: [[5.200, -47], [4.900, -40], [4.200, -30], [3, -17], [3.200, -7], [0, -3.500], [-3.400, -7], [-2.700, -14], [-4.200, -23], [-7.400, -33.500], [-7, -41], [-4.800, -47.500], [0, -51]],
  torso: [[4.600, -141], [5, -135], [7.500, -130], [11.300, -123], [12.300, -116], [10.300, -108.500], [8.900, -100], [8.600, -91], [7.600, -83], [3, -77], [-3, -75.500], [-9, -78], [-11.600, -84.500], [-9.300, -93], [-5.900, -100.500], [-7.600, -109], [-10.400, -119], [-9.900, -127], [-6.500, -133], [-4.600, -138], [-4.500, -142]],
  arm: [[5.800, -133], [6.900, -127], [5, -119.500], [5.900, -112], [4.600, -104.500], [3.700, -100], [1.500, -96.800], [-2, -97], [-3.900, -100.500], [-4.900, -107], [-6.200, -114.500], [-5.300, -121], [-6.700, -128], [-4.500, -134.500], [0.500, -137.300]],
  fore: [[3.500, -102], [4.900, -95.500], [3.700, -87], [2.500, -78], [0, -76], [-2.400, -78], [-3, -86], [-4.500, -94.500], [-4, -100.500], [-1.500, -104.200], [1.500, -104]],
};
const FIST = 'M-2.700-78.500C-4-76-4.500-72.500-3.800-69.500C-3-67 1-66.500 3.600-67.500C5.400-68.500 5.600-72 5-75C4.600-77 3.800-78 2.700-78.500Z';
const OPEN = 'M-2.500-78.500C-3.500-75-3.600-70-2.600-66.500C-2-63.500-1.500-61.500 .200-60.500C1.800-60.200 2.200-62 2.300-65L3-69L5.200-66C6.500-65.500 6.800-67 6-69C4.800-72.500 3.800-76 2.700-78.500Z';
const SHOE = 'M-4-11C-5.500-8.500-7.300-5.500-7-2.500C-6.900-.800-6.500 0-5 0H16.500C18.800 0 19.200-2 18-3.700C16-6 11.500-6.500 8.500-8.500C6.800-9.700 5-11.500 3.900-12C1-10.500-1.500-10.300-4-11Z';
const HEAD = [[-4.600, -141], [-7.300, -146], [-8.400, -151.500], [-6, -157.500], [0.500, -160.600], [7, -158.700], [10.300, -153.700], [10.700, -150.300], [13.300, -146.400], [11.600, -145], [11.900, -143], [11.300, -141.800], [11.200, -139.400], [8, -137.700], [3.500, -138.800], [0, -140]];
const HAIR = [[10, -154.500, 1], [7.800, -158.600], [0.500, -161.400], [-6.500, -158.200], [-9.200, -151.500], [-7.800, -145.500], [-5.500, -142.800, 1], [-3.500, -146, 1], [-2.600, -150], [0.800, -152.500], [4, -154.500], [7, -154]];
/* The muscles seen from the side, with the names of muscles.json. */
const MUSCLE = {
  quads: [[2.500, -90], [7.400, -83], [8.300, -70], [6.800, -58], [4.200, -51.500], [2, -55], [0.700, -66], [0.300, -80]],
  hamstrings: [[-4, -82], [-7.400, -75], [-6.700, -65], [-4.700, -54], [-2.600, -50.500], [-1.300, -58], [-1, -70], [-2, -79]],
  calves: [[-3.700, -45], [-6, -40], [-6.200, -34], [-4.200, -26.500], [-1.800, -21.500], [-0.500, -29], [-0.400, -39], [-1.500, -44.500]],
  tibialis: [[3.600, -42], [3.900, -36], [3.200, -27], [2, -16], [1, -20], [0.900, -32], [1.600, -40]],
  glutes: [[-2, -95.500], [-8, -92], [-10.500, -85], [-8.500, -79], [-3.500, -77], [1.500, -80.500], [3, -87], [0.500, -93]],
  chest: [[3.500, -127], [9.300, -123.500], [11.200, -116.500], [9.200, -110.800], [4, -110], [0, -114], [-0.500, -121]],
  'front-delts': [[1, -136], [4.800, -133.500], [5.900, -127.500], [4.300, -121.500], [1.800, -118.800], [1.200, -127]],
  'side-delts': [[-0.500, -136.500], [0.400, -128], [1, -118.500], [-1, -117], [-2.900, -121], [-2.600, -130]],
  'rear-delts': [[-1.600, -136], [-5, -133], [-5.700, -127.500], [-4.500, -122], [-3.700, -121.500], [-3.200, -129]],
  triceps: [[-4, -120], [-5.200, -114], [-4.200, -106.500], [-2.700, -103], [-1.200, -108], [-1.300, -115.500], [-2.500, -119]],
  biceps: [[2, -117.500], [4.300, -115.500], [4.900, -111.500], [4, -105.500], [2.300, -102.500], [0.700, -107], [0.500, -113.500]],
  forearms: [[2.700, -99.500], [3.900, -95], [2.700, -87], [1.500, -80.500], [-0.800, -82], [-2.200, -88.500], [-3.300, -95], [-0.800, -99]],
  lats: [[-9, -118.500], [-4, -117], [1, -113], [2, -107], [-1, -100.500], [-4.300, -99.500], [-6, -104.500], [-7.900, -111]],
  'upper-back': [[-7.400, -130.500], [-4, -131], [-3, -124], [-4.500, -118.800], [-9.200, -120.300], [-9.200, -126]],
  traps: [[-3.600, -139], [-1, -136], [-2, -132], [-6.800, -131.800], [-5.600, -134.800]],
  core: [[6.500, -109], [8.800, -106.500], [7.700, -98.500], [7.500, -91], [6.300, -84.500], [4.500, -86.500], [4.500, -96], [4.300, -104]],
  obliques: [[3.300, -106.500], [3.500, -98], [3.500, -90], [1, -90], [-1.800, -94], [0.500, -100], [2.300, -105.500]],
  'lower-back': [[-5, -102.500], [-2.500, -99], [-2, -95.500], [-5, -94], [-7.800, -93.500], [-6.600, -96.500]],
  'hip-flexors': [[4, -89], [6.700, -86], [6, -80], [3.500, -78], [2.500, -83]],
};
const WHERE = { thigh: ['quads', 'hamstrings'], shank: ['calves', 'tibialis'], torso: ['traps', 'upper-back', 'chest', 'lats', 'core', 'obliques', 'lower-back', 'glutes', 'hip-flexors'], arm: ['front-delts', 'side-delts', 'rear-delts', 'biceps', 'triceps'], fore: ['forearms'] };
/** Only the two sides of a limb are drawn as a line, not the ends inside a joint. */
const open = (pts, a, b) => curve(pts.slice(a, b), false);
const EDGE = {
  thigh: open(BODY.thigh, 0, 8) + open(BODY.thigh, 9, 14), shank: open(BODY.shank, 1, 5) + open(BODY.shank, 6, 11),
  torso: open(BODY.torso, 0, 9) + open(BODY.torso, 10, 21), arm: curve([...BODY.arm.slice(12), ...BODY.arm.slice(0, 6)], false) + open(BODY.arm, 8, 13), fore: open(BODY.fore, 0, 4) + open(BODY.fore, 5, 10),
};
const FAT = { torso: 1.07, arm: 1.15, fore: 1.12, thigh: 1.05, shank: 1.04 };
const shut = (p) => curve(p, true);

/**
 * The bits of one piece. look: { lit: [muscles that work], far, plain, ink, shirt, shorts }.
 */
function piece(name, look) {
  const { lit = [], far = false } = look, edge = far ? 'dim' : look.ink ?? 'ink', w = far ? W.mid : W.out - 0.2;
  const out = [cover(shut(BODY[name])), line(EDGE[name], edge, w)], lights = [];
  if (!far) out.splice(1, 0, tint(shut(BODY[name]), 'sky', look.plain ? 0.3 : 0.18));
  for (const m of WHERE[name]) {
    const on = lit.includes(m); if (far ? !on || !['quads', 'hamstrings', 'calves'].includes(m) : look.plain && !on) continue;
    if (on) lights.push(tint(shut(MUSCLE[m]), 'mint', far ? 0.3 : 0.66, { part: m })); else out.splice(-1, 0, tint(shut(MUSCLE[m]), 'ink', 0.09, { part: m }));
  }
  // Clothes hang a little wider than the body, with a hem.
  const dress = (d, hem, c, n) => out.push(cover(d), ...(far ? [] : [tint(d, c, 0.36, { part: n })]), line(hem, far ? 'dim' : edge, far ? W.mid : W.mid + 0.1));
  if (look.shorts && name === 'thigh') dress('M9-95C10.800-84 11.400-74 11.200-63.500C5-60.800-5-60.800-10.700-64C-10.400-74-10-84-9.300-88C-6-95 4-98 9-95Z', 'M9.800-90C10.900-82 11.400-73 11.200-63.500C5-60.800-5-60.800-10.700-64C-10.500-70-10.200-77-9.800-82', look.shorts, 'shorts');
  if (look.trousers && name === 'thigh') dress('M9-95C10.800-84 10.600-72 9-60C7.500-52 7-48 6.800-44C6-39-5-39-6-44C-6.500-50-8.500-62-9.600-72C-10.200-80-10-84-9.300-88C-6-95 4-98 9-95Z', 'M9.800-90C10.600-80 10.300-70 9-60C7.500-52 7-48 6.800-44M-6-44C-6.500-50-8.500-62-9.600-72', look.trousers, 'trousers');
  if (look.trousers && name === 'shank') dress('M6.500-49C7.200-38 6.600-24 6.800-7.500C3-5.800-3.500-5.800-7.200-8C-6.800-16-8.300-26-8.200-35C-7.800-42-6.800-46-5.800-49C-3-52.500 4-52.500 6.500-49Z', 'M6.900-43C7.100-32 6.600-20 6.800-7.500C3-5.800-3.500-5.800-7.200-8C-6.800-16-8.300-26-8.200-35C-7.900-40-7.300-43-6.700-46', look.trousers, 'trousers');
  if ((look.shorts || look.trousers) && name === 'torso') dress('M-9.300-93.500C-12.500-88-13-81-10-77.500C-5-73.500 4-74 8.200-82.500L9-93.500C3-91.500-4-91.500-9.300-93.500Z', 'M-4-75.500C-7-75.600-9.500-75.800-10.800-76.800C-13-81-12.500-88-9.300-93.500C-4-91.500 3-91.500 9-93.500L8.900-90', look.shorts ?? look.trousers, look.shorts ? 'shorts' : 'trousers');
  if (look.shirt && name === 'torso') dress('M5.600-134.500C8.500-131 12-125 13-116C11.800-108 10-100 9.600-91.500C3-88.800-5-88.800-10.200-92.500C-8.600-97-6.600-100-6.800-102C-8.600-109-11.200-118-10.800-127C-9.500-131-7-133.500-4.900-136.500C-1.500-132.500 3-131.800 5.600-134.500Z', 'M5.600-134.500C8.500-131 12-125 13-116C11.800-108 10-100 9.600-91.500C3-88.800-5-88.800-10.200-92.500C-8.600-97-6.600-100-6.800-102C-8.600-109-11.200-118-10.800-127C-9.500-131-7-133.500-4.900-136.500C-1.500-132.500 3-131.800 5.600-134.500', look.shirt, 'shirt');
  if (look.shirt && name === 'arm') dress('M.500-137.800C6-136.500 7.800-130 7.300-125L6.800-117C2-115.200-3-115.200-7.200-117.600C-6.800-122-7.700-127-6-132.500C-4.300-136-2-137.600 .500-137.800Z', 'M.500-137.800C6-136.500 7.800-130 7.300-125L6.800-117C2-115.200-3-115.200-7.200-117.600C-6.800-121-7.200-124-7-127', look.shirt, 'shirt');
  return [...(look.trousers && ['thigh', 'shank'].includes(name) ? out.slice(far ? 2 : 3) : out), ...lights].map((b) => ({ ...b, d: mapPath(b.d, (x, y) => [x * FAT[name], y]) }));
}
const shoe = (look) => [cover(SHOE), ...(look.far ? [] : [tint(SHOE, look.shoes ?? 'mint', 0.24)]), line(SHOE, look.far ? 'dim' : look.shoes ?? 'mint', look.far ? W.mid : W.mid + 0.1), ...(look.far ? [] : [faint('M-6.800-3H18M5.500-10.500L3.500-7.500M8.500-8.500L6.800-6', look.shoes ?? 'mint', 0.8)])];
const hand = (look, kind) => [cover(kind === 'open' ? OPEN : FIST), ...(look.far ? [] : [tint(kind === 'open' ? OPEN : FIST, 'sky', look.plain ? 0.3 : 0.14)]), line(kind === 'open' ? OPEN : `${FIST}M.500-75L5-74.600M.800-72.300L5.300-72M.800-69.800L4.800-69.600`, look.far ? 'dim' : look.ink ?? 'ink', W.mid - (kind === 'open' ? 0 : 0.2))];
const head = (look) => shift([cover(shut(HEAD)), tint(shut(HEAD), 'sky', 0.32), line(curve([...HEAD.slice(1), HEAD[0]], false), look.ink ?? 'ink', W.out - 0.2), ...(look.bald ? [] : [cover(shut(HAIR)), tint(shut(HAIR), 'ink', 0.1), line(shut(HAIR), look.ink ?? 'ink', W.fine)]), line('M-.500-149.800C1.500-150.500 2.500-148.500 1.500-146.800C1-146 .300-145.500 0-145', look.ink ?? 'ink', W.fine)], 0, -137 * 0.05, 0.95);

/** A group about a joint, turned by the difference with what it hangs on. */
const G = (joint, turn, ...bits) => group(bits, { turn: r1(turn), about: J[joint] });

/**
 * angles, all measured against standing straight, clockwise: { torso, head, thigh, shank, foot, ua, fa, far: { the same limbs } }.
 * A hanging limb swings forward with a minus. root: what stays in place: 'foot', 'hip' or 'hand'.
 * hold: bits in the hand of the near arm; wear: bits on the torso behind the arm; hands: 'fist' or 'open'.
 */
export function figure(a, { root = 'foot', look = {}, hold = [], holdFar = [], wear = [], hands = 'fist', farLeg = [0, 0], over = [] } = {}) {
  const near = { ...look }, away = { ...look, far: true }, f = { ...a, ...a.far };
  const armOf = (p, l, on, up) => G('shoulder', p.ua - up, ...[G('elbow', p.fa - p.ua, ...piece('fore', l), ...hand(l, hands), ...on)], ...piece('arm', l));
  const upper = (up) => [armOf(f, away, holdFar, up), G('neck', (a.head ?? 0) - up, ...head(near)), ...piece('torso', near), ...wear, armOf(a, near, hold, up), ...over];
  if (root === 'foot') {
    const leg = (p, l, inner) => { const foot = p.foot ?? 0; return G('toe', foot, G('ankle', p.shank - foot, ...piece('shank', l), G('knee', p.thigh - p.shank, ...piece('thigh', l), ...inner)), ...shoe(l)); };
    return [group(shift([leg(f, away, [])], ...farLeg)), leg(a, near, [G('hip', a.torso - a.thigh, ...upper(a.torso))])];
  }
  const down = (p, l, up) => G('hip', p.thigh - up, G('knee', p.shank - p.thigh, G('ankle', (p.foot ?? p.shank) - p.shank, ...shoe(l)), ...piece('shank', l)), ...piece('thigh', l));
  if (root === 'hip') return [down(f, away, 0), down(a, near, 0), G('hip', a.torso, ...upper(a.torso))];
  // Hanging from the hands
  const rest = (up) => [down(f, away, up), down(a, near, up), G('neck', (a.head ?? 0) - up, ...head(near)), ...piece('torso', near), ...wear];
  const hang = (p, l, inner) => G('grip', p.fa, G('elbow', p.ua - p.fa, ...inner, ...piece('arm', l)), ...piece('fore', l), ...hand(l, hands));
  return [group(shift([hang(f, away, [])], ...farLeg)), hang(a, near, [G('shoulder', a.torso - a.ua, ...rest(a.torso))])];
}
/** Where the joints end up, with the root in place. */
export function joints(a, root = 'foot') {
  const spin = ([x, y], deg) => { const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180); return [x * c - y * s, x * s + y * c]; };
  const go = (from, p, q, deg) => { const v = spin([J[q][0] - J[p][0], J[q][1] - J[p][1]], deg); return [from[0] + v[0], from[1] + v[1]]; };
  const o = {};
  if (root === 'foot') { o.toe = J.toe; o.ankle = go(o.toe, 'toe', 'ankle', a.foot ?? 0); o.knee = go(o.ankle, 'ankle', 'knee', a.shank); o.hip = go(o.knee, 'knee', 'hip', a.thigh); o.shoulder = go(o.hip, 'hip', 'shoulder', a.torso); }
  if (root === 'hip') { o.hip = J.hip; o.knee = go(o.hip, 'hip', 'knee', a.thigh); o.ankle = go(o.knee, 'knee', 'ankle', a.shank); o.toe = go(o.ankle, 'ankle', 'toe', a.foot ?? a.shank); o.shoulder = go(o.hip, 'hip', 'shoulder', a.torso); }
  if (root === 'hand') { o.grip = J.grip; o.elbow = go(o.grip, 'grip', 'elbow', a.fa); o.shoulder = go(o.elbow, 'elbow', 'shoulder', a.ua); o.hip = go(o.shoulder, 'shoulder', 'hip', a.torso); o.knee = go(o.hip, 'hip', 'knee', a.thigh); o.ankle = go(o.knee, 'knee', 'ankle', a.shank); return o; }
  o.elbow = go(o.shoulder, 'shoulder', 'elbow', a.ua); o.grip = go(o.elbow, 'elbow', 'grip', a.fa); return o;
}
/** The two arm angles that bring the grip to a point. bend: 1 puts the elbow behind, -1 in front. */
export function reach(a, root, to, bend = 1) {
  const s = joints({ ...a, ua: 0, fa: 0 }, root).shoulder, A = J.elbow[1] - J.shoulder[1], B = J.grip[1] - J.elbow[1], dx = to[0] - s[0], dy = to[1] - s[1], d = Math.min(A + B - 0.01, Math.hypot(dx, dy));
  const base = (Math.atan2(dy, dx) * 180) / Math.PI - 90, in1 = (Math.acos((A * A + d * d - B * B) / (2 * A * d)) * 180) / Math.PI, in2 = (Math.acos((A * A + B * B - d * d) / (2 * A * B)) * 180) / Math.PI;
  let ua = base + bend * in1; while (ua > 135) ua -= 360; while (ua < -225) ua += 360; return { ...a, ua, fa: ua - bend * (180 - in2) };
}
export { MUSCLE, shift };
/** The two leg angles between an ankle and a hip, with the knee in front. */
export function stride(ankle, hip) {
  const A = J.ankle[1] - J.knee[1], B = J.knee[1] - J.hip[1], dx = hip[0] - ankle[0], dy = hip[1] - ankle[1], d = Math.min(A + B - 0.01, Math.hypot(dx, dy)), base = (Math.atan2(dx, -dy) * 180) / Math.PI;
  const at1 = (Math.acos((A * A + d * d - B * B) / (2 * A * d)) * 180) / Math.PI, at2 = (Math.acos((B * B + d * d - A * A) / (2 * B * d)) * 180) / Math.PI; return { shank: base + at1, thigh: base - at2 };
}
/** A point fixed to the torso, out in the world. */
export const onTorso = (a, root, [x, y]) => { const h = joints({ ...a, ua: 0, fa: 0 }, root).hip, c = Math.cos((a.torso * Math.PI) / 180), s = Math.sin((a.torso * Math.PI) / 180), X = x - J.hip[0], Y = y - J.hip[1]; return [h[0] + X * c - Y * s, h[1] + X * s + Y * c]; };
