// node --test me/track.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { clock, draw, facts, pace, read } from './track.js';

const put = (n) => { let v = n < 0 ? -n * 2 - 1 : n * 2, o = ''; while (v >= 32) { o += String.fromCharCode((32 | (v % 32)) + 63); v = Math.floor(v / 32); } return o + String.fromCharCode(v + 63); };
const write = (f) => { const was = [0, 0, 0, 0]; return `1;1767000000000;${f.map((p) => [p.lat * 1e5, p.lon * 1e5, p.s, p.ele].map((x, i) => { const n = Math.round(x), d = put(n - was[i]); was[i] = n; return d; }).join('') + put(p.gap ? 1 : 0)).join('')}`; };
const north = (m, s0 = 0, from = 12.9, gap = false) => Array.from({ length: Math.floor(m / 9) + 1 }, (_, i) => ({ lat: from + (i * 9) / 111194.93, lon: 77.6, s: s0 + i * 3, ele: 900, gap: gap && i === 0 }));

test('letters from Google’s own example are read', () => {
  const [a, b] = read('1;0;_p~iF~ps|U???_ulLnnqC???');
  assert.deepEqual([a.lat, a.lon, b.lat, b.lon], [38.5, -120.2, 40.7, -120.95]);
});
test('5 km at 3 m/s has the numbers Ballast shows', () => {
  const f = facts(read(write(north(5000))));
  assert.ok(Math.abs(f.km - 5) < 0.01 && Math.abs(f.sec - 1666) < 4, `${f.km} ${f.sec}`);
  f.splits.slice(0, 4).forEach((s) => assert.ok(Math.abs(s.sec - 333.3) < 1.5, s.sec));
  assert.equal(f.up, 0);
});
test('a pause adds neither distance nor time', () => {
  const f = facts(read(write([...north(1000), ...north(1000, 2000, 12.95, true)])));
  assert.ok(Math.abs(f.km - 2) < 0.02 && Math.abs(f.sec - 666) < 8, `${f.km} ${f.sec}`);
});
test('drawings stay inside the box, one line per stretch', () => {
  const { pieces } = draw(read(write([...north(1000), ...north(1000, 2000, 12.95, true)])), 640, 380);
  assert.equal(pieces.length, 2);
  pieces.join(' ').split(' ').forEach((p) => { const [x, y] = p.split(',').map(Number); assert.ok(x >= 0 && x <= 640 && y >= 0 && y <= 380, p); });
});
test('nothing, rubbish and times', () => {
  assert.deepEqual(read(''), []); assert.deepEqual(read('2;0;abc'), []); assert.throws(() => read('1;0;_'));
  assert.equal(facts([]).km, 0); assert.equal(clock(3725), '1:02:05'); assert.equal(pace(1500, 5), '5:00 /km'); assert.equal(pace(0, 0), '');
});
