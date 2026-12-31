import { arc, at, boxesPath, cover, curve, dashes, dotsPath, faint, full, group, grow, line, mirror, move, norm, part, range, shift, solid, tint, W } from './kit.mjs';

/** The rupee sign in a 0..36 by 0..50 field. */
const RUPEE = 'M1 1H35M1 14H35M1 1H11C22 1 29 6 29 14S22 27 11 27H3L25 49';
export const rupee = (x, y, s, c = 'gold', w = 3) => line(move(RUPEE, x - 18 * s, y - 25 * s, s), c, w);

/** One coin seen flat, for use in others: 4 bits. */
export const disc = (x, y, r, w = W.mid) => [solid({ c: [x, y, r] }, 'gold', { w }), tint({ c: [x, y, r] }, 'gold', 0.24), faint({ c: [x, y, r * 0.78] }, 'gold', 0.55), rupee(x, y, r / 52, 'gold', Math.max(1, r / 11))];

/** A coin lying down: its edge and its face as one path. */
const flat = (x, y, rx, ry, h) => `M${x - rx} ${y}v${h}a${rx} ${ry} 0 0 0 ${2 * rx} 0v${-h}a${rx} ${ry} 0 0 0 ${-2 * rx} 0a${rx} ${ry} 0 0 0 ${2 * rx} 0`;
const reeds = (x, y, rx, ry, h) => range(9, (i) => { const a = 20 + i * 17.5, p = at(0, 0, 1, a); return [x + p[0] * rx, y + p[1] * ry + h * 0.24, x + p[0] * rx, y + p[1] * ry + h * 0.8]; });
const pile = (x, foot, n, rx, ry, h, from = 0, to = 1) => {
  const off = [0, 1.6, -1.2, 0.8, -1.8, 1.4, -0.6, 1.8, -1, 0.4];
  return range(n, (i) => { const X = x + off[i % 10], Y = foot - h * (i + 1), a = from + ((to - from) * i) / n, b = from + ((to - from) * (i + 1)) / n; const bits = [solid(flat(X, Y, rx, ry, h), 'gold', { w: W.mid }), tint(flat(X, Y, rx, ry, h), 'gold', i % 2 ? 0.42 : 0.3), faint(dashes(reeds(X, Y, rx, ry, h)), 'gold', 0.5)];
    return group(i === n - 1 ? [...bits, faint({ e: [X, Y, rx * 0.74, ry * 0.7] }, 'gold', 0.7), faint(arc(X, Y, rx * 0.88, 175, 265, ry * 0.86), 'ink', 0.8, W.mid)] : bits, { part: 'coin', from: Math.round(a * 100) / 100, to: Math.round(b * 100) / 100, about: [X, Y + h] }); });
};

export default {
  coin: { box: [128, 128], tags: ['money'], aka: ['rupee', 'token', 'cash', 'gold coin'], anchors: { top: [62, 8], face: [62, 62], edge: [116, 78] }, bits: [
    solid({ c: [69, 67, 53] }, 'gold', { part: 'edge' }), tint({ c: [69, 67, 53] }, 'gold', 0.2),
    faint(dashes(range(13, (i) => { const a = -20 + i * 10.5, p = at(62, 62, 54, a), q = at(68.6, 66.6, 52.6, a); return [...p, ...q]; })), 'gold', 0.6),
    solid({ c: [62, 62, 53] }, 'gold', { part: 'face' }), tint({ c: [62, 62, 53] }, 'gold', 0.36),
    tint('M62 9A53 53 0 0 0 9 62A53 53 0 0 0 24.5 99.500L99.500 24.500A53 53 0 0 0 62 9Z', 'gold', 0.2),
    line({ c: [62, 62, 43.5] }, 'gold', W.mid), full(dotsPath(range(36, (i) => [...at(62, 62, 48.2, i * 10), 0.9])), 'gold', { o: 0.75 }),
    rupee(62, 63, 1.02, 'gold', 4.4), faint(arc(62, 62, 48.2, 188, 252), 'ink', 0.9, 2),
    full('M103 14c.8 5 2.200 6.400 7 7.200c-4.800.8-6.200 2.200-7 7.200c-.8-5-2.200-6.400-7-7.200c4.800-.8 6.200-2.200 7-7.200Z', 'ink', { part: 'spark' }),
  ] },
  coins: { box: [170, 150], stages: 16, tags: ['money'], aka: ['stack of coins', 'coin stack', 'savings', 'money', 'pile of coins', 'cash stack'], anchors: { top: [66, 22], middle: [98, 82], small: [134, 104] }, bits: [
    tint({ e: [85, 137, 78, 10] }, 'gold', 0.08),
    ...pile(66, 134, 9, 34, 9.500, 11.500, 0, 0.75), ...pile(130, 141, 4, 30, 8.500, 10.500, 0.3, 0.9),
    group([solid({ e: [28, 128, 6.500, 14] }, 'gold', { w: W.mid }), solid({ e: [24, 128, 6.500, 14] }, 'gold', { w: W.mid }), tint({ e: [24, 128, 6.500, 14] }, 'gold', 0.25), faint({ e: [24, 128, 4, 10] }, 'gold', 0.7)], { part: 'coin', turn: -8, about: [26, 141], from: 0.9, to: 1 }),
  ] },
  note: { box: [166, 112], tags: ['money'], aka: ['banknote', 'bill', 'rupee note', 'notes', 'paper money', 'salary', 'pay'], anchors: { portrait: [86, 60], corner: [140, 34], back: [30, 26] }, bits: [
    group([solid({ r: [10, 18, 140, 72, 6] }, 'gold', { w: W.mid }), tint({ r: [10, 18, 140, 72, 6] }, 'gold', 0.09), faint({ r: [16, 24, 128, 60, 3] }, 'gold', 0.4)], { turn: -9, about: [80, 54], part: 'back' }),
    group([
      solid({ r: [16, 26, 140, 72, 6] }, 'gold'), tint({ r: [16, 26, 140, 72, 6] }, 'gold', 0.3), tint('M22 26H104L60 98H22A6 6 0 0 1 16 92V32A6 6 0 0 1 22 26Z', 'gold', 0.08), line({ r: [22.500, 32.500, 127, 59, 3] }, 'gold', W.fine),
      faint('M24 74C40 58 48 92 64 76M24 66C40 50 48 84 62 68M24 82C38 68 48 98 62 86M110 48C124 32 132 64 148 48M110 56C124 40 132 72 148 56M110 40C122 28 132 54 148 40', 'gold', 0.55),
      solid({ e: [86, 62, 23, 25] }, 'gold', { w: W.mid, part: 'portrait' }), tint({ e: [86, 62, 23, 25] }, 'gold', 0.2, { part: 'portrait' }), rupee(86, 62.500, 0.56, 'gold', 2.800),
      line(boxesPath([[27, 37, 20, 12, 3], [125, 76, 20, 12, 3]]), 'gold', W.fine), line('M31 43H43M129 82H141', 'gold', 2), faint(dotsPath([[134, 43, 2.200], [141, 43, 2.200], [31, 82, 2.200], [38, 82, 2.200]]), 'ink', 0.8),
    ], { turn: 3, about: [86, 62], part: 'front' }),
  ] },
  jar: { box: [132, 168], stages: 6, tags: ['money'], aka: ['savings jar', 'jar of coins', 'money jar', 'emergency fund', 'pot', 'piggy jar'], anchors: { top: [66, 30], coins: [66, 122], glass: [116, 92], coin: [66, 12] }, bits: [
    tint({ e: [66, 160, 52, 6] }, 'gold', 0.1),
    cover('M36 44C36 54 14 56 14 78V144C14 153 20 159 29 159H103C112 159 118 153 118 144V78C118 56 96 54 96 44Z'), tint('M36 44C36 54 14 56 14 78V144C14 153 20 159 29 159H103C112 159 118 153 118 144V78C118 56 96 54 96 44Z', 'sky', 0.1),
    ...[[[28, 146, -8], [48, 147, 5], [68, 146, -4], [88, 147, 7], [105, 145, -6]], [[36, 133, 10], [57, 134, -7], [78, 133, 4], [98, 132, -9]], [[27, 121, -5], [47, 120, 8], [67, 121, -6], [87, 120, 5], [105, 119, 9]], [[37, 108, 6], [57, 107, -9], [77, 108, 7], [96, 106, -4]], [[29, 96, 8], [48, 95, -5], [68, 95, 6], [88, 94, -8], [104, 95, 4]], [[40, 83, -6], [60, 82, 7], [80, 81, -4], [96, 83, 8]]].map((row, k) => group([
      ...row.map(([x, y, t]) => solid({ d: move(flat(0, 0, 12.500, 5.200, 5), x, y - 2, 1, t) }, 'gold', { w: W.fine + 0.2 })), tint(row.map(([x, y, t]) => move(flat(0, 0, 12.500, 5.200, 5), x, y - 2, 1, t)).join(''), 'gold', 0.52 - k * 0.03),
    ], { part: 'coins', from: Math.round((k / 6) * 100) / 100, to: Math.round(((k + 1) / 6) * 100) / 100, about: [66, 152 - k * 13] })),
    line('M36 44C36 54 14 56 14 78V144C14 153 20 159 29 159H103C112 159 118 153 118 144V78C118 56 96 54 96 44', 'ink', W.out, { part: 'glass' }), solid({ r: [31, 32, 70, 12, 5] }, 'ink', { part: 'glass' }), tint({ r: [31, 32, 70, 12, 5] }, 'sky', 0.2),
    faint('M22 82V128M22 136V143', 'ink', 0.75, 2.600), faint('M110 80V104', 'ink', 0.3, 2),
    group([solid({ c: [66, 13, 10.500] }, 'gold', { w: W.mid }), tint({ c: [66, 13, 10.500] }, 'gold', 0.3), rupee(66, 13.500, 0.24, 'gold', 1.500)], { part: 'coin' }),
  ] },
  piggy: { box: [172, 146], tags: ['money'], aka: ['piggy bank', 'piggybank', 'pig', 'saving', 'save money'], anchors: { slot: [84, 42], coin: [84, 16], snout: [156, 80], tail: [12, 68], belly: [78, 102] }, bits: (() => {
    const body = curve([[24, 76], [32, 55], [54, 43], [82, 39], [106, 42], [122, 47], [138, 58], [148, 69], [159, 71], [161, 80], [159, 90], [149, 92], [138, 103], [122, 113], [94, 120], [64, 119], [38, 108], [26, 93]], true);
    const leg = (x) => `M${x} 104L${x + 2} 134C${x + 2} 137 ${x + 4} 138 ${x + 6} 138H${x + 17}C${x + 19} 138 ${x + 21} 137 ${x + 21} 134L${x + 24} 104Z`;
    return [
      tint({ e: [86, 139, 64, 6] }, 'rose', 0.1), group([solid({ c: [84, 17, 14] }, 'gold', { w: W.mid }), tint({ c: [84, 17, 14] }, 'gold', 0.28), faint({ c: [84, 17, 10.500] }, 'gold', 0.6), rupee(84, 17.500, 0.3, 'gold', 1.800)], { part: 'coin' }),
      line('M25 74C16 76 9 70 12 63C15 57 22 61 19 66C17 70 10 69 7 65', 'rose', W.out, { part: 'tail' }),
      solid(leg(58), 'dim', { w: W.mid }), solid(leg(106), 'dim', { w: W.mid }), solid('M116 47C114 36 119 28 128 25C131 32 131 42 127 50Z', 'rose', { w: W.mid, part: 'ear' }),
      solid(leg(38), 'rose'), tint(leg(38), 'rose', 0.24), solid(leg(96), 'rose'), tint(leg(96), 'rose', 0.24), cover(body), line(body, 'rose'), tint(body, 'rose', 0.3), cover('M42 100H60V112H42ZM100 100H116V113H100Z'), tint('M42 100H60V112H42ZM100 100H116V113H100Z', 'rose', 0.3),
      tint('M24 76C28 52 54 42 84 39C64 50 48 64 44 84C42 94 36 98 30 98C26 92 24 84 24 76Z', 'ink', 0.09), solid('M104 45C100 34 105 26 116 22C121 30 122 42 116 52C112 51 107 49 104 45Z', 'rose', { part: 'ear' }), tint('M109 45C107 38 109 32 115 28C118 35 117 42 114 48Z', 'rose', 0.4),
      line('M70 44.500C78 42.500 90 42.300 98 43.800', 'deep', 4.600, { part: 'slot' }), line('M70 44.500C78 42.500 90 42.300 98 43.800', 'gold', 1.600, { part: 'slot' }),
      full({ c: [131, 66, 2.800] }, 'ink'), line('M150 71C147 77 147 86 150 91', 'rose', W.mid), full(dotsPath([[156, 78, 1.500], [156, 85, 1.500]]), 'rose'), line('M136 92C140 95 144 94 146 92', 'rose', W.mid),
      faint('M34 72C38 60 50 52 64 48', 'ink', 0.8, 2),
    ];
  })() },
  bank: { box: [172, 146], tags: ['money', 'place'], aka: ['bank building', 'institution', 'government', 'court', 'parliament', 'museum'], anchors: { roof: [86, 12], door: [86, 110], pillar: [36, 88], steps: [86, 138] }, bits: [
    tint({ e: [86, 139, 80, 5] }, 'gold', 0.1), solid({ r: [22, 58, 128, 62, 0] }, 'dim', { w: W.fine }), tint({ r: [22, 58, 128, 62, 0] }, 'sky', 0.1),
    full('M74 120V88A12 12 0 0 1 98 88V120Z', 'gold', { o: 0.75, part: 'door' }), line('M74 120V88A12 12 0 0 1 98 88V120M86 77V120', 'gold', W.fine, { part: 'door' }), tint('M74 120L62 136H110L98 120Z', 'gold', 0.12),
    ...[27, 51, 107, 131].map((x) => solid(`M${x - 1.500} 58H${x + 15.500}V62.500L${x + 13} 65V111L${x + 15.500} 114V120H${x - 1.500}V114L${x + 1} 111V65L${x - 1.500} 62.500Z`, 'ink', { w: W.mid, part: 'pillar' })),
    tint([27, 51, 107, 131].map((x) => `M${x + 1} 65H${x + 6}V111H${x + 1}Z`).join(''), 'ink', 0.16), faint([27, 51, 107, 131].map((x) => `M${x + 7} 68V108M${x + 10} 68V108M${x + 1} 65H${x + 13}M${x + 1} 111H${x + 13}`).join(''), 'ink', 0.4),
    solid('M14 48L86 10L158 48V58H14Z', 'ink', { part: 'roof' }), tint('M14 48L86 10L158 48V58H14Z', 'sky', 0.2), tint('M14 48L86 10V58H14Z', 'ink', 0.07), line('M32 46L86 18L140 46Z', 'ink', W.fine), faint('M14 51.500H158', 'ink', 0.6), rupee(86, 35, 0.32, 'gold', 2),
    solid({ r: [16, 120, 140, 8, 1] }, 'ink', { w: W.mid, part: 'steps' }), solid({ r: [9, 128, 154, 9, 1] }, 'ink', { part: 'steps' }), tint({ r: [9, 120, 154, 17, 1] }, 'sky', 0.16),
  ] },
  wallet: { box: [160, 132], tags: ['money'], aka: ['purse', 'pocket money', 'spending', 'budget', 'upi'], anchors: { notes: [62, 18], card: [112, 28], clasp: [132, 80], pocket: [60, 92] }, bits: [
    tint({ e: [80, 124, 66, 5] }, 'mint', 0.1),
    group([solid({ r: [26, 14, 92, 60, 4] }, 'gold', { w: W.mid }), tint({ r: [26, 14, 92, 60, 4] }, 'gold', 0.22), faint({ r: [31, 19, 82, 50, 2] }, 'gold', 0.5), line('M38 27H52M96 27H106', 'gold', 1.800)], { turn: -6, about: [70, 50], part: 'notes' }),
    group([solid({ r: [66, 22, 72, 50, 5] }, 'ink', { w: W.mid }), tint({ r: [66, 22, 72, 50, 5] }, 'sky', 0.3), full({ r: [74, 31, 12, 9, 2] }, 'gold', { o: 0.9 }), faint('M66 45H138', 'ink', 0.4, 3)], { turn: 5, about: [100, 60], part: 'card' }),
    solid('M14 50C14 44 18 41 24 41H134C142 41 146 45 146 52V108C146 115 142 119 135 119H25C18 119 14 115 14 108Z', 'mint', { part: 'pocket' }), tint('M14 50C14 44 18 41 24 41H134C142 41 146 45 146 52V108C146 115 142 119 135 119H25C18 119 14 115 14 108Z', 'mint', 0.17), tint('M14 50C14 44 18 41 24 41H112L52 119H25C18 119 14 115 14 108Z', 'mint', 0.08),
    line('M14 51H146', 'mint', W.mid), line('M20 58H140M20 112H140', 'mint', W.fine, { o: 0.55 }),
    solid('M150 66H122C113 66 108 72 108 80S113 94 122 94H150C152 94 153 93 153 91V69C153 67 152 66 150 66Z', 'mint', { part: 'clasp' }), tint('M150 66H122C113 66 108 72 108 80S113 94 122 94H150C152 94 153 93 153 91V69C153 67 152 66 150 66Z', 'mint', 0.26), solid({ c: [123, 80, 5.500] }, 'gold', { w: W.mid }), tint({ c: [123, 80, 5.500] }, 'gold', 0.5),
    faint('M21 66V54C21 50 23 48 27 48H60', 'ink', 0.6, 1.800),
  ] },
  growth: { box: [168, 140], stages: 6, tags: ['money', 'chart'], aka: ['chart going up', 'chart', 'graph', 'stock', 'stocks', 'returns', 'profit', 'increase', 'bar chart', 'progress', 'market', 'mutual fund', 'sip', 'interest', 'economy', 'sales', 'analytics', 'statistics'], anchors: { arrow: [148, 22], last: [140, 70], first: [32, 108], axis: [18, 60] }, bits: [
    faint('M20 34H154M20 58H154M20 82H154M20 106H154', 'ink', 0.13), line('M18 14V126H158', 'ink', W.out),
    ...[[28, 26], [50, 36], [72, 32], [94, 50], [116, 64], [138, 84]].flatMap(([x, h], i) => { const g = { part: 'bar', from: Math.round((i / 6) * 0.8 * 100) / 100, to: Math.round(((i + 1) / 6) * 0.9 * 100) / 100, about: [x + 7, 126] }; return [group([solid(`M${x} 126V${129 - h}A3 3 0 0 1 ${x + 3} ${126 - h}H${x + 11}A3 3 0 0 1 ${x + 14} ${129 - h}V126Z`, 'mint', { w: W.mid }), tint(`M${x} 126V${129 - h}A3 3 0 0 1 ${x + 3} ${126 - h}H${x + 11}A3 3 0 0 1 ${x + 14} ${129 - h}V126Z`, 'mint', 0.12 + i * 0.06), faint(`M${x + 3.500} ${133 - h}V120`, 'ink', 0.45, 1.200)], g)]; }),
    line('M28 88C44 74 54 78 66 80C84 82 96 56 110 48C124 40 134 36 146 24', 'gold', 2.400, { part: 'line', from: 0.1, to: 1 }), line('M133 20L149 20.500L148 36.500', 'gold', 2.400, { part: 'arrow', from: 0.9, to: 1 }),
    full(dotsPath([[28, 88, 3], [66, 80, 3], [110, 48, 3]]), 'gold', { part: 'line' }),
  ] },
  safe: { box: [146, 150], tags: ['money', 'security'], aka: ['vault', 'locker', 'fixed deposit', 'fd', 'deposit', 'strongbox'], anchors: { wheel: [68, 72], keypad: [112, 40], door: [30, 110], hinge: [122, 100] }, bits: [
    tint({ e: [72, 143, 60, 5] }, 'gold', 0.12), solid('M22 130H42L40 142H26ZM102 130H122L118 142H104Z', 'ink', { w: W.mid }),
    solid({ r: [10, 12, 124, 122, 11] }, 'ink', { part: 'body' }), tint({ r: [10, 12, 124, 122, 11] }, 'sky', 0.17), tint('M21 12H98L10 116V23A11 11 0 0 1 21 12Z', 'ink', 0.06), line({ r: [20, 22, 104, 102, 6] }, 'ink', W.mid, { part: 'door' }), tint({ r: [20, 22, 104, 102, 6] }, 'sky', 0.1),
    full(boxesPath([[121, 40, 8, 16, 2.500], [121, 92, 8, 16, 2.500]]), 'ink', { o: 0.75, part: 'hinge' }),
    group([solid({ c: [66, 74, 30] }, 'gold'), tint({ c: [66, 74, 30] }, 'gold', 0.14), faint(dashes(range(24, (i) => [...at(66, 74, 26.500, i * 15), ...at(66, 74, i % 6 ? 24 : 22, i * 15)])), 'gold', 0.8), ...[0, 60, 120].map((a) => line(dashes([[...at(66, 74, 17, a), ...at(66, 74, 17, a + 180)]]), 'gold', 3)), solid({ c: [66, 74, 7.500] }, 'gold'), tint({ c: [66, 74, 7.500] }, 'gold', 0.4), full(dotsPath(range(6, (i) => [...at(66, 74, 18, i * 60), 2.800])), 'gold')], { part: 'wheel', turn: 12, about: [66, 74] }),
    line({ r: [100, 30, 16, 22, 3] }, 'mint', W.fine, { part: 'keypad' }), full(dotsPath([[105, 36, 1.300], [111, 36, 1.300], [105, 41, 1.300], [111, 41, 1.300], [105, 46, 1.300], [111, 46, 1.300]]), 'mint', { part: 'keypad' }), faint(arc(66, 74, 30, 190, 255), 'ink', 0.9, 1.800), faint('M17 40V24C17 21 19 19 22 19H50', 'ink', 0.6, 1.800),
  ] },
  receipt: { box: [112, 154], tags: ['money'], aka: ['invoice', 'tax', 'expense', 'expenses', 'bills', 'purchase', 'price', 'cost'], anchors: { total: [80, 112], top: [56, 14], lines: [40, 60] }, bits: (() => {
    const paper = `M14 12L20 8L26 12L32 8L38 12L44 8L50 12L56 8L62 12L68 8L74 12L80 8L86 12L92 8L98 12V142L92 146L86 142L80 146L74 142L68 146L62 142L56 146L50 142L44 146L38 142L32 146L26 142L20 146L14 142Z`;
    return [
      group([solid(paper, 'ink'), tint(paper, 'sky', 0.14), tint('M14 12L20 8L26 12L32 8L38 12L44 8L50 12L56 8L62 12L68 8L74 12L14 104Z', 'ink', 0.08), solid({ c: [56, 30, 9.500] }, 'gold', { w: W.mid }), tint({ c: [56, 30, 9.500] }, 'gold', 0.25), rupee(56, 30.500, 0.22, 'gold', 1.500),
        faint('M36 46H76', 'ink', 0.7, 1.800), faint('M24 60H56M24 70H48M24 80H60M24 90H44', 'ink', 0.55, 1.800), faint('M76 60H88M80 70H88M74 80H88M79 90H88', 'mint', 0.9, 1.800), faint(dashes(range(13, (i) => [24 + i * 5.300, 99, 26.500 + i * 5.300, 99])), 'ink', 0.5, 1.200),
        line('M24 111H42', 'ink', 2.600, { part: 'total' }), line('M66 111H88', 'gold', 3, { part: 'total' }), faint(dashes([0, 3, 5, 9, 11, 14, 18, 20, 24, 27, 29, 33, 36, 40, 42, 46, 49, 51, 55].map((x) => [28 + x, 123, 28 + x, 134])), 'ink', 0.65, 1.200)], { turn: 3, about: [56, 77] }),
    ];
  })() },
};
