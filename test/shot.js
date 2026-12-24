// usage: node shot.js <url> <outPrefix> <WxH> <js1> <js2> ...   each js is evaluated, then a screenshot is taken
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
(async () => {
  const [url, out, size, ...steps] = process.argv.slice(2);
  const [w, h] = size.split('x').map(Number);
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu'] });
  const touch = !!process.env.TOUCH;
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch });
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('[console.' + m.type() + ']', m.text()); });
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.goto(url);
  await page.waitForTimeout(300);
  let i = 0;
  for (const s of steps) {
    if (s.startsWith('wait:')) { await page.waitForTimeout(+s.slice(5)); continue; }
    let r; try { r = await page.evaluate(s); } catch (e) { r = 'EVAL ERROR ' + e.message; }
    await page.waitForTimeout(60);
    const f = `${out}-${String(i++).padStart(2, '0')}.jpg`;
    await page.screenshot({ path: f, type: 'jpeg', quality: 82 });
    console.log(f, '=>', typeof r === 'string' ? r : JSON.stringify(r));
  }
  await browser.close();
})();
