// The same person from the front or the back, 160 tall, the middle at x = 0, the soles on y = 0.
import { cover, curve, faint, full, group, line, mapPath, mirror, move, r1, shift, solid, tint, W } from './kit.mjs';

export const F = { shoulder: [17, -128.500], elbow: [17, -99.500], grip: [17, -71], hip: [7.800, -85.500], knee: [7.800, -46], ankle: [7.800, -6.500] };
const at = (dx, list) => list.map(([x, y, ...c]) => [x + dx, y, ...c]);
/* The right half of the picture. The left half is its mirror image. */
const ARM = at(17, [[-4.500, -131], [-1, -136], [4.500, -134.500], [7.400, -128], [6.600, -119.500], [6, -112], [5, -104], [4, -99], [1.500, -95.500], [-1.500, -95.500], [-4.200, -99.500], [-5.400, -106], [-5.800, -113], [-5.200, -121]]);
const FORE = at(17, [[4, -101], [5.900, -94], [4.600, -86], [2.700, -77.500], [0, -75], [-2.700, -77.500], [-4, -87], [-5.200, -95], [-4.200, -100.500], [-1.500, -103.500], [1.500, -103.500]]);
const THIGH = at(7.800, [[7, -93], [8.800, -84], [9, -75], [8, -64], [6.200, -53], [5.200, -46], [3.800, -41.500], [0, -40], [-3.800, -41.500], [-4.900, -47], [-5.600, -54], [-6.900, -65], [-7.300, -76], [-6, -84], [0, -94]]);
const SHANK = at(7.800, [[4.800, -46], [6.700, -37.500], [5.900, -27.500], [3.300, -14], [3.100, -7], [0, -4], [-3.100, -7], [-3, -14], [-5.500, -28], [-6.200, -37], [-4.600, -46], [0, -50]]);
const HALF = [[4.800, -143], [5.200, -137.500], [10, -134], [17, -131.500], [19, -125], [16.400, -116], [15.400, -108], [13.200, -98], [13.400, -91.500], [15.200, -84], [15.400, -78], [8, -75], [0, -75.500]];
const TORSO = [...HALF, ...HALF.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
const M = {
  'rear-delts': at(17, [[-3, -131], [0, -134], [4, -132.500], [5.600, -127], [4, -121], [0, -119], [-2.500, -124]]), triceps: at(17, [[-3.800, -119], [0, -117], [3.800, -118.500], [4.600, -112], [3.400, -104], [0.500, -101], [-3.200, -104.500], [-4.300, -112]]), forearms: at(17, [[-3, -99], [2.500, -99.500], [4.300, -94], [3, -86], [1, -79.500], [-1.500, -81], [-3.200, -88], [-3.900, -94.500]]),
  traps: [[0, -141], [3.500, -137.500], [10, -132.700], [8, -127.500], [4.200, -121], [0.800, -111], [0, -109]], 'upper-back': [[9, -127], [14.500, -127.500], [15.500, -121], [11, -117.500], [4, -116.500], [5.500, -121.500]], lats: [[3, -115.500], [11, -116.500], [15, -115], [14, -107], [11, -98.500], [6, -95.500], [2.500, -101], [1.500, -108]],
  'lower-back': [[0.800, -108], [2, -100], [5.500, -94.500], [4.500, -90], [0.800, -88.500]], glutes: [[1, -87.500], [6, -91.500], [12.500, -89], [14, -82.500], [11.500, -76.500], [5, -75.200], [1.200, -78.500]], hamstrings: at(7.800, [[-4.500, -74], [2, -74.500], [6.800, -73], [6, -62], [4, -52], [1.500, -50], [0, -56], [-2, -50], [-3.800, -54], [-5.200, -64]]), calves: at(7.800, [[-3.300, -44], [0, -42.500], [3.500, -44], [5.300, -37], [4.200, -29], [1, -26], [0, -31], [-1, -25], [-4.200, -29], [-4.900, -36.500]]),
};
/* The arm from under the sleeve down. */
const LOW = at(17, [[6.300, -118], [6, -112], [5, -104], [4, -99], [1.500, -95.500], [-1.500, -95.500], [-4.200, -99.500], [-5.400, -106], [-5.800, -113], [-5.200, -118.500], [0, -121]]);
const shut = (p) => curve(p, true), side = (p, a, b) => curve(p.slice(a, b), false);
/** Mirrors bits to the left side, joints and turns too. */
export const flip = (bits) => bits.map((b) => ({ ...b, ...(b.d && { d: mirror(b.d, 0) }), ...(b.c && { c: [-b.c[0], b.c[1], b.c[2]] }), ...(b.e && { e: [-b.e[0], ...b.e.slice(1)] }), ...(b.r && { r: [-b.r[0] - b.r[2], ...b.r.slice(1)] }), ...(b.l && { l: [-b.l[0], b.l[1], -b.l[2], b.l[3]] }), ...(b.g && { g: flip(b.g) }), ...(b.turn !== undefined && { turn: r1(-b.turn) }), ...(b.about && { about: [r1(-b.about[0]), b.about[1]] }) }));
const G = (joint, turn, ...bits) => group(bits, { turn: r1(turn), about: F[joint] ?? joint });
const lit = (names, works) => names.map((m) => (works.includes(m) ? tint(shut(M[m]), 'mint', 0.66, { part: m }) : tint(shut(M[m]), 'ink', 0.09, { part: m })));
const skin = (pts, lines, muscles, o = 0.1) => [cover(shut(pts)), tint(shut(pts), 'sky', o), ...muscles, line(lines, 'ink', W.out - 0.2)];
const FISTS = 'M13.500-77C12.500-74 12.500-70 13.800-67.500C15.500-66 19-66 20.500-67.500C21.600-70 21.500-74 20.500-77Z';

/** Pull-up from behind. at: how far (0..1) he's up. The hands stay, the arms swing about them, the body goes straight up. */
const ALOFT = 9, HANG = 56.500, HAND = [31, 0];
function arms(y) {
  const A = 28.500, B = 29, dx = F.shoulder[0] - HAND[0], d = Math.min(A + B - 0.01, Math.hypot(dx, y)), base = (Math.atan2(y, dx) * 180) / Math.PI - 90, a = (Math.acos((A * A + d * d - B * B) / (2 * A * d)) * 180) / Math.PI, b = (Math.acos((A * A + B * B - d * d) / (2 * A * B)) * 180) / Math.PI;
  const fa = base - a; return { fa, ua: fa + 180 - b };
}
export function pullup(t, works) {
  const y = HANG + (ALOFT - HANG) * t, { fa, ua } = arms(y), up = HANG - y, FAR = -2600, tilt = (Math.asin(up / -FAR) * 180) / Math.PI;
  // Drawn hanging from the hand, so upside down: the grip is the root
  const upside = (joint) => F[joint], dx = HAND[0] - F.grip[0], dy = HAND[1] - F.grip[1];
  const arm = shift([G('grip', fa + 180, G('elbow', ua - fa, ...skin(ARM, side(ARM, 2, 8) + side(ARM, 9, 14), lit(['rear-delts', 'triceps'], works))), ...skin(FORE, side(FORE, 0, 4) + side(FORE, 5, 10), lit(['forearms'], works)))], dx, dy);
  const leg = [G('hip', 3, ...skin(THIGH, side(THIGH, 1, 7) + side(THIGH, 8, 13), [])), ];
  void upside;
  const shoe = 'M4.500-11C3.600-6 3.800 2 5.500 7C6.500 9.500 9.500 9.500 10.500 7C12 2 12-6 11.100-11C9-12.500 6.500-12.500 4.500-11Z';
  const low = [G('hip', 3.500, G('knee', -2, cover(shoe), tint(shoe, 'mint', 0.24), line(`${shoe}M5-3.500C7-2.500 9-2.500 11-3.500`, 'mint', W.mid), ...skin(SHANK, side(SHANK, 0, 5) + side(SHANK, 6, 11), lit(['calves'], works))), ...skin(THIGH, side(THIGH, 1, 7) + side(THIGH, 8, 13), lit(['hamstrings'], works)))];
  void leg;
  const shorts = [[0, -73, 1], [2, -62, 1], [17.800, -63.500, 1], [17.400, -78], [14.200, -92, 1], [0, -90.500], [-14.200, -92, 1], [-17.400, -78], [-17.800, -63.500, 1], [-2, -62, 1]];
  const half = lit(['upper-back', 'lats', 'lower-back', 'glutes', 'traps'], works), glutes = half.splice(3, 1), H = [[-7.100, -152], [-7.600, -156], [-5, -160.500], [0, -161.500], [5, -160.500], [7.600, -156], [7.100, -152], [6.400, -147], [4.800, -143.500], [0, -142], [-4.800, -143.500], [-6.400, -147]];
  const bodyBits = [
    ...low, ...flip(low), ...skin(TORSO, side(TORSO, 0, 9) + side(TORSO, 16, 25), [...half, ...flip(half), faint('M0-133V-93', 'ink', 0.35)]),
    solid(shut(shorts), 'ink', { w: W.mid, part: 'shorts' }), tint(shut(shorts), 'sky', 0.36, { part: 'shorts' }), ...(works.includes('glutes') ? [...glutes, ...flip(glutes)] : []), faint('M0-90V-74', 'ink', 0.5),
    solid({ e: [-7.700, -150, 1.800, 3] }, 'ink', { w: W.fine }), solid({ e: [7.700, -150, 1.800, 3] }, 'ink', { w: W.fine }), solid(shut(H), 'ink', { w: W.out - 0.2, part: 'hair' }), tint(shut(H), 'ink', 0.1, { part: 'hair' }), cover('M-4.700-144.500C-3-141.500 3-141.500 4.700-144.500V-140H-4.700Z'), tint('M-4.700-144.500C-3-141.500 3-141.500 4.700-144.500V-140H-4.700Z', 'sky', 0.1),
  ];
  const own = [0, HANG - 60], drop = HANG - F.shoulder[1];
  const hand = shift([cover(FISTS), tint(FISTS, 'sky', 0.12), line(`${FISTS}M14.900-76V-71.500M17-76V-71.200M19.100-76V-71.500`, 'ink', W.mid - 0.2)], dx, dy + 1);
  return [
    ...[1, -1].map((s) => line(`M${s * 50}-10V148`, 'dim', W.out)), line('M-50 0H50', 'gold', 3.200, { part: 'bar' }),
    arm[0], ...flip(arm), group([group(shift(bodyBits, 0, drop), { turn: r1(tilt * 100) / 100, about: own })], { turn: -r1(tilt * 100) / 100, about: [FAR, own[1]] }), ...hand, ...flip(hand),
  ];
}

/** Someone from the front, dressed. arms: how far each arm is turned outward (upper, lower). */
export function facing({ shirt = 'mint', trousers = 'dim', hair = 'short', arms = [[7, 3], [7, 3]], legs = true, smile = true, hands = 'open', slim = 1, seated = false } = {}) {
  const thin = (d, k) => mapPath(d, (x, y) => [17 + (x - 17) * k, y]), slimmer = (bits, k) => bits.map((b) => ({ ...b, ...(b.d && { d: thin(b.d, k) }) }));
  const OPENS = 'M14.300-78C12.800-74 12.600-70 13.500-66C14-63 15.500-60.500 17-60.500C19-60.500 20.500-63 21-66C21.600-70 21.300-74 19.700-78Z';
  const legShape = [[0.800, -78, 1], [0.500, -86], [6, -95], [14.500, -93], [16.600, -84], [16.800, -72], [15, -52], [14, -36], [13.200, -10, 1], [3.200, -10, 1], [2.600, -34], [2.200, -52]], shoe = 'M3-9.500C2.500-5 1.500-2.500 2-.800C2.300 0 3 0 4 0H13.500C15.500 0 16.500-.800 16-2.800C15.500-5 14-7 13.600-9.500C10-11.500 6-11.500 3-9.500Z';
  const leg = [cover(shoe), tint(shoe, 'ink', 0.3), line(`${shoe}M2.200-2.600H16`, 'ink', W.mid), solid(shut(legShape), 'ink', { w: W.out - 0.2, part: 'trousers' }), tint(shut(legShape), trousers, 0.36, { part: 'trousers' })];
  const top = [[5.500, -137.500, 1], [10, -135.200], [15.500, -133], [16, -124], [15, -114], [14.200, -104], [14, -97], [15.600, -85, 1], [0, -83.500], [-15.600, -85, 1], [-14, -97], [-14.200, -104], [-15, -114], [-16, -124], [-15.500, -133], [-10, -135.200], [-5.500, -137.500, 1], [0, -132]];
  // The sleeve runs on from the shoulder: no line where they meet
  const sleeve = 'M9-135.600C13-134.800 17.500-134 20-131.500C22.800-128.500 23.200-122 23.600-113.500C20.500-112 16-112 13.300-113C13.500-117 13.500-121 12-126C10.800-130 9-133 9-135.600Z', edge = 'M9.500-135.500C13-134.800 17.500-134 20-131.500C22.800-128.500 23.200-122 23.600-113.500C20.500-112 16-112 13.300-113L13.600-121';
  const about = [15.800, -129], small = (d) => move(d, 17 - 17 * 0.9, -78 * 0.1, 0.9);
  const arm = ([out, low]) => group([G('elbow', -(low - out), ...slimmer(skin(FORE, side(FORE, 0, 4) + side(FORE, 5, 10), [], 0.3), 0.86), cover(small(hands === 'open' ? OPENS : FISTS)), tint(small(hands === 'open' ? OPENS : FISTS), 'sky', 0.3), line(small(hands === 'open' ? `${OPENS}M16-64V-69M18.500-64V-69` : FISTS), 'ink', W.mid - 0.2)), ...slimmer(skin(LOW, side(LOW, 0, 4) + side(LOW, 5, 10), [], 0.3), 0.88), cover(sleeve, { part: 'shirt' }), tint(sleeve, shirt, 0.36, { part: 'shirt' }), line(edge, 'ink', W.out - 0.2, { part: 'shirt' })], { turn: r1(-out), about });
  const face = [[0, -138.500], [3.600, -139.800], [6.300, -143.500], [7.300, -149], [7.200, -154], [4.800, -159], [0, -160.500], [-4.800, -159], [-7.200, -154], [-7.300, -149], [-6.300, -143.500], [-3.600, -139.800]];
  const HAIRS = {
    short: 'M-7.700-150C-9-157-6-162.500 0-162.800C6-162.500 9-157 7.700-150C7-153 6.300-155 5-156.500C1-155-3-155.500-5-157C-6.300-155-7-153-7.700-150Z',
    long: 'M-7-140C-10-144-9.800-150-8.800-155C-7.500-160.500-4-163 0-163C4-163 7.500-160.500 8.800-155C9.800-150 10-144 7-140C7.500-146 7.800-151 5.500-154.500C2-155.500-1-157-2.500-159C-3.500-155.500-6-154-7.300-151C-7.800-147-7.500-143-7-140Z',
    curly: 'M-7.500-149C-11-151-10.500-156-8-157.500C-8-161.500-3.500-164-1-162.300C2-164.800 6.500-162.500 7-159.500C10.500-158 11-152 7.500-149C7.300-152 6.500-154 5-155.500C2-154.500-2-154.500-5-155.500C-6.500-154-7.300-152-7.500-149Z',
  };
  return [
    ...(legs ? [...leg, ...flip(leg)] : []),
    ...(hair === 'long' ? [solid('M-8-156C-11.500-148-11-138-8.500-134C-4-131 4-131 8.500-134C11-138 11.500-148 8-156Z', 'ink', { w: W.mid, part: 'hair' }), tint('M-8-156C-11.500-148-11-138-8.500-134C-4-131 4-131 8.500-134C11-138 11.500-148 8-156Z', 'ink', 0.06, { part: 'hair' })] : []),
    solid('M-4.300-143V-136.500C-3-131.500 3-131.500 4.300-136.500V-143Z', 'ink', { w: W.mid }), tint('M-4.300-143V-136.500C-3-131.500 3-131.500 4.300-136.500V-143Z', 'sky', 0.24),
    solid(shut(top), 'ink', { w: W.out - 0.2, part: 'shirt' }), tint(shut(top), shirt, 0.36, { part: 'shirt' }), tint('M-5.500-137.500C-9-135.500-14-134-15.500-133C-16-120-14.500-104-14-97L-15.600-85L-8-84C-10-106-6-124 0-132C-2-133-4-135-5.500-137.500Z', 'ink', 0.09), ...flip([arm(arms[0])]), arm(arms[1]),
    ...shift([
    ...(hair === 'long' ? [] : [solid({ e: [-7.500, -149.500, 1.500, 2.600] }, 'ink', { w: W.fine }), solid({ e: [7.500, -149.500, 1.500, 2.600] }, 'ink', { w: W.fine })]),
    solid(shut(face), 'ink', { w: W.out - 0.2, part: 'head' }), tint(shut(face), 'sky', 0.34, { part: 'head' }), solid(HAIRS[hair], 'ink', { w: W.mid, part: 'hair' }), tint(HAIRS[hair], 'ink', 0.1, { part: 'hair' }),
    ...(smile ? [full({ c: [-3, -149.800, 1] }, 'ink'), full({ c: [3, -149.800, 1] }, 'ink'), line('M-2.400-144.300C-1-143 1-143 2.400-144.300', 'ink', W.fine)] : []),
    ], 0, 0.08 * 140, 1.08),
  ];
}
