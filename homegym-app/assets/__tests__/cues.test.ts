import fs from 'fs'; import path from 'path';
const dir = path.resolve(__dirname, '..', 'audio');
function read(file: string) {
  const b = fs.readFileSync(path.join(dir, file));
  expect(b.toString('ascii', 0, 4)).toBe('RIFF'); expect(b.toString('ascii', 8, 12)).toBe('WAVE');
  expect(b.readUInt16LE(20)).toBe(1); expect(b.readUInt16LE(22)).toBe(1); expect(b.readUInt32LE(24)).toBe(44100); expect(b.readUInt16LE(34)).toBe(16);
  const n = (b.length - 44) / 2, s = new Int16Array(n); for (let i = 0; i < n; i++) s[i] = b.readInt16LE(44 + i * 2); return s;
}
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.wav'));
test('all 11 audio files exist', () => { expect(files.sort()).toEqual(['achievement', 'beat', 'countdown', 'exerciseDone', 'go', 'pause', 'restEnd', 'restStart', 'tick', 'ui', 'workoutDone'].map((n) => n + '.wav').sort()); });
test.each(files)('%s is clean: 16-bit mono 44.1k, no clipping, no start/end click, audible', (f) => {
  const s = read(f); let peak = 0, sum = 0; for (const v of s) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
  expect(peak / 32767).toBeLessThanOrEqual(0.8); expect(peak / 32767).toBeGreaterThan(0.5);
  expect(Math.abs(s[0])).toBeLessThan(200); expect(Math.abs(s[s.length - 1])).toBeLessThan(200);
  expect(Math.sqrt(sum / s.length) / 32767).toBeGreaterThan(0.01);
});
test('beat loops seamlessly (starts and ends near zero)', () => { const s = read('beat.wav'); expect(Math.abs(s[0])).toBeLessThan(100); expect(Math.abs(s[s.length - 1])).toBeLessThan(2000); });
