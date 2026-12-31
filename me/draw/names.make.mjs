// node me/draw/names.make.mjs: writes names.js from the illustrations, so that the server knows their names without having the drawings.
import { writeFileSync } from 'node:fs';
import muscles from '../muscles.json' with { type: 'json' };
import * as props from './all.js';

const MOVES = ['squat', 'bench', 'deadlift', 'run', 'row', 'press', 'pullup', 'curl', 'lunge', 'plank'], q = (s) => `'${s.replace(/'/g, "\\'")}'`;
const LIFTS = { squat: 'Squat (Barbell)', bench: 'Bench Press (Barbell)', deadlift: 'Deadlift (Barbell)', run: 'Running', row: 'Bent Over Row (Barbell)', press: 'Overhead Press (Barbell)', pullup: 'Pull Up', curl: 'Bicep Curl (Dumbbell)', lunge: 'Walking Lunge (Dumbbell)', plank: 'Plank' };
export const written = () => {
  const names = Object.keys(props.PROPS).sort(), moves = [...new Set([...MOVES, ...Object.keys(props.MOVES)])], other = Object.entries(props.ALIASES ?? {}).filter(([k, v]) => !names.includes(k) && (names.includes(v) || moves.includes(v))).sort(([a], [b]) => (a < b ? -1 : 1));
  const rows = (l, n = 14) => { const out = []; for (let i = 0; i < l.length; i += n) out.push(`  ${l.slice(i, i + n).join(', ')},`); return out.join('\n'); };
  return `// The names of the illustrations and movements, and other words for them. Made by names.make.mjs from props/, so don't write in it.\nexport const NAMES = [\n${rows(names.map(q))}\n];\nexport const MOVES = [${moves.map(q).join(', ')}];\n/** Which muscles a movement works, and how much, from muscles.json. */\nexport const WORKS = {\n${moves.filter((m) => muscles.names[LIFTS[m]]).map((m) => `  ${q(m)}: { ${Object.entries(muscles.names[LIFTS[m]]).map(([k, v]) => `${q(k)}: ${v}`).join(', ')} },`).join('\n')}\n};\nexport const OTHER = {\n${rows(other.map(([k, v]) => `${q(k)}: ${q(v)}`), 8)}\n};\n`;
};
if (process.argv[1]?.endsWith('names.make.mjs')) writeFileSync(new URL('./names.js', import.meta.url), written());
