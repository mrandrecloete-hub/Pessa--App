import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

const DIR = path.resolve(__dirname, '../../../assets/media/audio');
const clips = fs.readdirSync(DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap((d) => fs.readdirSync(path.join(DIR, d.name)).filter((f) => f.endsWith('.mp3')).map((f) => path.join(DIR, d.name, f)));
const haveFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
const run = haveFfmpeg ? test.each(clips.map((c) => [path.relative(DIR, c), c]))  : test.skip.each(clips.map((c) => [path.relative(DIR, c), c]));

function loudness(file: string) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' });
  const sum = r.stderr.slice(r.stderr.indexOf('Summary:'));
  return { lufs: parseFloat(/I:\s+(-?[\d.]+) LUFS/.exec(sum)![1]), peak: parseFloat(/Peak:\s+(-?[\d.]+) dBFS/.exec(sum)![1]) };
}
test('voice pack has all expected clips', () => { expect(clips.length).toBeGreaterThanOrEqual(22); });
describe('mastered voice clips', () => {
  run('%s is mono 44.1 kHz MP3', (_n, file) => {
    const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,sample_rate,channels', '-of', 'json', file as string], { encoding: 'utf8' });
    const s = JSON.parse(r.stdout).streams[0]; expect(s.codec_name).toBe('mp3'); expect(s.sample_rate).toBe('44100'); expect(s.channels).toBe(1);
  });
  run('%s is not too quiet or too loud and does not clip', (_n, file) => {
    const { lufs, peak } = loudness(file as string);
    expect(lufs).toBeGreaterThan(-20.5); expect(lufs).toBeLessThan(-16.5); // about -18 LUFS: comfortable speech, no heavy limiting
    expect(peak).toBeLessThanOrEqual(-1.0);
  });
});
