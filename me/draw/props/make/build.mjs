// node me/draw/props/make/build.mjs : writes the drawings as plain data into me/draw/props/. Change a drawing here, not there.
import fs from 'node:fs';
import { pipes } from './kit.mjs';
const HERE = new URL('./', import.meta.url), OUT = new URL('../', import.meta.url);
const KEY = /^[a-z_$][\w$]*$/i, key = (k) => (KEY.test(k) ? k : `'${k}'`);
const js = (v) => (Array.isArray(v) ? `[${v.map(js).join(',')}]` : v && typeof v === 'object' ? `{${Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => `${key(k)}:${js(x)}`).join(',')}}` : typeof v === 'string' ? `'${v.replace(/[\\']/g, '\\$&')}'` : String(v));
const order = ({ g, ...b }) => (g ? { ...b, g: g.map(order) } : b);
const lines = (bits) => `[\n${bits.map((b) => `    ${js(order(b))},`).join('\n')}\n  ]`;
const themes = ['money', 'growth', 'tech', 'sport', 'food', 'daily', 'people'].filter((t) => fs.existsSync(new URL(`${t}.mjs`, HERE)));
const aliases = {}, names = new Set(); let count = 0;
for (const t of themes) {
  const props = Object.fromEntries(Object.entries((await import(new URL(`${t}.mjs`, HERE))).default).map(([n, p]) => [n, { ...p, bits: pipes([p.bits].flat(9)) }])); const shared = Object.values(props).map((p) => p.base).filter(Boolean); let out = `// Drawings: ${t}. Made by make/build.mjs from make/${t}.mjs.\n${shared.map((n) => `const ${n} = ${lines(props[n].bits.flat())};\n`).join('')}export default {\n`;
  for (const [name, { box, bits, anchors, stages, tags, base, aka = [] }] of Object.entries(props)) {
    if (names.has(name)) throw Error(`${name} twice`); names.add(name); count++;
    out += `  ${key(name)}: { box: ${js(box)}, ${stages ? `stages: ${stages}, ` : ''}tags: ${js(tags)}, anchors: ${js(anchors)}, bits: ${base ? lines(bits.flat()).replace('[', `[...${base},`) : shared.includes(name) ? name : lines(bits.flat())} },\n`;
    for (const a of aka) { if (aliases[a]) { console.error(`"${a}" is both ${aliases[a]} and ${name}`); process.exitCode = 1; } else aliases[a] = name; }
  }
  fs.writeFileSync(new URL(`${t}.js`, OUT), `${out}};\n`);
}
const { default: moves, AKA } = await import(new URL('moves.mjs', HERE)); Object.assign(aliases, AKA);
{
  // Every movement has the same body, so each bit is written once and named by its number. A group takes the next turn.
  const all = [], known = new Map(), seen = (b) => { const k = js(b); if (!known.has(k)) known.set(k, all.push(k) - 1); return known.get(k); };
  const tree = (bits) => bits.map((b) => (b.g ? { ...(b.part && { part: b.part }), ...(b.about && { about: b.about }), g: tree(b.g) } : seen(b)));
  const rows = Object.entries(moves).map(([name, { box, works, anchors, bits, frames, loop, shift }]) => `  ${key(name)}: { box: ${js(box)}, works: ${js(works)}, ${loop ? 'loop: true, ' : ''}anchors: ${js(anchors)},\n    frames: ${js(frames)},\n    shift: ${js(shift)}, bits: ${js(tree(bits))} },`);
  fs.writeFileSync(new URL('moves.js', OUT), `// The exercises. Made by make/build.mjs from make/moves.mjs. The body is the same in all of them: BITS has every piece once, and a movement names them by number.\n// What comes out is plain data again, as index.js describes it.\nconst BITS = [\n${all.map((b) => `  ${b},`).join('\n')}\n];\nconst MOVES = {\n${rows.join('\n')}\n};\n${fs.readFileSync(new URL('moves-end.txt', HERE), 'utf8')}`);
}
for (const a of Object.keys(aliases)) if (names.has(a) || moves[a]) { console.error(`"${a}" is a name and another word for ${aliases[a]}`); process.exitCode = 1; }
const words = Object.entries(aliases).sort(([a], [b]) => (a < b ? -1 : 1));
fs.writeFileSync(new URL('index.js', OUT), `${fs.readFileSync(new URL('head.txt', HERE), 'utf8').trimEnd()}
${themes.map((t) => `import ${t} from './${t}.js';`).join('\n')}
import moves from './moves.js';

export const PROPS = { ${themes.map((t) => `...${t}`).join(', ')} };
export const MOVES = moves;
/** Other words for the same drawing or movement. Ask with small letters. */
export const ALIASES = {
${words.map(([a, n]) => `  ${key(a)}: '${n}',`).join('\n')}
};
`);
console.log(count, 'drawings,', Object.keys(moves).length, 'movements,', words.length, 'other words');
