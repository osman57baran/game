// Şampiyon portrelerini üretir. Önce: npx vite --port 5199   Sonra: node tools/portre.cjs   (playwright gerekir)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  p.on('pageerror', (e) => console.log('HATA', e.message));
  await p.goto(`http://localhost:${process.env.PORT || 5199}/tools/portre.html`);
  await p.waitForFunction(() => window.hazir, null, { timeout: 120000 });
  const out = path.join(__dirname, '../public/portraits');
  fs.mkdirSync(out, { recursive: true });
  for (const id of ['oren', 'selin', 'taryn', 'korhan', 'lyra', 'kael', 'brakk', 'nyx', 'mira', 'doruk', 'vera']) {
    const d = await p.evaluate((i) => window.portre(i), id);
    fs.writeFileSync(path.join(out, id + '.webp'), Buffer.from(d.split(',')[1], 'base64'));
  }
  await b.close();
  console.log('tamam');
})();
