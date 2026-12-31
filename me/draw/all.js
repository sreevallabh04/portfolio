// Every illustration by its name: those in props/, and a few more that the ready drawings need, in the same words.
import { ALIASES as OTHER, MOVES, PROPS as DRAWN } from './props/index.js';

/** A line of waves from a to b at height y. */
const wave = (a, b, y, n, h) => { const w = (b - a) / n; return `M${a} ${y}${Array.from({ length: n }, (_, k) => `C${a + w * (k + 0.28)} ${y - h} ${a + w * (k + 0.52)} ${y - h} ${a + w * (k + 0.74)} ${y}C${a + w * (k + 0.85)} ${y + h * 0.5} ${a + w * (k + 0.94)} ${y + h * 0.5} ${a + w * (k + 1)} ${y}`).join('')}`; };
const MORE = {
  sea: { box: [320, 104], tags: ['nature', 'water'], anchors: { top: [160, 12], middle: [160, 55] }, bits: [
    { d: `${wave(4, 316, 14, 4, 8)}C292 66 236 100 160 100C84 100 28 66 4 14Z`, fill: 'sky', o: 0.2 }, { d: `${wave(24, 296, 40, 4, 6)}C272 80 226 100 160 100C94 100 48 80 24 40Z`, fill: 'sky', o: 0.14 }, { d: `${wave(62, 258, 66, 3, 5)}C236 90 204 100 160 100C116 100 84 90 62 66Z`, fill: 'mint', o: 0.12 },
    { d: wave(4, 316, 14, 4, 8), line: 'sky', w: 2.4, part: 'top' }, { d: 'M4 14C28 66 84 100 160 100C236 100 292 66 316 14', line: 'sky', w: 1.3, o: 0.45 }, { d: wave(24, 296, 40, 4, 6), line: 'sky', w: 1.6, o: 0.65 }, { d: wave(62, 258, 66, 3, 5), line: 'mint', w: 1.4, o: 0.55 }, { d: 'M126 84L152 84M172 88L200 88', line: 'ink', w: 1.2, o: 0.35 }] },
  question: { box: [150, 138], tags: ['people', 'technology'], anchors: { top: [75, 8], mark: [75, 56], tail: [48, 130] }, bits: [
    { d: 'M30 8L120 8Q142 8 142 30L142 82Q142 104 120 104L70 104L42 130L46 104L30 104Q8 104 8 82L8 30Q8 8 30 8Z', fill: 'deep', line: 'ink', w: 2, part: 'bubble' }, { d: 'M30 8L96 8L44 104L30 104Q8 104 8 82L8 30Q8 8 30 8Z', fill: 'sky', o: 0.14 }, { d: 'M18 40L18 32Q18 18 32 18L52 18', line: 'ink', w: 1.8, o: 0.6 },
    { d: 'M58 42Q58 26 75 26Q93 26 93 42Q93 52 83 57Q75 61 75 71', line: 'mint', w: 5, part: 'mark' }, { c: [75, 85, 4], fill: 'mint', part: 'mark' }] },
  cat: { box: [132, 128], tags: ['animal', 'nature'], anchors: { ear: [30, 20], eye: [48, 66], nose: [66, 82] }, bits: [
    { d: 'M18 62L20 14Q21 6 28 11L50 28Q66 23 82 28L104 11Q111 6 112 14L114 62Q120 118 66 118Q12 118 18 62Z', fill: 'deep', line: 'ink', w: 2, part: 'face' }, { d: 'M18 62L20 14Q21 6 28 11L50 28L40 114Q12 104 18 62Z', fill: 'sky', o: 0.14 }, { d: 'M27 22L29 40L42 32ZM105 22L103 40L90 32Z', fill: 'rose', o: 0.55, part: 'ear' }, { d: 'M58 26L58 38M66 25L66 42M74 26L74 38', line: 'gold', w: 2.4 },
    { e: [46, 66, 8, 10], fill: 'mint', part: 'eye' }, { e: [86, 66, 8, 10], fill: 'mint', part: 'eye' }, { e: [46, 66, 2.6, 8], fill: 'deep' }, { e: [86, 66, 2.6, 8], fill: 'deep' }, { d: 'M60 80L72 80L66 87Z', fill: 'rose', part: 'nose' }, { d: 'M66 87L66 92Q60 100 52 96M66 92Q72 100 80 96', line: 'ink', w: 1.7 }, { d: 'M36 84L6 78M36 90L8 94M96 84L126 78M96 90L124 94', line: 'ink', w: 1.2, o: 0.6 }] },
};
export const PROPS = { ...MORE, ...DRAWN }, ALIASES = { ocean: 'sea', waves: 'sea', water: 'drop', ask: 'question', 'question mark': 'question', kitten: 'cat', ...OTHER };
export { MOVES };
