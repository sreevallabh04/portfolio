import { arc, at, boxesPath, cover, curve, dashes, dotsPath, faint, full, group, grow, line, mirror, move, norm, part, range, shift, solid, tint, W } from './kit.mjs';

/** Always the same "chance", so that a drawing doesn't change when it's made again. */
const dice = (seed) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
/** A branch that gets thinner: the outline around a middle line. */
export function taper(pts, a, b, close = true) {
  const L = [], R = [], n = pts.length;
  pts.forEach(([x, y], i) => { const p = pts[Math.max(0, i - 1)], q = pts[Math.min(n - 1, i + 1)], dx = q[0] - p[0], dy = q[1] - p[1], m = Math.hypot(dx, dy) || 1, w = (a + (b - a) * (i / (n - 1)) ** 0.8) / 2; L.push([x - (dy / m) * w, y + (dx / m) * w]); R.unshift([x + (dy / m) * w, y - (dx / m) * w]); });
  return curve([...L.map((p, i) => (i === L.length - 1 ? [...p, 1] : p)), ...R.map((p, i) => (i === 0 ? [...p, 1] : p))], false) + (close ? 'Z' : '');
}
/** One leaf from its stalk at (x, y), `s` long. */
const leaf = (x, y, s, deg) => move('M0 0Q5-5.500 10 0Q5 5.500 0 0Z', x, y, s / 10, deg);
/** Leaves around a middle point, pointing outward and a little up. */
const leaves = (cx, cy, rx, ry, n, s, seed) => { const d = dice(seed); return range(n, (i) => { const a = (i / n) * 360 + d() * 40, k = Math.sqrt(0.12 + 0.88 * d()), p = [cx + Math.cos((a * Math.PI) / 180) * rx * k, cy + Math.sin((a * Math.PI) / 180) * ry * k]; return leaf(p[0], p[1], s * (0.75 + 0.5 * d()), a + (d() - 0.5) * 90); }).join(''); };

/* The big tree stands at (110, 197). Three limbs, and each carries its own leaves and side branches, so that it's a real tree at every size on the way. */
const blob = (x, y, rx, ry, seed) => { const d = dice(seed); return curve(range(9, (i) => { const k = 0.92 + 0.2 * d(); return [x + Math.cos((i / 9) * 2 * Math.PI) * rx * k, y + Math.sin((i / 9) * 2 * Math.PI) * ry * k]; }), true, 1.1); };
const TRUNK = 'M82 198C93 195 101 188 102.300 172C103 162 103.500 154 101 146C104 143 117 143 120.500 145C118 154 118 162 118.700 172C119.500 187 126 194 139 198C130 197 126 199 121 197.500C117 196 114 199 110 198.500C106 199 103 196 99 197.800C94 199 90 197 82 198Z';
const crown = (...c) => tint(c.map(([x, y, rx, ry, seed]) => blob(x, y, rx, ry, seed)).join(''), 'mint', 0.1, { part: 'crown' });
const clump = ([x, y, rx, ry, seed], o, about) => [full(leaves(x, y, rx, ry, rx < 30 ? 13 : 21, 11, seed), 'mint', { o, part: 'leaf' }), line(leaves(x, y, rx * 0.95, ry * 0.95, rx < 30 ? 4 : 7, 11, seed + 5), 'mint', W.fine, { part: 'leaf' })];
const limb = (pts, a, b, from, to, ...on) => group([line(taper(pts, a, b), 'mint', 2.600, { part: 'branch' }), cover(taper(pts, a, b), { part: 'branch' }), ...on], { from, to, about: pts[0] });
const C = { l: [62, 96, 34, 26, 3], r: [158, 92, 35, 27, 11], m: [110, 104, 36, 24, 23], nl: [82, 62, 36, 27, 37], nr: [140, 58, 35, 27, 41], top: [111, 36, 34, 25, 59], fl: [38, 74, 24, 19, 67], fr: [184, 70, 24, 19, 71] };
const ROOT = [110, 197], tree = () => [
  tint({ e: [110, 198, 62, 7] }, 'mint', 0.1), faint('M34 198H186', 'mint', 0.5), full('M106.500 199C105 196 107 193 110 193S115 196 113.500 199Z', 'gold', { part: 'seed' }),
  ...grow(0, 0.07, line('M110 196C110.500 192 109.500 189 110 186', 'mint', 2, { part: 'sprout', about: ROOT }), full(leaf(110, 187, 11, -130) + leaf(110, 187, 11, -50), 'mint', { part: 'sprout', about: ROOT })),
  group([
    line(TRUNK, 'mint', 2.600, { part: 'trunk' }),
    limb([[107, 156], [97, 134], [78, 116], [60, 97]], 9, 1.200, 0.03, 0.34, crown(C.l), limb([[80, 118], [62, 106], [50, 90], [37, 70]], 4, 0.800, 0.3, 0.84, crown(C.fl), ...clump(C.fl, 0.5)), ...clump(C.l, 0.42)),
    limb([[114, 156], [125, 133], [144, 113], [160, 93]], 9, 1.200, 0.05, 0.4, crown(C.r), limb([[143, 113], [160, 99], [172, 86], [185, 66]], 4, 0.800, 0.36, 0.92, crown(C.fr), ...clump(C.fr, 0.4)), ...clump(C.r, 0.54)),
    limb([[110, 152], [107, 120], [110, 88], [111, 34]], 10, 0.800, 0, 0.2, crown(C.top, C.m), limb([[107, 116], [100, 96], [92, 82], [82, 58]], 5, 0.800, 0.14, 0.6, crown(C.nl), ...clump(C.nl, 0.56)), limb([[110, 104], [120, 88], [130, 76], [142, 52]], 5, 0.800, 0.18, 0.66, crown(C.nr), ...clump(C.nr, 0.4)), ...clump(C.top, 0.5), ...clump(C.m, 0.58)),
    cover(TRUNK, { part: 'trunk' }), tint(TRUNK, 'mint', 0.14), faint('M107 192C109 178 107 166 108 156M112 190C113 176 112 164 114 153M103 184C105 178 105 172 104.500 164M119 186C117 180 116.500 172 117 164', 'mint', 0.6),
  ], { from: 0.02, to: 0.74, about: ROOT }),
];
/* Coins between the leaves. Each is one bit: a rim, a gap you can see through, and a middle. They sit in a group that grows exactly like the tree. */
const FRUIT = [[110, 106], [112, 66], [62, 92], [160, 88], [112, 30], [86, 82], [84, 56], [134, 82], [142, 54], [36, 72], [186, 68]], WHEN = [0.26, 0.34, 0.44, 0.5, 0.56, 0.62, 0.68, 0.73, 0.78, 0.86, 0.92];
const round = (x, y, r, way) => norm(`M${x - r} ${y}A${r} ${r} 0 1 ${way} ${x + r} ${y}A${r} ${r} 0 1 ${way} ${x - r} ${y}Z`);
const coins = () => group(FRUIT.map(([x, y], i) => ({ ...full(round(x, y, 7.200, 1) + round(x, y, 5.300, 0) + round(x, y, 4.200, 1), 'gold', { part: 'coin' }), from: WHEN[i], to: Math.round((WHEN[i] + 0.08) * 100) / 100, about: [x, y - 7] })), { from: 0.02, to: 0.74, about: ROOT });

export default {
  tree: { box: [220, 206], stages: 5, tags: ['growth', 'nature'], aka: ['big tree', 'oak', 'plant tree', 'growing tree'], anchors: { top: [110, 14], crown: [140, 58], branch: [90, 128], trunk: [110, 170], roots: [110, 197], leaf: [160, 90] }, bits: tree() },
  'money-tree': { box: [220, 206], stages: 5, tags: ['growth', 'money'], aka: ['coin tree', 'tree of coins', 'compound interest', 'compounding', 'investment', 'wealth'], anchors: { top: [110, 14], crown: [140, 58], coin: [160, 88], branch: [90, 128], trunk: [110, 170], roots: [110, 197], leaf: [62, 92] }, base: 'tree', bits: [coins()] },
  seedling: { box: [128, 140], stages: 4, tags: ['growth', 'nature'], aka: ['sprout', 'plant', 'sapling', 'seed', 'start', 'beginning', 'habit'], anchors: { leaf: [98, 42], stem: [64, 86], soil: [64, 124], bud: [63, 34] }, bits: (() => {
    const R = 'M64 78C66 54 86 38 118 36C118 62 98 82 64 78Z', L = 'M64 92C58 72 40 60 12 62C16 84 36 100 64 92Z', T = 'M63 48C54 38 54 24 64 12C73 24 73 38 63 48Z', soil = 'M10 128C20 116 40 111 64 111S108 116 118 128Z';
    return [
      tint({ e: [64, 130, 56, 6] }, 'mint', 0.1), solid(soil, 'ink'), tint(soil, 'gold', 0.16), faint('M30 122H36M52 118H57M76 120H82M94 123H99M64 125H68', 'gold', 0.7, 1.600),
      group([line('M64 113C66 96 62 80 64 64C64.500 58 63.500 52 63 46', 'mint', 3, { part: 'stem' }),
        ...grow(0.08, 0.5, ...[{ s: L, v: 'M64 92C48 82 32 72 12 62M50 84C46 88 42 91 38 93M40 77C35 81 31 84 27 84M46 82C46 76 44 71 41 67' }].flatMap(({ s, v }) => [solid(s, 'mint', { part: 'leaf', about: [64, 92] }), tint(s, 'mint', 0.26, { part: 'leaf', about: [64, 92] }), faint(v, 'mint', 0.8, W.fine, { part: 'leaf', about: [64, 92] })])),
        ...grow(0.2, 0.7, solid(R, 'mint', { part: 'leaf', about: [64, 78] }), tint(R, 'mint', 0.36, { part: 'leaf', about: [64, 78] }), tint('M64 78C66 54 86 38 118 36C102 44 82 58 64 78Z', 'ink', 0.12, { part: 'leaf', about: [64, 78] }), faint('M64 78C78 60 96 46 118 36M80 62C80 56 82 51 84 48M92 52C93 47 95 44 98 42M78 64C86 68 92 69 98 68M90 54C98 57 104 57 110 55', 'mint', 0.9, W.fine, { part: 'leaf', about: [64, 78] })),
        ...grow(0.55, 1, solid(T, 'mint', { part: 'bud', about: [63, 48] }), tint(T, 'mint', 0.5, { part: 'bud', about: [63, 48] }), faint('M63.500 46V24', 'mint', 0.9, W.fine, { part: 'bud', about: [63, 48] }))], { from: 0, to: 0.55, about: [64, 113] }),
    ];
  })() },
  sun: { box: [150, 150], tags: ['nature', 'weather'], aka: ['sunny', 'day', 'morning', 'summer', 'heat', 'daylight', 'vitamin d'], anchors: { middle: [75, 75], ray: [128, 34] }, bits: [
    
    group([full(range(8, (i) => { const a = i * 45, p = at(75, 75, 67, a), q = at(75, 75, 44, a - 7), r = at(75, 75, 44, a + 7); return `M${p.join(' ')}L${q.join(' ')}L${r.join(' ')}Z`; }).join(''), 'gold', { o: 0.85 }), line(dashes(range(8, (i) => [...at(75, 75, 45, i * 45 + 22.500), ...at(75, 75, 57, i * 45 + 22.500)])), 'gold', 2.200)], { part: 'rays', turn: 0, about: [75, 75] }),
    solid({ c: [75, 75, 34] }, 'gold', { part: 'disc' }), tint({ c: [75, 75, 34] }, 'gold', 0.72), tint('M75 41A34 34 0 0 0 41 75A34 34 0 0 0 51 99C55 76 72 57 99 51A34 34 0 0 0 75 41Z', 'ink', 0.2), faint(arc(75, 75, 27, 185, 255), 'ink', 0.9, 2),
  ] },
  cloud: { box: [170, 116], tags: ['nature', 'weather', 'technology'], aka: ['cloudy', 'cloud computing', 'icloud', 'online', 'internet storage', 'aws', 'saas'], anchors: { top: [92, 14], middle: [84, 66], bottom: [84, 100] }, bits: [
    cover('M98 34A26 26 0 0 1 146 42A24 24 0 0 1 144 89H112Z'), tint('M98 34A26 26 0 0 1 146 42A24 24 0 0 1 144 89H112Z', 'sky', 0.08), line('M106 30A26 26 0 0 1 146 42A24 24 0 0 1 144 89', 'dim', W.mid),
    solid('M40 102A27 27 0 0 1 35.500 48.500A25 25 0 0 1 58 34A34 34 0 0 1 121 45A29 29 0 0 1 124 102Z', 'ink'), tint('M40 102A27 27 0 0 1 35.500 48.500A25 25 0 0 1 58 34A34 34 0 0 1 121 45A29 29 0 0 1 124 102Z', 'sky', 0.24),
    tint('M40 102A27 27 0 0 1 35.500 48.500A25 25 0 0 1 58 34A34 34 0 0 1 104 23C78 30 62 46 60 62C44 62 36 76 40 102Z', 'ink', 0.1), faint('M58 34A25 25 0 0 1 72 40M121 45A29 29 0 0 0 108 47M35.500 48.500A27 27 0 0 1 44 48', 'ink', 0.65, W.mid), faint('M20 72A21 21 0 0 1 34 55M66 27A28 28 0 0 1 84 17', 'ink', 0.85, 2),
  ] },
  rain: { box: [170, 150], tags: ['nature', 'weather'], aka: ['rainy', 'monsoon', 'storm', 'shower', 'raining'], anchors: { cloud: [84, 50], drops: [84, 126] }, bits: [
    cover('M98 24A26 26 0 0 1 146 32A24 24 0 0 1 144 79H112Z'), line('M106 20A26 26 0 0 1 146 32A24 24 0 0 1 144 79', 'dim', W.mid),
    solid('M40 92A27 27 0 0 1 35.500 38.500A25 25 0 0 1 58 24A34 34 0 0 1 121 35A29 29 0 0 1 124 92Z', 'ink', { part: 'cloud' }), tint('M40 92A27 27 0 0 1 35.500 38.500A25 25 0 0 1 58 24A34 34 0 0 1 121 35A29 29 0 0 1 124 92Z', 'sky', 0.16), tint('M40 92A27 27 0 0 1 14 66C40 76 110 74 150 56A29 29 0 0 1 124 92Z', 'deep', 0.4), faint('M58 24A25 25 0 0 1 72 30M121 35A29 29 0 0 0 108 37', 'ink', 0.6, W.mid), faint('M20 62A21 21 0 0 1 34 45', 'ink', 0.85, 2),
    ...[[[40, 104], [70, 102], [100, 104], [130, 100]], [[54, 118], [84, 118], [114, 118]], [[36, 128], [66, 133], [96, 132], [128, 124]]].flatMap((row, i) => [full(row.map(([x, y]) => `M${x} ${y}C${x + 1} ${y + 4} ${x + 2.200} ${y + 6} ${x + 0.500} ${y + 9.500}C${x - 1} ${y + 12.500} ${x - 5.500} ${y + 12} ${x - 5.800} ${y + 8.500}C${x - 6} ${y + 5} ${x - 2} ${y + 3.500} ${x} ${y}Z`).join(''), 'sky', { o: [0.95, 0.75, 0.55][i], part: 'drops' })]),
  ] },
  mountain: { box: [196, 136], tags: ['nature', 'goal'], aka: ['mountains', 'peak', 'summit', 'hill', 'challenge', 'climb', 'everest', 'himalaya', 'big goal'], anchors: { top: [108, 22], flag: [118, 10], snow: [104, 40], foot: [30, 122], path: [84, 104] }, bits: (() => {
    const big = 'M34 124L74 66L82 70L108 22L130 58L138 54L176 124Z', left = 'M6 124L38 76L46 82L54 74L92 124Z', right = 'M128 124L152 86L160 92L166 86L190 124Z';
    return [
      tint({ e: [98, 126, 92, 6] }, 'mint', 0.1), line('M108 22V5', 'ink', W.mid, { part: 'flag' }), full('M108 5.500C113 3.500 117 8 124 5.500V14.500C117 17 113 12.500 108 14.500Z', 'gold', { part: 'flag' }),
      solid(big, 'ink'), tint(big, 'sky', 0.16), tint('M108 22L130 58L138 54L176 124H118L112 96L120 76L106 56Z', 'deep', 0.55), solid('M108 22L88.500 58L95 54L100 62L107 53L113 63L119 55L124 60L130 58Z', 'ink', { w: W.mid, part: 'snow' }), tint('M108 22L88.500 58L95 54L100 62L107 53L108 22Z', 'ink', 0.75), tint('M108 22L107 53L113 63L119 55L124 60L130 58Z', 'ink', 0.32), faint('M106 62L118 78L111 96L117 118M82 70L92 86L86 100M138 54L142 74L152 90', 'ink', 0.45),
      solid(right, 'dim', { w: W.mid }), tint(right, 'mint', 0.1), solid(left, 'mint', { w: W.mid }), tint(left, 'mint', 0.16), tint('M38 76L46 82L54 74L92 124H50L44 100Z', 'deep', 0.45),
      line('M62 123C74 116 98 118 96 109C94 102 80 104 82 96C84 90 98 90 100 82C101 76 96 72 98 66', 'gold', W.mid, { part: 'path', o: 0.9 }),
      full([[22, 124, 1], [30, 125, 0.800], [150, 125, 1], [160, 124, 1.200], [171, 125, 0.900]].map(([x, y, s]) => move('M0 0V-2.500H-6L-2.500-8H-5L-1.500-13H-3.500L0-19L3.500-13H1.500L5-8H2.500L6-2.500H0Z', x, y, s)).join(''), 'mint', { o: 0.75 }), line('M4 124.500H192', 'mint', W.mid),
    ];
  })() },
  star: { box: [130, 126], tags: ['goal', 'nature'], aka: ['favourite', 'favorite', 'rating', 'best', 'excellent', 'featured'], anchors: { top: [65, 10], middle: [65, 68] }, bits: (() => {
    const P = range(10, (i) => at(65, 69, i % 2 ? 25 : 57, -90 + i * 36)), S = curve(P.map((p) => p), true, 0.18);
    return [solid(S, 'gold'), tint(S, 'gold', 0.38), tint(range(5, (i) => `M65 69L${P[i * 2].join(' ')}L${P[(i * 2 + 9) % 10].join(' ')}Z`).join(''), 'gold', 0.5), faint(range(5, (i) => `M65 69L${at(65, 69, 48, -90 + i * 72).join(' ')}`).join(''), 'gold', 0.55), faint('M59 36L51 52L36 55', 'ink', 0.9, 2), full('M112 12Q113.200 20.800 122 22Q113.200 23.200 112 32Q110.800 23.200 102 22Q110.800 20.800 112 12Z', 'ink', { part: 'spark' })];
  })() },
  moon: { box: [130, 130], tags: ['nature', 'sleep'], aka: ['night', 'crescent', 'sleep time', 'bedtime', 'evening'], anchors: { middle: [44, 72], star: [98, 36] }, bits: (() => {
    const m = 'M72 14A52 52 0 1 0 116 86A44 44 0 0 1 72 14Z';
    return [solid(m, 'gold'), tint(m, 'gold', 0.46), tint('M72 14A52 52 0 0 0 23 91.800C24 58 42 32 72 14Z', 'gold', 0.45), ...[[38, 70, 7], [58, 96, 9], [46, 46, 4.500], [80, 101, 4], [36, 90, 3.500]].map(([x, y, r]) => faint({ c: [x, y, r] }, 'gold', 0.6, W.mid)), faint(arc(68, 66, 43, 178, 230), 'ink', 0.85, 2),
      full([[98, 38, 9], [116, 60, 5], [84, 62, 4.500]].map(([x, y, r]) => `M${x} ${y - r}Q${x + r * 0.15} ${y - r * 0.15} ${x + r} ${y}Q${x + r * 0.15} ${y + r * 0.15} ${x} ${y + r}Q${x - r * 0.15} ${y + r * 0.15} ${x - r} ${y}Q${x - r * 0.15} ${y - r * 0.15} ${x} ${y - r}Z`).join(''), 'ink', { part: 'star' })];
  })() },
  flame: { box: [116, 146], tags: ['nature', 'body'], aka: ['fire', 'calories', 'burn', 'streak', 'hot', 'energy', 'kcal', 'metabolism'], anchors: { top: [60, 10], heart: [58, 104] }, bits: (() => {
    const o = 'M62 8C66 28 88 40 98 64C110 94 96 136 58 138C20 137 6 104 16 76C20 65 28 58 31 46C38 50 42 56 43 64C54 50 60 30 62 8Z', i = 'M63 62C64 76 78 82 80 100C82 120 72 132 58 132C42 132 34 118 37 104C39 96 44 92 46 84C50 86 52 89 53 93C59 84 62 74 63 62Z';
    return [group([solid(o, 'rose'), tint(o, 'rose', 0.36), tint('M62 8C60 30 54 50 43 64C42 56 38 50 31 46C28 58 20 65 16 76C10 94 14 114 26 126C18 92 48 74 62 8Z', 'ink', 0.1)], { part: 'flame' }), group([solid(i, 'gold', { w: W.mid }), tint(i, 'gold', 0.78), full('M59 98C60 106 68 110 68 119C68 127 64 131 58 131C51 131 48 126 49 120C50 114 57 108 59 98Z', 'ink', { o: 0.85 })], { part: 'flame' }), faint('M20 92C20 82 25 76 29 70', 'ink', 0.8, 2)];
  })() },
  drop: { box: [104, 140], tags: ['nature'], aka: ['water', 'water drop', 'droplet', 'hydration', 'blood', 'liquid', 'oil'], anchors: { top: [52, 10], middle: [52, 90] }, bits: (() => {
    const d = 'M52 8C58 34 94 62 94 92A42 42 0 0 1 10 92C10 62 46 34 52 8Z';
    return [solid(d, 'sky'), tint(d, 'sky', 0.24), tint('M10.500 88C28 78 40 96 56 90C70 85 82 82 94 90V92A42 42 0 0 1 10 92Z', 'sky', 0.24), line('M10.500 88C28 78 40 96 56 90C70 85 82 82 94 90', 'sky', W.mid), tint('M52 8C46 34 10 62 10 92C10 104 15 115 23 123C22 80 46 60 52 8Z', 'ink', 0.1), faint(arc(52, 92, 33, 140, 205), 'ink', 0.9, 2.400), full(dotsPath([[64, 108, 3], [73, 100, 1.800], [58, 118, 1.600]]), 'ink', { o: 0.7 })];
  })() },
  globe: { box: [140, 140], tags: ['nature', 'place', 'technology'], aka: ['world', 'earth', 'internet', 'web', 'global', 'country', 'worldwide', 'website'], anchors: { top: [70, 12], india: [78, 54], middle: [70, 70] }, bits: (() => {
    const land = [[[24, 44], [32, 36], [44, 36], [52, 42], [58, 50], [64, 56], [58, 60], [56, 72], [50, 84], [44, 92], [40, 84], [38, 72], [30, 64], [20, 62], [16, 54]], [[34, 28], [46, 20], [64, 14], [84, 14], [104, 24], [118, 40], [122, 52], [114, 56], [108, 66], [102, 58], [94, 54], [88, 62], [82, 74], [77, 64], [72, 54], [64, 50], [58, 44], [50, 34], [40, 34]], [[102, 88], [110, 82], [118, 84], [122, 92], [114, 102], [104, 102], [98, 96]], [[60, 80], [63, 78], [63, 87], [59, 90]], [[98, 72], [106, 74], [112, 77], [104, 78]]];
    return [solid({ c: [70, 70, 58] }, 'ink'), tint({ c: [70, 70, 58] }, 'sky', 0.18), faint({ e: [70, 70, 22, 58] }, 'sky', 0.45), faint({ e: [70, 70, 44, 58] }, 'sky', 0.45), faint('M12 70H128M20 41C44 48 96 48 120 41M20 99C44 92 96 92 120 99M70 12V128', 'sky', 0.45), ...[solid(land.map((p) => curve(p, true)).join(''), 'mint', { w: W.mid, part: 'land' }), tint(land.map((p) => curve(p, true)).join(''), 'mint', 0.4, { part: 'land' })], tint('M70 12A58 58 0 0 1 90 124.500C112 100 112 48 84 13.700Z', 'deep', 0.35), faint(arc(70, 70, 51, 185, 250), 'ink', 0.8, 2)];
  })() },
  planet: { box: [170, 130], tags: ['nature', 'space'], aka: ['saturn', 'solar system', 'universe', 'galaxy space', 'jupiter', 'mars', 'astronomy', 'cosmos', 'black hole'], anchors: { middle: [82, 66], ring: [150, 42], moon: [142, 104] }, bits: [
    line('M39 82C12 96 2 106 8 112C18 122 78 104 118 80C152 60 170 38 162 28C156 22 142 24 124 32', 'gold', 2.200, { part: 'ring' }), solid({ c: [82, 66, 44] }, 'sky', { part: 'body' }), tint({ c: [82, 66, 44] }, 'sky', 0.34), tint('M41 52C60 60 100 44 116 38C122 46 126 56 126 64C104 78 62 90 40 80C37 70 37 60 41 52Z', 'ink', 0.13), tint('M53 99C76 100 108 88 124 74C120 96 102 110 82 110C70 110 60 106 53 99Z', 'deep', 0.4), faint('M41 52C60 60 100 44 116 38M40 80C62 90 104 78 126 64M53 99C76 100 108 88 124 74', 'sky', 0.7, W.mid), faint(arc(82, 66, 36, 190, 250), 'ink', 0.95, 2.400),
    line('M26 101C50 104 86 92 116 74C146 56 160 42 156 34', 'deep', 8), line('M8 112C18 122 78 104 118 80C152 60 170 38 162 28', 'gold', 2.200, { part: 'ring' }), line('M20 106C40 108 80 94 112 75C140 58 154 44 152 36', 'gold', W.mid, { o: 0.7, part: 'ring' }), solid({ c: [142, 104, 8] }, 'ink', { w: W.mid, part: 'moon' }), tint({ c: [142, 104, 8] }, 'ink', 0.4), full(dotsPath([[22, 22, 1.500], [40, 12, 1.100], [118, 10, 1.500], [10, 58, 1.200], [160, 84, 1.200], [112, 120, 1.500], [30, 122, 0.1]]), 'ink', { o: 0.8, part: 'star' }),
  ] },
  atom: { box: [140, 140], tags: ['nature', 'technology'], aka: ['physics', 'electron', 'nucleus', 'science', 'chemistry', 'molecule', 'quantum', 'nuclear', 'proton'], anchors: { nucleus: [70, 70], electron: [70, 10] }, bits: [
    ...[0, 60, 120].map((t) => group([line({ e: [70, 70, 24, 61] }, 'sky', W.out, { part: 'orbit' }), full({ c: [70 + (t === 60 ? 0 : 0), t === 120 ? 131 : 9, 5] }, 'mint', { part: 'electron' })], { turn: t, about: [70, 70], part: 'orbit' })), tint({ c: [70, 70, 22] }, 'gold', 0.12), ...[[62, 63, 'gold'], [78, 64, 'rose'], [64, 78, 'rose'], [78, 78, 'gold'], [70, 70, 'gold']].flatMap(([x, y, c]) => [solid({ c: [x, y, 8.500] }, c, { w: W.mid, part: 'nucleus' }), tint({ c: [x, y, 8.500] }, c, 0.6, { part: 'nucleus' })]), faint(arc(70, 70, 5, 190, 260), 'ink', 0.95, W.mid),
  ] },
  dna: { box: [100, 164], tags: ['nature', 'body'], aka: ['genes', 'genetics', 'gene', 'helix', 'biology', 'chromosome', 'evolution'], anchors: { strand: [82, 26], pair: [50, 62] }, bits: (() => {
    const X = (y, k) => 50 + k * 32 * Math.cos(((y - 8) / 148) * Math.PI * 3), run = (k, a, b) => range(Math.round((b - a) / 9) + 1, (i) => { const y = a + ((b - a) * i) / Math.round((b - a) / 9); return [X(y, k), y]; }), one = (k) => curve(run(k, 8, 156)), rungs = range(16, (i) => 12 + i * 9.350).filter((y) => Math.abs(X(y, 1) - X(y, -1)) > 14);
    return [line(dashes(rungs.map((y) => [X(y, 1), y, 50, y])), 'gold', 2.200, { part: 'pair' }), line(dashes(rungs.map((y) => [X(y, -1), y, 50, y])), 'rose', 2.200, { part: 'pair' }), full(dotsPath(rungs.map((y) => [50, y, 1.600])), 'ink'), line(one(-1), 'deep', 8), line(one(-1), 'sky', 4, { part: 'strand' }), line(one(1), 'deep', 8), line(one(1), 'mint', 4, { part: 'strand' })];
  })() },
  virus: { box: [140, 140], tags: ['body', 'nature'], aka: ['germ', 'bacteria', 'infection', 'disease', 'flu', 'cold', 'covid', 'illness', 'sick', 'fever', 'microbe', 'malware'], anchors: { spike: [70, 10], middle: [70, 70] }, bits: [
    line(dashes(range(12, (i) => [...at(70, 70, 40, i * 30), ...at(70, 70, 55, i * 30)])), 'rose', 3, { part: 'spike' }), solid(dotsPath(range(12, (i) => [...at(70, 70, 58, i * 30), i % 2 ? 4 : 6])), 'rose', { w: W.mid, part: 'spike' }), tint(dotsPath(range(12, (i) => [...at(70, 70, 58, i * 30), i % 2 ? 4 : 6])), 'rose', 0.6), solid({ c: [70, 70, 42] }, 'rose', { part: 'body' }), tint({ c: [70, 70, 42] }, 'rose', 0.36), tint('M70 28A42 42 0 0 0 28 70C28 82 33 92 41 100C44 70 62 46 100 41C92 33 82 28 70 28Z', 'ink', 0.12), ...[[58, 58, 9], [84, 66, 6], [66, 84, 7], [88, 88, 5], [80, 46, 4], [46, 78, 4]].map(([x, y, r]) => line({ c: [x, y, r] }, 'rose', W.mid)), line('M52 58C56 54 60 62 64 58M62 85C65 81 68 88 71 84', 'gold', W.mid, { part: 'core' }), faint(arc(70, 70, 35, 190, 245), 'ink', 0.95, 2.400),
  ] },
};
