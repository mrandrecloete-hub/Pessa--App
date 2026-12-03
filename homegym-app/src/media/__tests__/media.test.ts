import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.resolve(__dirname, '../../..');
const MEDIA = path.join(ROOT, 'assets/media');
const manifest = JSON.parse(fs.readFileSync(path.join(MEDIA, 'media-manifest.json'), 'utf8')) as { count: number; assets: any[] };
const registry = fs.readFileSync(path.join(ROOT, 'src/media/registry.generated.ts'), 'utf8');

const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const onDisk = walk(MEDIA).filter((f) => !path.basename(f).startsWith('.') && path.basename(f) !== 'media-manifest.json').map((f) => path.relative(MEDIA, f).split(path.sep).join('/')).sort();

describe('media tree', () => {
  test.each(['photography/strength', 'photography/cardio', 'photography/core', 'photography/flexibility', 'photography/recovery', 'photography/home-workouts', 'programme-covers', 'dashboard', 'onboarding', 'branding', 'wallpapers', 'watermarks',
    'audio/coach-voice', 'audio/exercise-instructions', 'audio/countdown', 'audio/notifications', 'audio/workout-completion', 'audio/background-music', 'videos/exercise-demonstrations', 'videos/workout-guides'])('%s exists', (d) => {
    expect(fs.statSync(path.join(MEDIA, d)).isDirectory()).toBe(true);
  });
});

describe('manifest', () => {
  test('lists exactly the files on disk', () => { expect(manifest.assets.map((a) => a.path).sort()).toEqual(onDisk); expect(manifest.count).toBe(onDisk.length); });
  test('every asset has filename, category, format, size and a licence status', () => {
    for (const a of manifest.assets) {
      expect(a.filename).toBeTruthy(); expect(a.category).toBeTruthy(); expect(a.format).toBeTruthy(); expect(a.bytes).toBeGreaterThan(0);
      expect(a.licence.status).toBeTruthy(); expect(a.licence.source).toBeTruthy();
    }
  });
  test('images carry real dimensions, audio and video carry a duration', () => {
    for (const a of manifest.assets) {
      if (['webp', 'png', 'jpg'].includes(a.format)) { expect(a.width).toBeGreaterThan(0); expect(a.height).toBeGreaterThan(0); }
      else { expect(a.durationSeconds).toBeGreaterThan(0); }
    }
  });
  test('no asset is marked as verified or licensed unless it really is', () => {
    for (const a of manifest.assets) expect(['user-supplied-unverified', 'generated-tts-licence-to-verify']).toContain(a.licence.status);
  });
  test('photographs stay mobile sized (1080 wide at most, under 120 KB)', () => {
    for (const a of manifest.assets.filter((x) => x.category === 'photography')) { expect(a.width).toBeLessThanOrEqual(1080); expect(a.bytes).toBeLessThan(120 * 1024); }
  });
  test('every voice clip has its script text', () => { for (const a of manifest.assets.filter((x) => x.category === 'audio')) expect(a.spokenText).toBeTruthy(); });
});

describe('registry never references a missing asset', () => {
  const requires = [...registry.matchAll(/require\('([^']+)'\)/g)].map((m) => m[1]);
  test('has entries', () => { expect(requires.length).toBe(manifest.count); });
  test.each(requires)('%s exists', (r) => { expect(fs.existsSync(path.resolve(ROOT, 'src/media', r))).toBe(true); });
  test('registry ids match the manifest ids', () => {
    const ids = [...registry.matchAll(/^ {2}'([^']+)': require/gm)].map((m) => m[1]).sort();
    expect(ids).toEqual(manifest.assets.map((a) => a.id).sort());
  });
});
