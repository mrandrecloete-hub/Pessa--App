// Renders screenshots and PNG icons. Run: node homegym/tools/render.js
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const root = path.resolve(__dirname, '..'); const out = path.join(root, 'shots'); fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  for (const f of fs.readdirSync(path.join(root, 'screens')).filter(f => /^\d\d-.*\.html$/.test(f))) {
    await p.goto('file://' + path.join(root, 'screens', f)); await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(out, f.replace('.html', '.png')) });
  }
  const g = await (await b.newContext({ viewport: { width: 1300, height: 1900 } })).newPage();
  await g.goto('file://' + path.join(root, 'index.html')); await g.waitForTimeout(1500);
  await g.screenshot({ path: path.join(out, 'gallery.png'), fullPage: true });
  // PNG icons
  const ic = await (await b.newContext({ viewport: { width: 1024, height: 1024 } })).newPage();
  const jobs = [['branding/app-icons/app-icon.svg','branding/app-icons/app-icon-1024.png',1024],['branding/app-icons/app-icon.svg','branding/app-icons/app-icon-512.png',512],
    ['branding/app-icons/ios-icon-full-bleed.svg','branding/app-icons/ios-1024.png',1024],['branding/app-icons/android-adaptive-foreground.svg','branding/app-icons/android-foreground-1024.png',1024,true],
    ['branding/app-icons/android-adaptive-background.svg','branding/app-icons/android-background-1024.png',1024],['wallpapers/wallpaper.svg','wallpapers/wallpaper-1170x2532.png',0]];
  for (const [src, dst, s, t] of jobs) {
    const w = s || 1170, h = s || 2532; await ic.setViewportSize({ width: w, height: h });
    await ic.setContent(`<body style="margin:0;background:${t?'transparent':'#000'}"><img src="file://${path.join(root,'assets',src)}" style="width:${w}px;height:${h}px;object-fit:cover;display:block">`);
    await ic.waitForTimeout(200); await ic.screenshot({ path: path.join(root, 'assets', dst), omitBackground: !!t });
  }
  await b.close(); console.log('rendered');
})();
