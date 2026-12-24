// Screenshots of the built page with a simulated DualSense. usage: node looks.js <prefix> <WxH> [touch]
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
(async () => {
  const [pre, size, touch] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: !!touch, isMobile: !!touch });
  p.on('pageerror', e => console.log('[pageerror]', e.message));
  await p.addInitScript(() => {
    const N = ['cross', 'circle', 'square', 'triangle', 'l1', 'r1', 'l2', 'r2', 'create', 'options', 'l3', 'r3', 'up', 'down', 'left', 'right', 'ps', 'touch']; let pad = null; navigator.getGamepads = () => [pad];
    window.plug = () => { pad = { id: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: N.map(() => ({ pressed: false, value: 0 })), vibrationActuator: { playEffect: () => Promise.resolve() } }; };
    window.btn = (n, v) => { pad.buttons[N.indexOf(n)] = { pressed: v > 0.1, value: v }; }; window.stick = (x, y, a = 0, c = 0) => { pad.axes = [x, -y, a, -c]; };
  });
  await p.goto('file://' + require('path').resolve(__dirname, '../index.html') + '');
  await p.addStyleTag({ content: ':root{--display:"Anton","Liberation Sans Narrow",sans-serif!important}' });   // close in width to the page's own web font, which cannot load here
  await p.waitForTimeout(400); const shot = n => p.screenshot({ path: `shots/${pre}-${n}.jpg`, type: 'jpeg', quality: 84 });
  await shot('title'); if (!touch) { await p.evaluate(() => plug()); await p.waitForTimeout(80); await p.evaluate(() => { btn('ps', 1); }); await p.waitForTimeout(80); await p.evaluate(() => btn('ps', 0)); }
  await p.evaluate(() => document.getElementById('b-help').click()); if (!touch) await p.evaluate(() => { btn('triangle', 1); btn('r2', 0.8); stick(0.7, 0.4); }); await p.waitForTimeout(500); await shot('help');
  if (!touch) await p.evaluate(() => { btn('triangle', 0); btn('r2', 0); stick(0, 0); }); await p.waitForTimeout(80);
  await p.evaluate(() => { document.getElementById('b-help-ok').click(); document.getElementById('b-quick').click(); [...document.querySelectorAll('#clubs .club')].find(b => b.textContent.includes('Fenerbahçe')).click(); [...document.querySelectorAll('#o-opp .chip')].find(b => b.textContent === 'GAL').click(); });
  await p.waitForTimeout(3300); await shot('teams');
  await p.evaluate(() => document.getElementById('b-start').click()); await p.waitForTimeout(1900); await shot('kickoff');
  await p.evaluate(() => { __fc.until(m => m.state === 'restart' && m.restart.ready, 8); __fc.press('pass'); __fc.until(m => m.state === 'play' && m.ball.owner, 6); const m = __fc.match, t = m.teams[0], q = t.players[9], b = m.ball; m.teams[1].players[0].y = 3.4; Object.assign(b, { owner: null, held: false, x: 49, y: 0.3, z: 0.3, vx: 25, vy: 0, vz: 0, lastTouch: q, lastTeam: 0, shot: true, shooter: q, shotTime: m.time }); });
  await p.waitForTimeout(3600); await shot('goal'); await b.close();
})();
