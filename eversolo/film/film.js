// node film.js <outdir> <first> <lastExclusive> <fps> <W> <H> [query] [ext=jpg] [mod] [rem]   renders frames of ../../sprawl served on 127.0.0.1:8896; frame f is t = f/fps
// Each frame is the average of MB sub-frames (env MB, default 4) spread over SHUT of a frame (env SHUT, default .5) = motion blur.
// Each sub-frame is also shifted by a fraction of a pixel. Software WebGL (SwiftShader) snaps vertices to 1/16 px, which made the
// whole picture hop on slow camera tilts; the shift spreads that snap out. Add ss=2 to the query to render at 2x and downsample.
const { chromium } = require('playwright'); const fs = require('fs');
const [OUT, A, B, FPS, W, H, Qx, EXT, MOD, REM] = [process.argv[2], +process.argv[3], +process.argv[4], +process.argv[5], +process.argv[6], +process.argv[7], process.argv[8] || '', process.argv[9] || 'jpg', +(process.argv[10] || 1), +(process.argv[11] || 0)];
const MB = +(process.env.MB || 4), SHUT = +(process.env.SHUT || .5);
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }); p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto('http://127.0.0.1:8896/index.html?mode=film&' + Qx); await p.waitForFunction('window.ZSS && window.ZSS.ready', null, { timeout: 180000 });
  await p.evaluate(() => { const c = document.getElementById('c'); const a = document.createElement('canvas'); a.width = c.width; a.height = c.height; window.ACC = a.getContext('2d'); window.ACCV = a; });
  const mime = EXT === 'png' ? 'image/png' : 'image/jpeg';
  const t0 = Date.now(); let n = 0;
  for (let f = A; f < B; f++) { if (f % MOD !== REM) continue; const fn = `${OUT}/f${String(f).padStart(5, '0')}.${EXT}`; if (fs.existsSync(fn)) continue;
    const url = await p.evaluate(([f, FPS, MB, SHUT, mime]) => { const c = document.getElementById('c');
      for (let j = 0; j < MB; j++) { const o = ((j + .5) / MB - .5) / 16; ZSS.frame((f + ((j + .5) / MB - .5) * SHUT) / FPS, [o, o]); ACC.globalAlpha = 1 / (j + 1); ACC.drawImage(c, 0, 0); }
      return ACCV.toDataURL(mime, .95); }, [f, FPS, MB, SHUT, mime]);
    fs.writeFileSync(fn + '.tmp', Buffer.from(url.split(',')[1], 'base64')); fs.renameSync(fn + '.tmp', fn); n++;
    if (n % 50 === 0) console.log(f, ((Date.now() - t0) / n).toFixed(0) + ' ms/frame'); }
  await b.close(); console.log('DONE', A, B);
})();
