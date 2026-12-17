#!/usr/bin/env node
/*
  Export de la vidéo en MP4 (1080x1920, 30 i/s, sans son).
  Utilisation :
     node export.js                      -> crée guerre-1812.mp4
     node export.js --shots 2,12,30,42   -> crée seulement des captures PNG dans captures/
*/
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const shotsArg = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : null;
const OUT = path.join(__dirname, 'guerre-1812.mp4');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('Erreur dans la page :', e.message));
  const url = 'file://' + path.join(__dirname, 'index.html') + '?export=1';
  await page.goto(url);
  await page.waitForFunction(() => window.VIDEO_READY === true, null, { timeout: 60000 });
  const { FPS, DURATION } = await page.evaluate(() => ({ FPS: VIDEO.FPS, DURATION: VIDEO.DURATION }));
  // moments clés pour les effets sonores (utilisé par son.py)
  fs.writeFileSync(path.join(__dirname, 'events.json'), JSON.stringify(await page.evaluate(() => VIDEO.events()), null, 1));

  const grab = (t) => page.evaluate((t) => { VIDEO.render(t); return VIDEO.canvas.toDataURL('image/png'); }, t);
  const toBuf = (d) => Buffer.from(d.slice(d.indexOf(',') + 1), 'base64');

  if (shotsArg) {
    const dir = path.join(__dirname, 'captures');
    fs.mkdirSync(dir, { recursive: true });
    for (const s of shotsArg.split(',').map(Number)) {
      const f = path.join(dir, `capture-${String(s).replace('.', '_')}s.png`);
      fs.writeFileSync(f, toBuf(await grab(s)));
      console.log('Capture :', f);
    }
    await browser.close();
    return;
  }

  const total = Math.round(FPS * DURATION);
  const ff = spawn('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-maxrate', '12M', '-bufsize', '24M', '-pix_fmt', 'yuv420p',
    '-r', String(FPS), '-movflags', '+faststart', OUT,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  ff.on('error', (e) => { console.error('ffmpeg introuvable. Installe-le avec :  brew install ffmpeg'); process.exit(1); });

  const t0 = Date.now();
  for (let i = 0; i < total; i++) {
    const buf = toBuf(await grab(i / FPS));
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % 30 === 0 || i === total - 1) {
      const pct = (((i + 1) / total) * 100).toFixed(0);
      process.stdout.write(`\rImage ${i + 1}/${total} (${pct} %)  `);
    }
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  await browser.close();
  console.log(`\nTerminé en ${((Date.now() - t0) / 1000).toFixed(0)} s -> ${OUT}`);
})().catch((e) => { console.error(e); process.exit(1); });
