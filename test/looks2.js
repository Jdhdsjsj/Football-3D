// Screenshots of skills, names, celebrations and the new screens. usage: node looks2.js <prefix> <WxH> [touch]
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
(async () => {
  const [pre, size, touch] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: !!touch, isMobile: !!touch, deviceScaleFactor: touch ? 2 : 1 });
  p.on('pageerror', e => console.log('[pageerror]', e.message));
  await p.addInitScript(() => {
    const N = ['cross', 'circle', 'square', 'triangle', 'l1', 'r1', 'l2', 'r2', 'create', 'options', 'l3', 'r3', 'up', 'down', 'left', 'right', 'ps', 'touch']; let pad = null; navigator.getGamepads = () => [pad];
    window.plug = () => { pad = { id: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: N.map(() => ({ pressed: false, value: 0 })), vibrationActuator: { playEffect: () => Promise.resolve() } }; };
    window.btn = (n, v) => { pad.buttons[N.indexOf(n)] = { pressed: v > 0.1, value: v }; }; window.stick = (x, y, a = 0, c = 0) => { pad.axes = [x, -y, a, -c]; };
  });
  await p.goto('file://' + require('path').resolve(__dirname, '../index.html') + '');
  await p.addStyleTag({ content: ':root{--display:"Anton","Liberation Sans Narrow",sans-serif!important;--body:"Liberation Sans Narrow",sans-serif!important}' }); await p.evaluate(() => __fc.R.setFont('"Liberation Sans Narrow"', '"Liberation Sans Narrow"'));
  await p.waitForTimeout(300); const shot = async n => { await p.screenshot({ path: `shots/${pre}-${n}.jpg`, type: 'jpeg', quality: 86 }); };
  if (!touch) { await p.evaluate(() => plug()); await p.waitForTimeout(80); await p.evaluate(() => btn('ps', 1)); await p.waitForTimeout(80); await p.evaluate(() => btn('ps', 0)); }
  await p.evaluate(() => { document.getElementById('b-quick').click(); [...document.querySelectorAll('#clubs .club')].find(b => b.textContent.includes('Fenerbahçe')).click(); [...document.querySelectorAll('#o-opp .chip')].find(b => b.textContent === 'GAL').click(); });
  await p.waitForTimeout(3300); await shot('teams'); await p.evaluate(() => document.getElementById('b-squad').click()); await p.waitForTimeout(150); await shot('squad'); await p.evaluate(() => document.getElementById('b-sq-ok').click());
  await p.evaluate(() => document.getElementById('b-start').click());
  await p.evaluate(() => { __fc.until(m => m.state === 'restart' && m.restart.ready, 8); __fc.press('pass'); __fc.until(m => m.state === 'play' && m.ball.owner, 6); __fc.advance(6); __fc.until(m => m.state === 'play' && m.ball.owner && m.ball.owner.team === 0 && m.ball.owner.role !== 'GK' && Math.abs(m.ball.x) < 25, 40); });
  await p.waitForTimeout(700); await shot('play');
  const stage = (x, y, foes) => p.evaluate(([x, y, foes]) => { const m = __fc.match, t = m.teams[0], q = t.players[9], b = m.ball; __fc.until(m => m.state === 'play', 20); q.x = x; q.y = y; q.vx = 5 * t.dir; q.vy = 0; q.face = t.dir > 0 ? 0 : Math.PI; q.state = 'run'; q.stamina = 1; q.skillCd = 0; Object.assign(b, { owner: q, held: false, x: x + t.dir * 0.6, y, z: 0, lastTeam: 0, lastTouch: q, passTarget: null, offside: [] }); m.setCtrl(t, q); foes.forEach((f, i) => { const o = m.teams[1].players[2 + i]; o.x = x + f[0] * t.dir; o.y = y + f[1]; o.vx = o.vy = 0; }); }, [x, y, foes]);
  await stage(12, 4, [[2.2, 0.4], [5, -4]]); if (!touch) { await p.evaluate(() => { btn('l2', 1); stick(0.6, 0); }); await p.waitForTimeout(60); await p.evaluate(() => stick(0.6, 0, 0, 1)); await p.waitForTimeout(260); } else { await p.evaluate(() => __fc.press('skill')); await p.waitForTimeout(200); } await shot('skill');
  if (!touch) await p.evaluate(() => { btn('l2', 0); stick(0, 0); });
  await p.waitForTimeout(500); await stage(34, -4, [[4, 3], [-3, 1]]); await p.evaluate(() => { __fc.press('shootDown'); }); await p.waitForTimeout(420); await shot('aim');
  await p.evaluate(() => { __fc.match.teams[0].ctrl.charging = false; __fc.until(m => m.state === 'play' || m.state === 'restart', 20); const m = __fc.match, t = m.teams[0], q = t.players[9], b = m.ball; q.x = 44; q.y = 2; q.state = 'run'; m.teams[1].players[0].y = 3.4; m.state = 'play'; Object.assign(b, { owner: null, held: false, x: 49, y: 0.3, z: 0.3, vx: 25, vy: 0, vz: 0, lastTouch: q, lastTeam: 0, shot: true, shooter: q, shotTime: m.time, offside: [], passTarget: null }); __fc.until(m => m.state === 'goal', 2); });
  await p.waitForTimeout(4200); await shot('party1'); await p.evaluate(() => __fc.press('through')); await p.waitForTimeout(420); await shot('party2'); await p.waitForTimeout(700); await p.evaluate(() => __fc.press('pass')); await p.waitForTimeout(500); await shot('party3');
  await p.evaluate(() => { __fc.until(m => m.state === 'restart', 12); document.getElementById('t-pause').click(); }); await p.waitForTimeout(120); await shot('pause');
  await p.evaluate(() => { document.getElementById('b-p-help').click(); [...document.querySelectorAll('#help-tabs .chip')].find(c => c.textContent === 'Skills').click(); }); await p.waitForTimeout(120); await shot('skills'); await p.evaluate(() => document.querySelectorAll('#help-tabs .chip')[1].click()); await p.waitForTimeout(120); await shot('padhelp'); await p.evaluate(() => document.querySelectorAll('#help-tabs .chip')[0].click()); await p.waitForTimeout(120); await shot('keyhelp'); await b.close();
})();
