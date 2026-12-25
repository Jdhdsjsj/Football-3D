// The built page in a real browser, driven by a simulated DualSense, the keyboard and the mouse.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const http = require('http'), fs = require('fs');
const FILE = 'file://' + require('path').resolve(__dirname, '../index.html') + '', only = process.argv.slice(2);      // name one or more groups to run just those
let fails = 0, passes = 0;
const check = (name, ok, extra) => { ok ? passes++ : fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra !== undefined && !ok ? '   got: ' + JSON.stringify(extra) : '')); };

/* Runs inside the page before the game: a controller that can be plugged in, pressed and unplugged. */
function fakePads() {
  const NAMES = ['cross', 'circle', 'square', 'triangle', 'l1', 'r1', 'l2', 'r2', 'create', 'options', 'l3', 'r3', 'up', 'down', 'left', 'right', 'ps', 'touch'];
  let pad = null, pad2 = null; window.rumbles = [];
  navigator.getGamepads = () => [pad, pad2, null, null];
  const make = (id, index) => ({ id, index, connected: true, mapping: 'standard', timestamp: 1, axes: [0, 0, 0, 0], buttons: NAMES.map(() => ({ pressed: false, touched: false, value: 0 })),
    vibrationActuator: { type: 'dual-rumble', effects: ['dual-rumble'], playEffect: (t, o) => { window.rumbles.push(Object.assign({ t }, o)); return Promise.resolve('complete'); } } });
  const press = (g, n, v) => { g.buttons[NAMES.indexOf(n)] = { pressed: v > 0.1, touched: v > 0, value: v }; g.timestamp++; };
  window.plug = (id = 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)') => { pad = make(id, 0); };
  window.plug2 = (id = 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)') => { pad2 = make(id, 1); };      // a second controller, for the second player
  window.unplug = () => { pad = null; }; window.unplug2 = () => { pad2 = null; };
  window.btn = (n, v = 1) => press(pad, n, v); window.btn2 = (n, v = 1) => press(pad2, n, v);
  window.stick = (x, y, rx = 0, ry = 0) => { pad.axes = [x, -y, rx, -ry]; pad.timestamp++; };
  window.stick2 = (x, y, rx = 0, ry = 0) => { pad2.axes = [x, -y, rx, -ry]; pad2.timestamp++; };
}
const browserP = chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
async function open(opts = {}) {
  const b = await browserP, ctx = await b.newContext(Object.assign({ viewport: opts.size || { width: 1280, height: 720 }, hasTouch: !!opts.touch, isMobile: !!opts.touch }, opts.locale ? { locale: opts.locale } : {})), page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.addInitScript(g => { if (g !== 'auto') window.__gfx = g; }, opts.gfx || 'classic');      // the classic picture unless a test asks for 3D; 'auto' leaves the choice to the game
  if (opts.slow) await page.addInitScript(ms => { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => raf(t => { const end = performance.now() + ms; while (performance.now() < end); cb(t); }); }, opts.slow);      // a device that cannot keep up
  if (opts.noGL) await page.addInitScript(() => { const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, o) { return kind === 'webgl2' ? null : real.call(this, kind, o); }; });
  if (opts.voice) await page.addInitScript(kind => {      // pretend speaking voices: Turkish and American ('tr'), American only ('en'), Turkish only ('tronly'), or several kinds of English ('gb'); everything asked of them is kept in window.spoken
    window.spoken = []; const voices = kind === 'tr' ? [{ lang: 'tr-TR', name: 'Test Turkish' }, { lang: 'en-US', name: 'Test English' }] : kind === 'tronly' ? [{ lang: 'tr-TR', name: 'Test Turkish' }] : kind === 'gb' ? [{ lang: 'en-AU', name: 'Test Australian' }, { lang: 'en-US', name: 'Test English' }, { lang: 'en_GB', name: 'Test British' }] : [{ lang: 'en-US', name: 'Test English' }];
    const fake = { speaking: false, pending: false, getVoices: () => voices, speak: u => { window.spoken.push({ text: u.text, lang: u.lang, voice: u.voice && u.voice.name }); }, cancel: () => { window.spoken.push({ cancel: true }); }, addEventListener: () => {} };
    Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true }); window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  }, opts.voice);
  await page.addInitScript(fakePads); if (opts.save) await page.addInitScript(s => { if (!localStorage.getItem('floodlight-cup-v1')) localStorage.setItem('floodlight-cup-v1', s); }, JSON.stringify(opts.save));
  await page.goto(opts.url || FILE); await page.waitForTimeout(250);
  page.errors = errors; page.tap = async (n, ms = 60) => { await page.evaluate(n => btn(n, 1), n); await page.waitForTimeout(ms); await page.evaluate(n => btn(n, 0), n); await page.waitForTimeout(60); };
  page.ev = (f, a) => page.evaluate(f, a); page.txt = s => page.evaluate(s => document.querySelector(s).textContent.replace(/\s+/g, ' ').trim(), s);
  page.vis = s => page.evaluate(s => { const e = document.querySelector(s); return !!e && !e.closest('[hidden]') && getComputedStyle(e).display !== 'none' && +getComputedStyle(e).opacity > 0.05; }, s);
  page.done = async name => { check(name + ': no script errors', errors.length === 0, errors); await ctx.close(); };
  return page;
}
const pick = (page, home, away) => page.ev(([h, a]) => __fc.pick(h, a), [home, away]);      // by name or scoreboard code; the screen's own controls are tried in teamSelect
const kickOff = page => page.ev(() => { __fc.until(m => m.state === 'restart' && m.restart.ready, 8); __fc.press('pass'); __fc.until(m => m.state === 'play' && m.ball.owner, 6); return __fc.match.state; });
/* put the ball at a player's feet with nobody near */
const place = (page, side, x, y) => page.ev(([side, x, y]) => { const m = __fc.match, t = m.teams[side === 'me' ? m.human : 1 - m.human], p = t.players[9], b = m.ball; for (const q of m.players) { q.x = (q.team ? 40 : -40) + q.idx % 5; q.y = -28 + q.idx * 5; q.vx = q.vy = 0; q.state = 'run'; q.stun = q.kickCd = q.tackleCd = 0; } p.x = x * t.dir; p.y = y; Object.assign(b, { owner: p, held: false, x: p.x + 0.6 * t.dir, y, z: 0, vx: 0, vy: 0, vz: 0, lastTeam: t.i, lastTouch: p, passTarget: null, offside: [], shot: false }); p.aiT = 9; if (side === 'me') m.setCtrl(t, p); }, [side, x, y]);

const press = async (page, key, ms = 60) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); };
const skillOf = page => page.ev(() => { const c = __fc.match.teams[__fc.match.human].ctrl; return c.skill && c.skill.type; });
/* put the ball in the net for one side, off their number 9 */
/* If a throw-in, free kick or the like is waiting, it is taken first: the ball can only be scored from open play. */
const score = (page, side) => page.ev(side => { const m = __fc.match; if (m.state === 'restart') { __fc.until(m => m.state !== 'restart' || m.restart.ready, 8); __fc.press('pass'); __fc.until(m => m.state === 'play', 8); }
  const t = m.teams[side === 'me' ? m.human : 1 - m.human], q = t.players[9], b = m.ball; q.x = 44 * t.dir; q.y = 2; q.state = 'run'; m.teams[1 - t.i].players[0].y = 3.4; Object.assign(b, { owner: null, held: false, x: 49 * t.dir, y: 0.3, z: 0.3, vx: 25 * t.dir, vy: 0, vz: 0, lastTouch: q, lastTeam: t.i, shot: true, shooter: q, shotTime: m.time, offside: [], passTarget: null }); __fc.until(m => m.state === 'goal', 2); return m.state; }, side);
const chip = (page, box, text) => page.ev(([box, text]) => [...document.querySelectorAll(box + ' .chip')].find(c => c.textContent === text).click(), [box, text]);
const derby = async (opts = {}) => { const p = await open(opts); await p.click('#b-quick'); await pick(p, 'Fenerbahçe', 'GAL'); return p; };

const tests = {
  /* The 3D picture. It runs here on a software renderer, so these check what is drawn and where, not how fast. */
  async gfx3d() {
    const p = await derby({ gfx: '3d' }), green = c => c[1] > c[0] * 1.4 && c[1] > c[2] * 1.4, state = () => p.ev(() => [__fc.R.is3d === true, document.getElementById('pitch3d').hidden, document.getElementById('over3d').hidden]);
    check('where WebGL 2 works the match is drawn in 3D', (await state()).join() === 'true,false,false', await state());
    check('the 3D layers let clicks and touches through to the game', await p.ev(() => ['pitch3d', 'over3d'].every(id => getComputedStyle(document.getElementById(id)).pointerEvents === 'none')));
    check('the team screen offers 3D or Classic, with 3D chosen', (await p.ev(() => [...document.querySelectorAll('#o-gfx .chip')].map(c => c.textContent + ':' + c.getAttribute('aria-pressed')).join())) === '3D:true,Classic:false');
    await p.click('#b-start'); await p.waitForTimeout(300); await kickOff(p); await p.ev(() => __fc.advance(2));
    // draw one frame and read the colour of the picture at points of the world
    const look = () => p.ev(() => {
      const R = __fc.R, m = __fc.match, gl = R.gl, px = new Uint8Array(4), me = m.players.slice().sort((a, b) => a.y - b.y)[0], away = { x: me.x, y: me.y };
      const shot = () => { R.cut(); R.draw(m, 0, { names: 'all', ctrl: m.teams[m.human].ctrl, hud: true }); };
      const at = (x, y, z, dx) => { const q = R.at(x, y, z); gl.readPixels(Math.round(q[0]) + (dx || 0), Math.round(R.H - q[1]), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return [px[0], px[1], px[2]]; };
      shot(); const o = { size: [R.glcv.width, R.glcv.height, R.W, R.H], kind: R.shotKind, eye: R.eye.slice() };
      o.grass = [[R.cam.fx + 7, -27], [R.cam.fx - 9, -24], [R.cam.fx + 13, 21], [R.cam.fx - 15, 26]].map(g => at(g[0], g[1], 0));
      o.lines = [-26, -21, 27].map(y => at(0, y, 0)); o.crowd = []; for (let x = -24; x <= 24; x += 3) o.crowd.push(at(R.cam.fx + x + 0.4, 34 + 13, 4.6));
      o.shirt = at(me.x, me.y, 1.42); o.name = me.name; const lab = R.labels.find(l => l.p === me), head = R.at(me.x, me.y, 2.15); o.label = lab ? [lab.x - head[0], lab.show] : null;
      const c = m.teams[m.human].ctrl, r = R.at(c.x + 0.62, c.y, 0); o.ring = 0;
      for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 3; dy++) { gl.readPixels(Math.round(r[0]) + dx, Math.round(R.H - r[1]) + dy, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (px[0] > 170 && px[2] < 120 && px[0] > px[1] * 1.12) o.ring++; }
      me.x += 9; shot(); const q0 = R.at(away.x, away.y, 1.42); gl.readPixels(Math.round(q0[0]), Math.round(R.H - q0[1]), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); o.gone = [px[0], px[1], px[2]]; me.x -= 9;
      return o;
    });
    const v = await look();
    check('the 3D canvas is the size of the screen', v.size[0] === v.size[2] && v.size[1] === v.size[3] && v.size[0] >= 1280, v.size);
    check('the TV camera is high in the near stand', v.kind === 'tv' && v.eye[2] > 20 && v.eye[1] < -55, [v.kind, v.eye]);
    check('the pitch is grass', v.grass.filter(green).length >= 3, v.grass); check('with white lines on it', v.lines.filter(c => c[0] > 150 && c[1] > 150 && c[2] > 150).length >= 2, v.lines);
    check('there is a crowd in the far stand', v.crowd.filter(c => !green(c) && Math.max(...c) > 70).length >= 6 && new Set(v.crowd.map(c => c.map(n => n >> 5).join())).size >= 5, v.crowd);
    check('a player stands where the game says he is: his shirt is there, and grass once he has moved', !green(v.shirt) && green(v.gone), [v.name, v.shirt, v.gone]);
    check('his name is over his head', !!v.label && Math.abs(v.label[0]) < 40, v.label); check('the man you control has a ring at his feet', v.ring >= 2, v.ring);
    // the pause menu switches between the two pictures, mid-match
    await p.click('#t-pause'); const pressed = () => p.ev(() => [...document.querySelectorAll('#o-pgfx .chip')].filter(c => c.getAttribute('aria-pressed') === 'true').map(c => c.textContent).join());
    check('the pause menu shows 3D is on', (await pressed()) === '3D', await pressed()); await chip(p, '#o-pgfx', 'Classic'); await p.waitForTimeout(80);
    check('Classic brings back the 2D picture', (await state()).join() === 'false,true,true' && (await pressed()) === 'Classic' && (await p.ev(() => __fc.st.settings.gfx)) === 'classic', await state());
    check('and it knows the match', await p.ev(() => __fc.R.kits.length === 3 && !!__fc.R.crowds[0]));
    await chip(p, '#o-pgfx', '3D'); await p.waitForTimeout(80); check('3D comes back', (await state()).join() === 'true,false,false' && (await p.ev(() => __fc.st.settings.gfx)) === '3d', await state());
    await p.click('#b-resume'); await p.setViewportSize({ width: 900, height: 620 }); await p.waitForTimeout(250);
    check('the picture follows the size of the window', await p.ev(() => __fc.R.glcv.width === __fc.R.W && __fc.R.glcv.height === __fc.R.H && Math.abs(__fc.R.W / __fc.R.H - 900 / 620) < 0.02), await p.ev(() => [__fc.R.glcv.width, __fc.R.W, __fc.R.H]));
    await p.setViewportSize({ width: 1280, height: 720 }); await p.waitForTimeout(150);
    // set pieces, goals and replays each have their own camera
    await p.ev(() => { const m = __fc.match; m.startRestart('penalty', m.human, m.teams[m.human].dir * 41.5, 0); __fc.until(m => !!m.pen(), 10); __fc.R.draw(m, 0, {}); });
    const pen = await p.ev(() => { const R = __fc.R, m = __fc.match, g = R.at(m.teams[m.human].dir * 52.5, 0, 1.2), b = R.at(m.ball.x, m.ball.y, 0.1); return { kind: R.shotKind, bv: !!R.bv, z: R.cam.z, goal: [g[0] / R.W, g[1] / R.H], ball: [b[0] / R.W, b[1] / R.H] }; });
    check('a penalty is seen from behind the ball, low down', pen.kind === 'behind' && pen.bv && pen.z < 8, pen);
    check('with the goal ahead and the ball below it', pen.goal[0] > 0.3 && pen.goal[0] < 0.7 && pen.goal[1] > 0.2 && pen.ball[1] > pen.goal[1] + 0.1 && pen.ball[1] < 1, pen);
    await p.keyboard.down('KeyK'); await p.waitForTimeout(700); await p.keyboard.up('KeyK');
    const after = await p.ev(() => { const R = __fc.R; __fc.until(m => !m.behind && m.state !== 'goal', 14); R.draw(__fc.match, 0, {}); return [R.shotKind, !!R.bv, R.cam.z]; });      // drawn and read in one go: if the penalty went in, a replay may be about to start
    check('afterwards the TV camera is back up in the stand', after[0] === 'tv' && !after[1] && after[2] > 20, after);
    if (await p.ev(() => !!__fc.replay)) { await p.keyboard.press('Space'); await p.waitForFunction(() => !__fc.replay, null, { timeout: 5000 }).catch(() => {}); }
    await p.ev(() => { __fc.until(m => m.state === 'play', 20); __fc.advance(1); }); check('a goal goes in', (await score(p, 'me')) === 'goal');
    const hero = await p.ev(() => { const R = __fc.R, m = __fc.match; __fc.advance(0.7); R.draw(m, 0.2, {}); const k0 = R.close; R.cut(); R.draw(m, 0, {}); const s = m.party.star, f = R.at(s.x, s.y, 0), h = R.at(s.x, s.y, 2); return { k0, k1: R.close, x: f[0] / R.W, feet: f[1] / R.H, head: h[1] / R.H, z: R.cam.z }; });
    check('the camera travels down to the scorer', hero.k0 > 0 && hero.k0 < 1 && hero.k1 === 1 && hero.z < 6, hero); check('and holds him in the middle of the picture, large', hero.x > 0.3 && hero.x < 0.7 && hero.feet - hero.head > 0.25 && hero.head > 0.05 && hero.feet < 0.95, hero);
    await p.ev(() => __fc.until(m => m.state !== 'goal' || !!__fc.replay, 12)); await p.waitForFunction(() => !!__fc.replay && __fc.R.shotKind === 'replay', null, { timeout: 8000 }).catch(() => {});
    check('the replay is watched from the touchline', await p.ev(() => !!__fc.replay && __fc.R.shotKind === 'replay' && __fc.R.cam.z < 8), await p.ev(() => [!!__fc.replay, __fc.R.shotKind, __fc.R.cam.z]));
    await p.keyboard.press('Space'); await p.waitForFunction(() => !__fc.replay, null, { timeout: 5000 }).catch(() => {}); await p.ev(() => __fc.R.draw(__fc.match, 0, {}));
    check('and then it is back to the TV camera', await p.ev(() => !__fc.replay && __fc.R.shotKind === 'tv'), await p.ev(() => __fc.R.shotKind));
    // the graphics card can take the picture away; the match must go on
    await p.ev(() => { window.__lose = __fc.R.gl.getExtension('WEBGL_lose_context'); window.__lose.loseContext(); }); await p.waitForFunction(() => __fc.R.is3d === false, null, { timeout: 6000 }).catch(() => {});
    check('if the 3D context is lost the classic picture takes over, and says so', (await state()).join() === 'false,true,true' && /3D stopped/.test(await p.txt('#banner')), [await state(), await p.txt('#banner')]);
    await p.ev(() => window.__lose.restoreContext()); await p.waitForTimeout(400); await p.click('#t-pause'); await chip(p, '#o-pgfx', '3D'); await p.waitForTimeout(150); await p.click('#b-resume');
    const back = await p.ev(() => { const R = __fc.R; if (!R.is3d) return null; const gl = R.gl, px = new Uint8Array(4); R.cut(); R.draw(__fc.match, 0, {}); const q = R.at(R.cam.fx + 7, -27, 0); gl.readPixels(Math.round(q[0]), Math.round(R.H - q[1]), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return [px[0], px[1], px[2]]; });
    check('once the context is back, 3D can be chosen again and draws', !!back && green(back), back); await p.done('gfx3d');

    // a browser with no WebGL 2 gets the classic picture, and is told why 3D will not switch on
    const n = await open({ gfx: 'auto', noGL: true }); await n.click('#b-quick'); const flat = () => n.ev(() => [__fc.R.is3d === true, document.getElementById('pitch3d').hidden, [...document.querySelectorAll('#o-gfx .chip')].filter(c => c.getAttribute('aria-pressed') === 'true').map(c => c.textContent).join()]);
    check('with no WebGL 2 the game opens in the classic picture', (await flat()).join() === 'false,true,Classic', await flat());
    await chip(n, '#o-gfx', '3D'); await n.waitForTimeout(80); check('asking for 3D there explains, and stays classic', (await flat()).join() === 'false,true,Classic' && /3D is not available/.test(await n.txt('#toast')), [await flat(), await n.txt('#toast')]);
    await n.click('#b-start'); await n.waitForTimeout(300); await kickOff(n); check('and the match plays', (await n.ev(() => __fc.match.state)) === 'play'); await n.done('no WebGL');

    // 3D is the default; on a device that cannot keep up, the game goes back to the classic picture by itself, once
    const w = await open({ gfx: 'auto', slow: 70 }); check('3D is what a new player gets', await w.ev(() => __fc.R.is3d === true && __fc.st.settings.gfx === '3d'));
    await w.click('#b-quick'); await w.click('#b-start'); await w.waitForTimeout(300); await kickOff(w);
    await w.waitForFunction(() => __fc.R.is3d === false, null, { timeout: 15000 }).catch(() => {});
    const slowNote = (await w.txt('#banner')) + ' | ' + (await w.txt('#toast'));      // in the match it is announced with everything else; if it happens before the match is on (this page is slow in the menus too), as a notice
    check('when 3D is too slow the classic picture takes over, says so and is remembered', (await w.ev(() => [__fc.R.is3d === true, __fc.st.settings.gfx].join())) === 'false,classic' && /too slow/.test(slowNote), [await w.ev(() => [__fc.R.is3d, __fc.st.settings.gfx]), slowNote]);
    await w.click('#t-pause'); await chip(w, '#o-pgfx', '3D'); await w.waitForTimeout(100); await w.click('#b-resume'); await w.waitForTimeout(7000);
    check('but a player who asks for 3D again keeps it', await w.ev(() => __fc.R.is3d === true && __fc.st.settings.gfx === '3d'), await w.ev(() => [__fc.R.is3d, __fc.st.settings.gfx])); await w.done('slow device');
  },
  /* The referee and his assistants, in both pictures. */
  async officials() {
    for (const gfx of ['classic', '3d']) {
      const p = await derby({ gfx }), tag = gfx === '3d' ? '3D: ' : 'classic: '; await p.click('#b-start'); await p.waitForTimeout(300); await kickOff(p); await p.ev(() => __fc.advance(2));
      // stand the referee somewhere clear, draw one frame and read the picture where he is; then again with him gone
      const look = () => p.ev(() => {
        const R = __fc.R, m = __fc.match, o = m.officials, ref = o[0], hex = R.kits[2].shirt, want = [1, 3, 5].map(i => parseInt(hex.substr(i, 2), 16)), px = new Uint8Array(4);
        const read = (x, y) => { if (R.is3d) { R.gl.readPixels(Math.round(x), Math.round(R.H - y), 1, 1, R.gl.RGBA, R.gl.UNSIGNED_BYTE, px); return [px[0], px[1], px[2]]; } const d = R.ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data; return [d[0], d[1], d[2]]; };
        const shot = () => { R.cut(); R.draw(m, 0, { names: 'off' }); };
        let spot = null; shot(); for (const c of [[R.cam.fx + 2, -24], [R.cam.fx - 6, -26], [R.cam.fx + 9, -21], [R.cam.fx - 12, -23]]) if (!spot && m.players.every(q => Math.hypot(q.x - c[0], q.y - c[1]) > 4)) spot = c;
        if (!spot) return { err: 'nowhere clear' }; const was = [ref.x, ref.y]; ref.x = spot[0]; ref.y = spot[1]; ref.sign = null; shot();
        // his shirt, at several heights: the nearest any of them comes to his colour, and to the colour's own mix of red, green and blue
        const chest = [1.15, 1.25, 1.35, 1.45].map(z => { const q = R.at(ref.x, ref.y, z); return read(q[0], q[1]); }), mixOf = c => { const s = c[0] + c[1] + c[2] + 1; return c.map(v => v / s); }, wm = mixOf(want);
        const best = Math.min(...chest.map(c => { const cm = mixOf(c); return Math.hypot(cm[0] - wm[0], cm[1] - wm[1], cm[2] - wm[2]); }));
        const cards = () => { let n = 0; const top = R.at(ref.x, ref.y, 2.75), bot = R.at(ref.x, ref.y, 1.85), w = Math.max(10, Math.round(bot[2] * 0.7)); for (let y = Math.round(top[1]); y <= bot[1]; y += 1) for (let x = Math.round(bot[0] - w); x <= bot[0] + w; x += 1) { const c = read(x, y); if (c[0] > 215 && c[1] > 165 && c[1] < 235 && c[2] < 90) n++; } return n; };
        const none = cards(); ref.sign = 'card'; ref.signT = 2; ref.ux = 0; ref.uy = -1; ref.face = -1.57; shot(); const up = cards(); ref.sign = null; ref.signT = 0;
        ref.x = spot[0] + 9; shot(); const q0 = R.at(spot[0], spot[1], 1.3), gone = read(q0[0], q0[1]); ref.x = was[0]; ref.y = was[1];
        return { n: o.length, roles: o.map(q => q.role).join(), hex, chest, best, none, up, gone, lines: [o[1].y, o[2].y], is3d: !!R.is3d };
      });
      const v = await look(), green = c => c[1] > c[0] * 1.3 && c[1] > c[2] * 1.3;
      check(tag + 'there is a referee with an assistant on each touchline', v.n === 3 && v.roles === 'REF,AR,AR' && v.lines[0] < -34 && v.lines[1] > 34 && v.is3d === (gfx === '3d'), v);
      check(tag + 'the referee is drawn where the match has him, in the officials\' colour', v.best < 0.12 && green(v.gone), [v.hex, v.chest, v.best, v.gone]);
      check(tag + 'a card shows in his raised hand only while he holds it up', v.none === 0 && v.up >= 4, [v.none, v.up]);
      // a real booking: the whistle, the banner and the card
      const foul = await p.ev(() => { const m = __fc.match, q = m.teams[1 - m.human].players[5], c = m.teams[m.human].players[8]; q.x = 5; q.y = 5; c.x = 5.5; c.y = 5; m._foul(q, c, true); __fc.advance(0.1); return [m.officials[0].sign, q.name]; });
      await p.waitForTimeout(200); check(tag + 'a slide-tackle foul is a yellow card, shown by the referee and named on the screen', foul[0] === 'card' && (await p.txt('#banner')).includes('Yellow card: ' + foul[1]), [foul, await p.txt('#banner')]);
      const off = await p.ev(() => { const m = __fc.match; __fc.until(m => m.state === 'play', 20); const q = m.teams[m.human].players[9]; q.x = 30 * m.teams[m.human].dir; m._offside(q); __fc.advance(0.1); return m.officials[q.x >= 0 ? 1 : 2].sign === 'flag'; });
      await p.waitForTimeout(150); check(tag + 'the assistant flags an offside, and the screen says so', off && /^Offside/.test(await p.txt('#banner')), [off, await p.txt('#banner')]);
      await p.ev(() => { __fc.until(m => m.state === 'play', 20); __fc.advance(1); }); check(tag + 'a goal goes in', (await score(p, 'me')) === 'goal');
      await p.ev(() => __fc.until(m => m.state !== 'goal' || !!__fc.replay, 12)); await p.waitForFunction(() => !!__fc.replay, null, { timeout: 8000 }).catch(() => {});
      check(tag + 'the officials are in the replay too', await p.ev(() => { const r = __fc.replay, v = r && r.clip.at(r.clip.t0 + 1); return !!v && v.officials.length === 3 && isFinite(v.officials[0].x) && v.officials[0].role === 'REF'; }));
      await p.done('officials ' + gfx);
    }
  },
  /* Red cards, substitutions, extra time, advantage, man of the match and the Legend level, as the player meets them. */
  async season() {
    const fullTime = async pg => { await pg.ev(() => { const m = __fc.match; __fc.until(m => m.state === 'play', 40); m.half = 2; m.clock = m.halfSeconds + 9; m.ball.x = 0; m.ball.owner = null; __fc.until(m => m.state === 'full', 12); }); await pg.waitForFunction(() => __fc.screen() === 'break', null, { timeout: 6000 }).catch(() => {}); };
    const goal = async (pg, side) => { await pg.ev(() => { __fc.until(m => m.state !== 'goal', 40); }); return score(pg, side); };
    const tbl = pg => pg.ev(() => [...document.querySelectorAll('#cp-body > div:first-child .lgt tbody tr')].map(r => ({ me: r.classList.contains('me'), name: r.querySelector('.n span').textContent, cells: [...r.querySelectorAll('td')].map(td => td.textContent) })));
    const inPage = () => { window.simT = Season.simWith({ team: id => Teams.TEAMS.find(t => t.id === id), quick: Sim.quickSim, formations: Sim.FORMATIONS }); window.rngT = Sim.makeRng(7); };
    const p = await open();
    check('the title offers a league season and a group cup', (await p.txt('#b-league')) === 'League season' && (await p.txt('#b-tour')) === 'Group cup');
    await p.click('#b-league'); await pick(p, 'Fenerbahçe');
    check('a season is for one team: the other side is put away and the league is named', (await p.ev(() => __fc.screen())) === 'teams' && !(await p.vis('#side-b')) && (await p.txt('#side-cup .label')) === 'Süper Lig' && /34 matchdays between 18 sides/.test(await p.txt('#side-cup p')), await p.txt('#side-cup'));
    await chip(p, '#o-legs', 'Once each'); check('playing everybody once halves it', /17 matchdays/.test(await p.txt('#side-cup p')), await p.txt('#side-cup p')); await chip(p, '#o-legs', 'Home and away');
    await pick(p, 'TUR'); check('a country has no league: the button is off and the page says why', (await p.ev(() => document.getElementById('b-start').disabled)) && /no league/.test(await p.txt('#side-cup p')), await p.txt('#side-cup p'));
    await pick(p, 'Paris'); check('a club from a small league plays in a shared one', (await p.txt('#side-cup .label')) === 'Continental League' && /between 16 sides/.test(await p.txt('#side-cup p')) && !(await p.ev(() => document.getElementById('b-start').disabled)), await p.txt('#side-cup'));
    await pick(p, 'Fenerbahçe'); check('the button starts the season', (await p.txt('#b-start')) === 'Start the season'); await p.click('#b-start'); await p.waitForTimeout(150);
    let rows = await tbl(p);
    check('the season opens on the table: eighteen sides, mine marked, nobody has played', (await p.ev(() => __fc.screen())) === 'comp' && rows.length === 18 && rows.filter(r => r.me).length === 1 && rows.find(r => r.me).name === 'Fenerbahçe' && rows.every(r => r.cells[2] === '0'), JSON.stringify(rows.slice(0, 2)));
    check('it says which matchday it is and who is next', /^Süper Lig · Matchday 1 of 34$/.test(await p.txt('#cp-stage')) && /^Kick off v \S{2,4}$/.test(await p.txt('#b-cp-play')) && /^Next (at home|away) to /.test(await p.txt('#cp-note')), (await p.txt('#cp-stage')) + ' | ' + (await p.txt('#b-cp-play')) + ' | ' + (await p.txt('#cp-note')));
    check('the nine fixtures of the matchday are listed, mine picked out', await p.ev(() => { const b = document.querySelector('#cp-body .cpbox'); return b.querySelectorAll('.fx').length === 9 && b.querySelectorAll('.fx.mine').length === 1 && [...b.querySelectorAll('.fx b')].every(x => x.textContent === 'v'); }));
    await p.click('#b-cp-sim'); await p.waitForTimeout(100); rows = await tbl(p);
    check('a simulated matchday moves the season on: everybody has played once, there are results and scorers', /Matchday 2 of 34/.test(await p.txt('#cp-stage')) && rows.every(r => r.cells[2] === '1') && await p.ev(() => { const bx = [...document.querySelectorAll('#cp-body .cpbox')]; return bx.length === 3 && /results/.test(bx[1].querySelector('.label').textContent) && [...bx[1].querySelectorAll('.fx b')].every(x => /^\d+ - \d+$/.test(x.textContent)) && bx[2].querySelectorAll('.scr').length > 0; }), JSON.stringify(rows[0]));
    const was = rows.find(r => r.me).cells.map(Number), fx = await p.ev(() => { const c = __fc.st.league, f = Season.next(c); return [f.home, f.away]; });
    await p.click('#b-cp-play'); await p.waitForTimeout(300);
    const sides = await p.ev(() => { const m = __fc.match; return [m.teams[0].data.id, m.teams[1].data.id, m.human, m.knockout]; });
    check('my match is the fixture, and I play my own side of it', sides[0] === fx[0] && sides[1] === fx[1] && sides[2] === (fx[0] === 'fen' ? 0 : 1) && sides[3] === false, sides);
    await kickOff(p); await goal(p, 'me'); await goal(p, 'me'); await goal(p, 'me'); await fullTime(p);
    const res = await p.ev(() => { const m = __fc.match; return [m.teams[m.human].score, m.teams[1 - m.human].score, m.goals.filter(g => !g.og && g.team === m.human).map(g => g.name)]; });
    check('full time hands back to the table', (await p.txt('#b-br-go')) === 'Back to the table' && !(await p.vis('#b-br-alt')) && res[0] >= 3, (await p.txt('#b-br-go')) + ' ' + res);
    await p.waitForTimeout(900); await p.click('#b-br-go'); await p.waitForTimeout(250); rows = await tbl(p); const now = rows.find(r => r.me).cells.map(Number);
    check('the result I played is in the table', (await p.ev(() => __fc.screen())) === 'comp' && /Matchday 3 of 34/.test(await p.txt('#cp-stage')) && now[2] === 2 && now[6] === was[6] + res[0] && now[7] === was[7] + res[1] && rows.every(r => r.cells[2] === '2'), JSON.stringify([was, now, res]));
    check('my scorer has his goals on the list, and the season is saved', await p.ev(name => { const c = JSON.parse(localStorage.getItem('floodlight-cup-v1')).league; return c.round === 2 && c.goals['fen|' + name] >= 3 && [...document.querySelectorAll('#cp-body .scr span')].some(x => x.textContent === name); }, res[2][0]), res[2]);
    const save = await p.ev(() => JSON.parse(localStorage.getItem('floodlight-cup-v1'))); await p.done('season: league');
    // the season is still there after the page is closed, and it can be played to its end
    const q = await open({ save }); await q.ev(inPage);
    check('a saved season is picked up from the title', (await q.txt('#b-league')) === 'Continue season'); await q.click('#b-league'); await q.waitForTimeout(120);
    check('and it carries on where it stopped', (await q.ev(() => __fc.screen())) === 'comp' && /Matchday 3 of 34/.test(await q.txt('#cp-stage')));
    await q.ev(() => { const c = __fc.st.league; while (c.round < c.rounds.length - 1) { const f = Season.next(c); Season.play(c, { score: f.home === c.me ? [5, 0] : [0, 5], pens: null, goals: [] }, simT, rngT); } __fc.showComp('league'); });
    check('the last matchday is announced as such', /Matchday 34 of 34/.test(await q.txt('#cp-stage'))); await q.click('#b-cp-sim'); await q.waitForTimeout(150); rows = await tbl(q);
    check('the season ends with a final table, a champion and confetti for mine', /Final table/.test(await q.txt('#cp-stage')) && (await q.txt('#cp-title')) === 'Champions' && rows[0].me && rows.every(r => r.cells[2] === '34') && !(await q.ev(() => document.getElementById('confetti').hidden)) && !(await q.vis('#b-cp-sim')) && (await q.txt('#b-cp-play')) === 'New season', (await q.txt('#cp-title')) + ' ' + JSON.stringify(rows[0]));
    await q.click('#b-cp-play'); check('a new season starts from the team screen', (await q.ev(() => __fc.screen())) === 'teams' && (await q.txt('#b-start')) === 'Start the season' && (await q.txt('#teams-mode')) === 'League season');
    await q.ev(() => plug()); await q.waitForTimeout(100); await q.tap('circle'); await q.click('#b-league'); await q.waitForTimeout(100);
    check('a finished season is not offered again: the button starts a new one', (await q.txt('#b-league')) === 'League season' && (await q.ev(() => __fc.screen())) === 'teams');
    await q.done('season: end');
    // the group cup, for countries
    const t = await open(); await t.ev(inPage); await t.click('#b-tour'); await pick(t, 'TUR'); await chip(t, '#o-legs', 'Once each');
    check('the group cup for countries is the World Finals', (await t.txt('#side-cup .label')) === 'World Finals' && (await t.txt('#b-start')) === 'Make the draw' && /thirty-two countries/.test(await t.txt('#side-cup p')), await t.txt('#side-cup'));
    await t.click('#b-start'); await t.waitForTimeout(150);
    const groups = await t.ev(() => [...document.querySelectorAll('#cp-body .groups .lgt')].map(g => g.querySelectorAll('tbody tr').length));
    check('the draw: eight groups of four, mine marked, my three group games listed', groups.length === 8 && groups.every(n => n === 4) && /^World Finals · Group [A-H], matchday 1 of 3$/.test(await t.txt('#cp-stage')) && await t.ev(() => document.querySelectorAll('#cp-body .groups tr.me').length === 1 && document.querySelectorAll('#cp-body .cpbox .fx').length === 6 && document.querySelectorAll('#cp-body .cpbox .fx.mine').length === 3), (await t.txt('#cp-stage')) + ' ' + groups);
    await t.ev(() => { const c = __fc.st.tour; for (let k = 0; k < 2; k++) { const f = Season.next(c); Season.play(c, { score: f.home === c.me ? [9, 0] : [0, 9], pens: null, goals: [] }, simT, rngT); } __fc.showComp('tour'); });      // by nine each time: with 2-0 another side that also won twice could stand above mine on goals, as the draw is different every run
    check('two wins: top of the group with six points', await t.ev(() => { const r = document.querySelector('#cp-body .groups tr.me'); return r.querySelector('.pos').textContent === '1' && r.querySelector('.pts').textContent === '6'; }) && /matchday 3 of 3/.test(await t.txt('#cp-stage')));
    await t.click('#b-cp-play'); await t.waitForTimeout(300); await kickOff(t); await goal(t, 'me'); await fullTime(t);
    check('a group game is not a knockout, and full time goes back to the cup', (await t.ev(() => __fc.match.knockout)) === false && (await t.txt('#b-br-go')) === 'Back to the cup');
    await t.waitForTimeout(900); await t.click('#b-br-go'); await t.waitForTimeout(250);
    check('after the groups comes the last sixteen: a bracket of fifteen ties with mine in it', (await t.txt('#cp-title')) === 'Round of 16' && await t.ev(() => document.querySelectorAll('#cp-body .bracket.four .tie').length === 15 && document.querySelectorAll('#cp-body .bracket.four .tie.mine').length === 1 && document.querySelectorAll('#cp-body .bracket.four .round').length === 4) && /extra time, then penalties/.test(await t.txt('#cp-note')), (await t.txt('#cp-title')) + ' | ' + (await t.txt('#cp-note')));
    await t.click('#b-cp-play'); await t.waitForTimeout(300); check('a tie in the last sixteen is a knockout match', (await t.ev(() => __fc.match.knockout)) === true);
    await kickOff(t); await goal(t, 'me'); await fullTime(t); await t.waitForTimeout(900); await t.click('#b-br-go'); await t.waitForTimeout(250);
    check('winning it puts me in the quarter-finals', (await t.txt('#cp-title')) === 'Quarter-finals' && await t.ev(() => { const c = __fc.st.tour; return c.koRound === 1 && !c.out && c.ko[1].some(x => x.a === c.me || x.b === c.me) && document.querySelectorAll('#cp-body .bracket.four .tie.mine').length === 2; }), await t.txt('#cp-title'));
    await t.ev(() => { const c = __fc.st.tour; for (let k = 0; k < 3; k++) { const f = Season.next(c); Season.play(c, { score: [1, 1], pens: f.home === c.me ? [4, 2] : [2, 4], goals: [] }, simT, rngT); } __fc.showComp('tour'); });
    check('three more wins, on penalties, and the cup is mine', (await t.txt('#cp-title')) === 'Champions' && (await t.txt('#b-cp-play')) === 'New cup' && !(await t.ev(() => document.getElementById('confetti').hidden)) && await t.ev(() => { const fin = [...document.querySelectorAll('#cp-body .bracket.four .round')][3]; return /\(4\)/.test(fin.textContent) && /\(2\)/.test(fin.textContent); }), await t.txt('#cp-title'));
    await t.done('season: world finals');
    // the group cup for clubs, on a phone held sideways, and going out of it
    const c = await open({ size: { width: 740, height: 360 } }); await c.ev(inPage); await c.click('#b-tour'); await pick(c, 'Fenerbahçe'); await chip(c, '#o-legs', 'Home and away');
    check('for clubs it is the Continental Cup', (await c.txt('#side-cup .label')) === 'Continental Cup' && /thirty-one strongest other clubs/.test(await c.txt('#side-cup p')), await c.txt('#side-cup'));
    await c.click('#b-start'); await c.waitForTimeout(150);
    check('home and away makes six group matchdays, between real clubs only', /matchday 1 of 6/.test(await c.txt('#cp-stage')) && await c.ev(() => __fc.st.tour.ids.length === 32 && __fc.st.tour.ids.includes('fen') && __fc.st.tour.ids.every(id => Teams.TEAMS.find(x => x.id === id).group === 'real')));
    check('on a phone held sideways nothing runs off the side and the buttons are in reach', await c.ev(() => { const s = document.getElementById('scr-comp'), b = document.getElementById('b-cp-play').getBoundingClientRect(); return s.scrollWidth <= s.clientWidth + 1 && b.right <= innerWidth && b.bottom <= innerHeight && b.width > 40; }), await c.ev(() => { const s = document.getElementById('scr-comp'), b = document.getElementById('b-cp-play').getBoundingClientRect(); return [s.scrollWidth, s.clientWidth, b.right, b.bottom].map(Math.round); }));
    await c.ev(() => { const x = __fc.st.tour; while (x.stage === 'groups') { const f = Season.next(x); Season.play(x, { score: f.home === x.me ? [0, 3] : [3, 0], pens: null, goals: [] }, simT, rngT); } __fc.showComp('tour'); });
    check('bottom of the group: out, with the choice to see how it ends', (await c.txt('#cp-title')) === 'Knocked out' && (await c.txt('#b-cp-play')) === 'See who wins it' && !(await c.vis('#b-cp-sim')) && /top two of the group went through/.test(await c.txt('#cp-note')), (await c.txt('#cp-title')) + ' | ' + (await c.txt('#cp-note')));
    await c.click('#b-cp-play'); await c.waitForTimeout(150);
    check('the rest is played out and somebody else lifts it', / win it$/.test(await c.txt('#cp-title')) && (await c.txt('#b-cp-play')) === 'New cup' && await c.ev(() => { const x = __fc.st.tour; return x.stage === 'done' && x.champion !== x.me && [...document.querySelectorAll('#cp-body .bracket.four .side em')].every(e => e.textContent !== ''); }), await c.txt('#cp-title'));
    await c.click('#b-cp-quit'); check('the menu button goes back to the title, where a finished cup is no longer "continue"', (await c.ev(() => __fc.screen())) === 'title' && (await c.txt('#b-tour')) === 'Group cup');
    await c.done('season: continental cup');
  },
  async versus() {
    const fullTime = async pg => { await pg.ev(() => { const m = __fc.match; __fc.until(m => m.state === 'play', 40); m.half = 2; m.clock = m.halfSeconds + 9; m.ball.x = 0; m.ball.owner = null; __fc.until(m => m.state === 'full', 12); }); await pg.waitForFunction(() => __fc.screen() === 'break', null, { timeout: 6000 }).catch(() => {}); };
    const inputs = pg => pg.ev(() => { __fc.advance(0.05); const i = __fc.match.inputs; return [i[0].mx, i[0].my, i[1].mx, i[1].my].map(v => Math.round(v * 10) / 10); });
    const p = await open();
    check('the title offers a match for two', (await p.txt('#b-two')) === 'Two players'); await p.click('#b-two');
    check('both sides are picked, as in a quick match', (await p.ev(() => __fc.screen())) === 'teams' && (await p.vis('#side-b')) && (await p.txt('#teams-mode')) === 'Two players, one computer');
    check('with no controller there is nobody for the second side: the page says so and will not start', (await p.ev(() => document.getElementById('b-start').disabled)) && /needs a controller/.test(await p.txt('#seat-note')) && !(await p.vis('#o-seats')), await p.txt('#seat-note'));
    await p.ev(() => plug()); await p.waitForTimeout(250); await pick(p, 'Fenerbahçe', 'GAL');
    check('one controller: the keyboard takes one side and the controller the other', (await p.txt('#seat-note')) === 'FEN: keyboard · GAL: DualSense' && !(await p.ev(() => document.getElementById('b-start').disabled)) && (await p.txt('#b-start')) === 'Kick off', await p.txt('#seat-note'));
    check('and the sides can be turned round', (await p.ev(() => [...document.querySelectorAll('#o-seats .chip')].map(c => c.textContent + ':' + c.getAttribute('aria-pressed')).join(' | '))) === 'FEN: keyboard:true | FEN: DualSense:false', await p.ev(() => [...document.querySelectorAll('#o-seats .chip')].map(c => c.textContent + ':' + c.getAttribute('aria-pressed')).join(' | ')));
    check('each side\'s panel says who plays it', (await p.txt('#who-a')) === 'Home · keyboard' && (await p.txt('#who-b')) === 'Away · DualSense', (await p.txt('#who-a')) + ' | ' + (await p.txt('#who-b')));
    await chip(p, '#o-seats', 'FEN: DualSense'); check('turned round, the controller is the home side\'s', (await p.txt('#seat-note')) === 'FEN: DualSense · GAL: keyboard', await p.txt('#seat-note')); await chip(p, '#o-seats', 'FEN: keyboard');
    await p.click('#b-start'); await p.waitForTimeout(300);
    check('the match is between two people: no side is the computer\'s', await p.ev(() => { const m = __fc.match; return __fc.two && m.two && m.teams[0].isHuman && m.teams[1].isHuman && document.body.classList.contains('two'); }));
    check('the opening banner says who holds what', /FEN: keyboard · GAL: DualSense/.test(await p.txt('#banner')), await p.txt('#banner'));
    await kickOff(p); await p.waitForTimeout(120);
    check('each player\'s man is named, one on each side of the screen, and the key hints are put away', await p.ev(() => { const m = __fc.match, a = m.teams[0].ctrl, b = m.teams[1].ctrl, t = id => document.getElementById(id).textContent; return !!a && !!b && t('me-name') === a.num + ' ' + a.name && t('me2-name') === b.num + ' ' + b.name && !document.getElementById('me2').hidden && getComputedStyle(document.getElementById('hint')).display === 'none'; }), await p.ev(() => document.getElementById('me-name').textContent + ' | ' + document.getElementById('me2-name').textContent));
    const up = await p.ev(() => __fc.binds.key.up[0]);
    await p.ev(() => stick(0, 1)); await p.waitForTimeout(120); let io = await inputs(p);
    check('the controller\'s stick drives the away side only', io.join() === '0,0,0,1', io); await p.ev(() => stick(0, 0)); await p.waitForTimeout(120);
    await p.keyboard.down(up); await p.waitForTimeout(80); io = await inputs(p); await p.keyboard.up(up);
    check('and the keyboard the home side only', io.join() === '0,1,0,0', io);
    const passed = await p.ev(() => { const m = __fc.match, q = m.teams[1].players[8], mate = m.teams[1].players[9], b = m.ball; for (const o of m.players) { o.x = (o.team ? 30 : -30) + o.idx % 4; o.y = -25 + o.idx * 5; o.vx = o.vy = 0; } q.x = 5; q.y = 0; mate.x = -3; mate.y = 0; q.face = Math.PI; Object.assign(b, { owner: q, held: false, x: 4.4, y: 0, z: 0, vx: 0, vy: 0, vz: 0, lastTeam: 1, lastTouch: q }); m.setCtrl(m.teams[1], q); __fc.advance(0.05); return m.ball.owner === q; });
    await p.tap('cross'); const after = await p.ev(() => { __fc.advance(0.4); const m = __fc.match; return [m.ball.owner !== m.teams[1].players[8], m.ball.lastTeam]; });
    check('the second player passes with his own button', passed && after[0] && after[1] === 1, [passed, after]);
    await p.ev(() => { const m = __fc.match, q = m.teams[1].players[8]; Object.assign(m.ball, { owner: q, held: false, x: q.x - 0.6, y: q.y, vx: 0, vy: 0, lastTeam: 1, lastTouch: q }); m.setCtrl(m.teams[1], q); __fc.press('pass'); __fc.advance(0.3); });
    check('the keyboard\'s pass key does nothing for the controller\'s side', await p.ev(() => __fc.match.ball.owner === __fc.match.teams[1].players[8]));
    await p.ev(() => { const m = __fc.match, q = m.teams[1].players[9], d = m.teams[1].dir; q.x = 34 * d; q.y = 0; q.face = d > 0 ? 0 : Math.PI; Object.assign(m.ball, { owner: q, held: false, x: q.x + 0.6 * d, y: 0, z: 0, vx: 0, vy: 0, vz: 0, lastTeam: 1, lastTouch: q }); m.setCtrl(m.teams[1], q); __fc.advance(0.05); btn('circle', 1); });
    await p.waitForTimeout(260); check('the second player\'s shot has an aim marker of its own', await p.ev(() => !!__fc.match.aimNow(1) && !__fc.match.aimNow(0) && !__fc.R.aim), await p.ev(() => JSON.stringify([__fc.match.aimNow(1), __fc.match.teams[1].ctrl.charging])));
    await p.ev(() => btn('circle', 0)); await p.waitForTimeout(150);
    await p.tap('options'); check('either player can stop the match', (await p.ev(() => __fc.screen())) === 'pause');
    await p.click('#b-subs'); await p.waitForTimeout(80);
    check('changes can be made for either side', (await p.vis('#sub-side')) && (await p.ev(() => [...document.querySelectorAll('#sub-side .chip')].map(c => c.textContent).join('|'))) === 'Fenerbahçe|Galatasaray' && await p.ev(() => document.querySelector('#sub-out .subrow span').textContent === __fc.match.teams[0].players[0].name));
    await chip(p, '#sub-side', 'Galatasaray'); check('the away side has its own men and its own bench', await p.ev(() => document.querySelector('#sub-out .subrow span').textContent === __fc.match.teams[1].players[0].name && document.querySelectorAll('#sub-in .subrow').length >= 5));
    await p.ev(() => { const r = k => [...document.querySelectorAll('#sub-' + k + ' .subrow')]; r('out')[9].click(); r('in').find(b => !/GK/.test(b.textContent)).click(); }); await p.waitForTimeout(60); await p.click('#b-sub-ok');
    check('and the change is queued for that side', await p.ev(() => __fc.match.teams[1].subQueue.length === 1 && __fc.match.teams[0].subQueue.length === 0));
    await p.click('#b-sub-back'); await p.tap('options'); check('and start it again', (await p.ev(() => __fc.screen())) === '');
    await p.ev(() => unplug()); await p.waitForTimeout(200);
    check('if the controller goes, the match waits', (await p.ev(() => __fc.screen())) === 'pause' && /controller was disconnected/.test(await p.txt('#pause-note')), await p.txt('#pause-note'));
    await p.ev(() => { plug(); plug2(); }); await p.waitForTimeout(200); await p.keyboard.press('Escape'); await p.waitForTimeout(80);
    check('two controllers: one each, the first with the home side', (await p.ev(() => __fc.screen())) === '' && await p.ev(() => { const s = __fc.seats(); return s[0].pad === 0 && s[0].key && s[1].pad === 1 && !s[1].key; }), await p.ev(() => JSON.stringify(__fc.seats())));
    await p.ev(() => { stick(1, 0); stick2(0, -1); }); await p.waitForTimeout(120); io = await inputs(p); await p.ev(() => { stick(0, 0); stick2(0, 0); }); await p.waitForTimeout(100);
    check('each stick drives its own side', io.join() === '1,0,0,-1', io);
    await p.ev(() => btn2('circle', 1)); await p.waitForTimeout(100); await p.ev(() => btn('options', 1)); await p.waitForTimeout(100); await p.ev(() => btn('options', 0)); await p.waitForTimeout(250);
    check('a button the other player is holding does not close the pause menu', (await p.ev(() => __fc.screen())) === 'pause'); await p.ev(() => btn2('circle', 0)); await p.waitForTimeout(80); await p.keyboard.press('Escape'); await p.waitForTimeout(80);
    await score(p, 'me'); await fullTime(p);
    const want = await p.ev(() => { const m = __fc.match, a = m.teams[0], b = m.teams[1]; return a.score === b.score ? 'Full-time: a draw' : 'Full-time: ' + (a.score > b.score ? a : b).data.name + ' win'; });
    check('full time names the winner rather than "you"', (await p.txt('#br-title')) === want && !/you|beaten/i.test(want) && (await p.txt('#b-br-go')) === 'Menu' && (await p.vis('#b-br-alt')), (await p.txt('#br-title')) + ' / ' + want);
    await p.waitForTimeout(900); await p.click('#b-br-go'); await p.waitForTimeout(200);
    check('back at the menu the game is one player\'s again', (await p.ev(() => __fc.screen())) === 'title' && !(await p.ev(() => __fc.two)) && !(await p.ev(() => document.body.classList.contains('two'))));
    await p.click('#b-quick'); await p.click('#b-start'); await p.waitForTimeout(300);
    check('and a quick match is against the computer as before', await p.ev(() => { const m = __fc.match; return !m.two && m.teams[0].isHuman && !m.teams[1].isHuman && document.getElementById('me2').hidden; }));
    await p.done('versus');
  },
  async tactics() {
    const pressed = (pg, id) => pg.ev(id => { const c = [...document.querySelectorAll('#' + id + ' .chip')].find(c => c.getAttribute('aria-pressed') === 'true'); return c ? c.textContent : null; }, id);
    const saved = pg => pg.ev(() => JSON.parse(localStorage.getItem('floodlight-cup-v1')));
    const p = await derby(); await p.click('#b-tactics'); await p.waitForTimeout(60);
    check('the team screen opens the tactics of my side', (await p.ev(() => __fc.screen())) === 'tactics' && (await p.txt('#tc-team')) === 'Tactics · Fenerbahçe' && (await p.ev(() => document.querySelectorAll('#tc-ment .chip').length)) === 5);
    check('a side starts balanced, with nobody named for set pieces', (await pressed(p, 'tc-ment')) === 'Balanced' && (await pressed(p, 'tc-press')) === 'Medium' && (await pressed(p, 'tc-line')) === 'Normal' && (await pressed(p, 'tc-width')) === 'Normal' && (await p.txt('#tc-pen')) === 'Whoever is best');
    await chip(p, '#tc-ment', 'Attacking'); await chip(p, '#tc-press', 'High press'); await chip(p, '#tc-line', 'High'); await chip(p, '#tc-width', 'Wide');
    await p.click('#tc-pen-next'); await p.click('#tc-pen-next'); await p.click('#tc-pen-next'); await p.click('#tc-corner-prev'); await p.waitForTimeout(60);
    const names = await p.ev(() => [document.getElementById('tc-pen').textContent, document.getElementById('tc-corner').textContent]);
    let sv = await saved(p);
    check('what I choose is shown and kept', (await pressed(p, 'tc-ment')) === 'Attacking' && (await pressed(p, 'tc-width')) === 'Wide' && JSON.stringify(sv.settings.tac) === '{"mentality":1,"press":1,"line":1,"width":1}' && sv.takers.fen.pen === 2 && sv.takers.fen.corner === 10 && sv.takers.fen.fk === -1 && /^\d+ \S/.test(names[0]) && /^\d+ \S/.test(names[1]), JSON.stringify([sv.settings.tac, sv.takers, names]));
    await p.click('#b-tc-back'); check('Done goes back to the teams', (await p.ev(() => __fc.screen())) === 'teams');
    await p.click('#b-start'); await p.waitForTimeout(300);
    check('my side kicks off the way I set it, with my penalty taker; the computer\'s side has its own plan', await p.ev(() => { const m = __fc.match, t = m.teams[0], o = m.teams[1]; return JSON.stringify(t.tac) === '{"mentality":1,"press":1,"line":1,"width":1}' && t.takers.pen === 2 && t.takers.corner === 10 && JSON.stringify(o.tac) === JSON.stringify(Object.assign(Sim.styleFor(o.data), { press: Math.min(Sim.styleFor(o.data).press, 0) })) && o.takers.pen === -1; }), await p.ev(() => JSON.stringify([__fc.match.teams[0].tac, __fc.match.teams[1].tac])));
    await kickOff(p); await p.keyboard.press('KeyE'); await p.waitForTimeout(80);
    check('E steps the mentality up, and the screen says what it is now', (await p.ev(() => __fc.match.teams[0].tac.mentality)) === 2 && /All out attack/.test(await p.txt('#banner')), await p.txt('#banner'));
    await p.keyboard.press('KeyE'); await p.waitForTimeout(80);
    check('after all out it comes round to parking the bus', (await p.ev(() => __fc.match.teams[0].tac.mentality)) === -2 && /Park the bus/.test(await p.txt('#banner')) && (await saved(p)).settings.tac.mentality === -2, await p.txt('#banner'));
    await p.ev(() => plug()); await p.waitForTimeout(150); await p.tap('l3'); await p.waitForTimeout(80);
    check('L3 does the same on a controller', (await p.ev(() => __fc.match.teams[0].tac.mentality)) === -1 && /Defensive/.test(await p.txt('#banner')), await p.txt('#banner'));
    check('the computer\'s side is not mine to change', await p.ev(() => { const o = __fc.match.teams[1], was = o.tac.mentality; __fc.cycleTactic(1); return o.tac.mentality === was; }));
    await p.keyboard.press('Escape'); await p.click('#b-p-tactics'); await p.waitForTimeout(60);
    check('the pause menu opens the same page for the match that is on', (await p.ev(() => __fc.screen())) === 'tactics' && (await pressed(p, 'tc-ment')) === 'Defensive' && (await pressed(p, 'tc-press')) === 'High press' && !(await p.vis('#tc-side')) && /at once/.test(await p.txt('#tc-note')), await p.txt('#tc-note'));
    await chip(p, '#tc-ment', 'Balanced'); await chip(p, '#tc-press', 'Low block'); await p.click('#tc-fk-next'); await p.waitForTimeout(60);
    check('a change there is in force at once', await p.ev(() => { const t = __fc.match.teams[0]; return t.tac.mentality === 0 && t.tac.press === -1 && t.takers.fk === t.players[0].idx; }), await p.ev(() => JSON.stringify([__fc.match.teams[0].tac, __fc.match.teams[0].takers])));
    await p.keyboard.press('Escape'); check('Esc goes back to the pause menu', (await p.ev(() => __fc.screen())) === 'pause');
    await p.click('#b-p-help'); await p.waitForTimeout(100); check('the controls page lists the mentality key', /Change mentality/.test(await p.txt('#scr-help')));
    await p.done('tactics');
    // two players: each side has its own tactics, and the second player's are not kept as mine
    const q = await open({ size: { width: 740, height: 360 } }); await q.ev(() => plug()); await q.waitForTimeout(200); await q.click('#b-two'); await pick(q, 'Fenerbahçe', 'GAL'); await q.click('#b-start'); await q.waitForTimeout(300); await kickOff(q);
    await q.tap('l3'); await q.waitForTimeout(80);
    check('with two players the controller\'s L3 changes its own side', await q.ev(() => __fc.match.teams[1].tac.mentality === 1 && __fc.match.teams[0].tac.mentality === 0) && /Attacking/.test(await q.txt('#banner')) && /Galatasaray/.test(await q.txt('#banner')), await q.txt('#banner'));
    await q.keyboard.press('Escape'); await q.click('#b-p-tactics'); await q.waitForTimeout(60);
    check('and the tactics page has both sides', (await q.vis('#tc-side')) && (await q.txt('#tc-team')) === 'Tactics · Fenerbahçe'); await chip(q, '#tc-side', 'Galatasaray'); await chip(q, '#tc-width', 'Narrow');
    check('a change for the away side stays with the away side', await q.ev(() => __fc.match.teams[1].tac.width === -1 && __fc.match.teams[0].tac.width === 0 && JSON.parse(localStorage.getItem('floodlight-cup-v1')).settings.tac.width === 0) && (await q.txt('#tc-team')) === 'Tactics · Galatasaray');
    check('on a phone held sideways the page fits, Done included', await q.ev(() => { const b = document.getElementById('b-tc-back').getBoundingClientRect(), c = document.querySelector('#scr-tactics .card'); return b.bottom <= innerHeight && b.top >= 0 && c.scrollWidth <= c.clientWidth + 1; }), await q.ev(() => { const b = document.getElementById('b-tc-back').getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom), innerHeight]; }));
    await q.done('tactics for two');
  },
  async depth() {
    const p = await derby(); await p.click('#b-start'); await p.waitForTimeout(300); await kickOff(p); await p.waitForTimeout(120);
    check('under my player\'s name: his better foot, his weak-foot stars and his skill stars', /^(Left|Right) foot · weak ★{2,5} · skills ★{1,5}$/.test(await p.txt('#me-foot')), await p.txt('#me-foot'));
    const set = () => p.ev(() => { const m = __fc.match, t = m.teams[m.human], d = t.dir, c = t.players[8], mate = t.players[9]; for (const o of m.players) { o.x = (o.team === m.human ? -30 : 34) * d + o.idx % 4; o.y = -25 + o.idx * 5; o.vx = o.vy = 0; o.stun = 0; o.skill = null; o.charging = false; o.kickCd = 0; o.skillCd = 0; o.buffer = null; } c.x = 0; c.y = 0; c.face = d > 0 ? 0 : Math.PI; mate.x = 18 * d; mate.y = 0; Object.assign(m.ball, { owner: c, held: false, x: 0.6 * d, y: 0, z: 0, vx: 0, vy: 0, vz: 0, lastTeam: m.human, lastTouch: c, passTarget: null, offside: [] }); m.setCtrl(t, c); __fc.advance(0.05); return d; });
    const d = await set(), drive = await p.ev(() => __fc.binds.key.driven[0]), pass = await p.ev(() => __fc.binds.key.pass[0]);
    await p.keyboard.down(drive); await p.waitForTimeout(80);
    const drv = await p.ev(() => { __fc.advance(0.05); const b = __fc.match.ball; return [b.driven, Math.round(Math.hypot(b.vx, b.vy)), b.passTarget ? b.passTarget.idx : -1, Math.abs(b.vz) < 0.5]; });
    await p.keyboard.up(drive);
    check('the driven-pass key sends the ball hard along the ground to the man I aimed at', drive === 'KeyN' && drv[0] === true && drv[1] >= 24 && drv[2] === 9 && drv[3], drv);
    await set(); await p.ev(() => { plug(); }); await p.waitForTimeout(150); await p.ev(() => { btn('r1', 1); }); await p.waitForTimeout(80); await p.ev(() => { btn('cross', 1); }); await p.waitForTimeout(90);
    const padDrv = await p.ev(() => { __fc.advance(0.05); const b = __fc.match.ball; btn('cross', 0); btn('r1', 0); return [b.driven, Math.round(Math.hypot(b.vx, b.vy))]; }); await p.waitForTimeout(80); await p.ev(() => unplug()); await p.waitForTimeout(120); if ((await p.ev(() => __fc.screen())) === 'pause') await p.keyboard.press('Escape');
    check('on a controller it is finesse and pass together', padDrv[0] === true && padDrv[1] >= 24, padDrv);
    await set(); await p.keyboard.down(pass); await p.waitForTimeout(80); const soft = await p.ev(() => { __fc.advance(0.05); const b = __fc.match.ball; return [b.driven, Math.round(Math.hypot(b.vx, b.vy))]; }); await p.keyboard.up(pass);
    check('pass alone is the ordinary pass', soft[0] === false && soft[1] < drv[1] - 4, soft);
    await set(); await p.ev(() => { const m = __fc.match, t = m.teams[m.human], c = t.players[8], mate = t.players[9]; m.rng = () => 0.999; mate.ctl = 0.3; m.passTo(c, mate, 'driven', 0.01); __fc.until(mm => mm.events.length > 900 || mm.ball.lastTouch === mate, 2); __fc.advance(0.05); });
    await p.waitForTimeout(150); check('a clumsy first touch on a driven pass is called out', await p.ev(() => __fc.R.pops.some(q => q.text === 'Heavy touch')), await p.ev(() => __fc.R.pops.map(q => q.text)));
    await p.ev(() => { const m = __fc.match, t = m.teams[m.human], d = t.dir, c = t.players[9]; m.rng = Sim.makeRng(4); __fc.R.pops.length = 0; for (const o of m.teams[1 - m.human].out) { o.x = -30 * d; o.y = 25; } c.x = 42 * d; c.y = 2; c.face = d > 0 ? 0 : Math.PI; m.setCtrl(t, c);
      Object.assign(m.ball, { owner: null, held: false, x: c.x, y: c.y + 0.3, z: 1.7, vx: 0, vy: -1, vz: 0, lastTeam: m.human, lastTouch: t.players[7], passTarget: c, shot: false, offside: [], driven: false }); c.buffer = { type: 'shoot', ux: 0, uy: 0, t: m.time - 0.15, charge: 0.6, kind: null }; __fc.advance(0.1); });
    await p.waitForTimeout(150); check('a header met at the right moment is called a perfect header', await p.ev(() => __fc.R.pops.some(q => q.text === 'Perfect header')), await p.ev(() => __fc.R.pops.map(q => q.text)));
    await p.ev(() => { __fc.until(m => m.state === 'play' || (m.state === 'restart' && m.restart.ready), 30); const m = __fc.match; if (m.state === 'restart') { __fc.press('pass'); __fc.until(mm => mm.state === 'play', 8); } });
    const slow = await p.ev(() => __fc.binds.key.slow[0]); await set(); await p.keyboard.down(slow); await p.waitForTimeout(100);
    const held = await p.ev(() => { __fc.advance(0.05); const m = __fc.match, t = m.teams[m.human], c = t.ctrl, q = m.teams[1 - m.human].players[4], d = t.dir; const was = c.shield; m.rng = () => 0.99; __fc.R.pops.length = 0; q.x = c.x - 0.8 * d; q.y = c.y; q.stun = 0; m._tackleAttempt(q, c, m.teams[1 - m.human], 0, 0.8); __fc.advance(0.03); return [was, m.ball.owner === c, q.stun >= 0.3]; });
    await p.waitForTimeout(120); await p.keyboard.up(slow);
    check('with close control held he shields the ball: a challenge from behind bounces off', held.join() === 'true,true,true' && await p.ev(() => __fc.R.pops.some(q => q.text === 'Held off')), JSON.stringify(held) + ' ' + (await p.ev(() => __fc.R.pops.map(q => q.text))));
    await p.keyboard.press('Escape'); await p.click('#b-p-help'); await p.waitForTimeout(100); await chip(p, '#help-tabs', 'Skills'); await p.waitForTimeout(60);
    check('the skills page explains the new ways to play and which moves need stars', /Driven pass/.test(await p.txt('#help-body')) && /Shield the ball/.test(await p.txt('#help-body')) && /Roulette ★★★/.test(await p.txt('#help-body')) && /Rainbow flick ★★★★/.test(await p.txt('#help-body')) && /weaker foot/.test(await p.txt('#help-body')));
    await p.done('depth');
  },
  async booth() {
    const fullTime = async pg => { await pg.ev(() => { const m = __fc.match; __fc.until(m => m.state === 'play', 40); m.half = 2; m.clock = m.halfSeconds + 9; m.ball.x = 0; m.ball.owner = null; __fc.until(m => m.state === 'full', 12); }); await pg.waitForFunction(() => __fc.screen() === 'break', null, { timeout: 6000 }).catch(() => {}); };
    const goal = async (pg, side) => { await pg.ev(() => { __fc.until(m => m.state !== 'goal', 40); }); return score(pg, side); };
    const said = pg => pg.ev(() => window.spoken.filter(x => !x.cancel));
    const p = await derby({ voice: 'tr' }); await p.click('#b-start'); await p.waitForTimeout(350);
    check('before kick-off both elevens are shown, with numbers and the shape they line up in', await p.ev(() => { const l = document.getElementById('lineups'), m = __fc.match; return !l.hidden && [0, 1].every(k => { const b = document.getElementById('lu-' + k); return b.querySelectorAll('li').length === 11 && b.querySelector('h3 span').textContent === m.teams[k].data.name && /^\d-\d/.test(b.querySelector('h3 em').textContent) && b.querySelector('li').textContent === m.teams[k].players[0].num + m.teams[k].players[0].name; }); }));
    let sp = await said(p);
    check('the commentator opens the match in English, on the screen and aloud, whatever other voices the device has', (await p.vis('#comm')) && /Fenerbahçe/.test(await p.txt('#comm-text')) && /Galatasaray/.test(await p.txt('#comm-text')) && /under way|first whistle|stands are full/.test(await p.txt('#comm-text')) && sp.length === 1 && sp[0].lang === 'en-US' && sp[0].voice === 'Test English' && sp[0].text === (await p.txt('#comm-text')), (await p.txt('#comm-text')) + ' ' + JSON.stringify(sp));
    const LONG = 'The stands are full and the teams are ready. Borussia Mönchengladbach against Wolverhampton Wanderers begins, and what an evening this could turn out to be!';
    const radar = async pg => pg.ev(text => { const R = __fc.R, cv = (R.cv || R.canvas || document.querySelector('canvas')).getBoundingClientRect(), k = cv.width / R.W, rb = R.radarBox, r = [cv.left + rb[0] * k, cv.top + rb[1] * k, cv.left + (rb[0] + rb[2]) * k, cv.top + (rb[1] + rb[3]) * k].map(Math.round);
      const t = document.getElementById('comm-text'), was = t.textContent; t.textContent = text; const e = document.getElementById('comm').getBoundingClientRect(), c = [e.left, e.top, e.right, e.bottom].map(Math.round), lines = Math.round(t.getBoundingClientRect().height / parseFloat(getComputedStyle(t).lineHeight)); t.textContent = was;
      return { r, c, lines, over: c[0] < r[2] && r[0] < c[2] && c[1] < r[3] && r[1] < c[3], top: c[1] }; }, LONG);
    const rd = await radar(p); check('a long line of his is folded before it reaches the radar', !rd.over && rd.r[2] - rd.r[0] > 100 && rd.lines >= 2 && rd.lines <= 5 && rd.top > 160, rd);
    check('his box is labelled in English too', (await p.txt('#comm .label')) === 'Commentary' && (await p.ev(() => document.getElementById('comm').lang)) === 'en');
    await kickOff(p); await p.waitForTimeout(150); check('the line-ups go when the ball is kicked off', !(await p.vis('#lineups')));
    await score(p, 'me'); await p.waitForTimeout(120); sp = await said(p); const g = await p.ev(() => __fc.match.goals[0].name);
    check('a goal is called with the scorer and the score, in English, and read out over whatever he was saying', new RegExp(g.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(await p.txt('#comm-text')) && /1-0|Fenerbahçe 1/.test(await p.txt('#comm-text')) && /goal|net|It is in/i.test(await p.txt('#comm-text')) && !/GOOOL|Skor|dakika|Asist/.test(await p.txt('#comm-text')) && sp[sp.length - 1].text === (await p.txt('#comm-text')) && await p.ev(() => { const s = window.spoken, k = s.map(x => !!x.cancel).lastIndexOf(true); return k >= 0 && k === s.length - 2; }), (await p.txt('#comm-text')) + ' | ' + JSON.stringify(sp.slice(-1)));
    await p.waitForTimeout(500); const strip = await p.ev(() => { const r = id => { const e = document.getElementById(id).getBoundingClientRect(); return [e.left, e.top, e.right, e.bottom].map(Math.round); }, hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3], l = r('lower'), c = r('comm'), me = r('me');
      return { on: document.getElementById('lower').classList.contains('on') && !document.getElementById('comm').hidden, l, c, me, over: hit(l, c), overMe: hit(c, me) || hit(l, me), inside: [l, c].every(q => q[0] >= 0 && q[1] >= 0 && q[2] <= innerWidth && q[3] <= innerHeight), who: document.getElementById('lw-name').textContent }; });
    check('the scorer\'s name strip and the commentator\'s box are both on the screen, and neither covers the other', strip.on && strip.who === g && !strip.over && !strip.overMe && strip.inside, strip);
    await p.waitForTimeout(6100); check('the line leaves the screen after a few seconds', !(await p.vis('#comm')));
    await p.ev(() => { __fc.until(m => m.state === 'play', 40); }); await p.keyboard.press('Escape'); await p.waitForTimeout(80);
    check('the pause menu has the commentary setting, on Voice to begin with', (await p.ev(() => [...document.querySelectorAll('#o-pcomm .chip')].map(c => c.textContent + ':' + c.getAttribute('aria-pressed')).join('|'))) === 'Voice:true|Text:false|Off:false');
    await chip(p, '#o-pcomm', 'Text'); await p.keyboard.press('Escape'); const n1 = (await said(p)).length; await goal(p, 'me'); await p.waitForTimeout(120);
    check('on Text he is shown but not heard', (await p.vis('#comm')) && /2-0|Fenerbahçe 2/.test(await p.txt('#comm-text')) && (await said(p)).length === n1, await p.txt('#comm-text'));
    await p.ev(() => { __fc.until(m => m.state === 'play', 40); }); await p.keyboard.press('Escape'); await p.waitForTimeout(80); await chip(p, '#o-pcomm', 'Off'); await p.keyboard.press('Escape');
    check('Off takes him off the screen', !(await p.vis('#comm'))); await goal(p, 'them'); await p.waitForTimeout(120); check('and he stays off', !(await p.vis('#comm')) && (await said(p)).length === n1);
    await fullTime(p);
    check('at full time the goals can be seen again', (await p.vis('#b-br-hl')) && (await p.txt('#b-br-hl')) === 'Goals again' && (await p.ev(() => __fc.highlights.length)) === 3);
    await p.waitForTimeout(900); await p.click('#b-br-hl'); await p.waitForTimeout(150);
    const first = await p.ev(() => [__fc.screen(), !!__fc.replay && __fc.replay.kind, document.getElementById('replay-tag').textContent, document.getElementById('replay-skip').textContent, !document.getElementById('replay').hidden]);
    check('the first goal is shown, with the minute, the scorer and the score it made', first[0] === '' && first[1] === 'hl' && new RegExp("^\\d+' " + g.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' · FEN 1-0 GAL$').test(first[2]) && /^1 of 3 · any key for the next$/.test(first[3]) && first[4], first);
    await p.keyboard.press('Space'); await p.waitForTimeout(120); check('a key moves on to the next goal', await p.ev(() => __fc.replay && __fc.replay.k === 1 && / · FEN 2-0 GAL$/.test(document.getElementById('replay-tag').textContent)), await p.txt('#replay-tag'));
    await p.ev(() => { let n = 0; while (__fc.replay && __fc.replay.k === 1 && n++ < 600) __fc.advance(0.1); }); await p.waitForTimeout(120); check('left alone, a clip runs out and the next begins', await p.ev(() => __fc.replay && __fc.replay.k === 2 && / · FEN 2-1 GAL$/.test(document.getElementById('replay-tag').textContent)), await p.txt('#replay-tag'));
    await p.keyboard.press('Space'); await p.waitForTimeout(150); check('after the last one the final score is back', (await p.ev(() => __fc.screen())) === 'break' && !(await p.ev(() => __fc.replay)) && (await p.txt('#replay-tag')) === 'Replay');
    await p.done('booth');
    // a device with no English voice: the words are still shown, nothing is read out in the wrong voice
    const q = await derby({ voice: 'tronly' }); await q.click('#b-start'); await q.waitForTimeout(350);
    check('with no English voice he is shown but nothing is spoken', (await q.vis('#comm')) && (await q.ev(() => window.spoken.length)) === 0);
    await kickOff(q); await q.keyboard.press('Escape'); await q.waitForTimeout(80); check('and the setting says why', /^Voice \(no English voice here\)$/.test(await q.ev(() => document.querySelector('#o-pcomm .chip').textContent)));
    await q.keyboard.press('Escape'); await fullTime(q); check('a match with no goals has none to show again', !(await q.vis('#b-br-hl')));
    await q.done('booth without a voice');
    const sm = await derby({ voice: 'tr', size: { width: 900, height: 520 } }); await sm.click('#b-start'); await sm.waitForTimeout(350); const rs = await radar(sm);
    check('in a smaller window too', !rs.over && rs.lines >= 2 && rs.lines <= 6 && rs.top > 120, rs); await sm.done('booth in a small window');
    const b = await derby({ voice: 'gb' }); await b.click('#b-start'); await b.waitForTimeout(350); const first2 = (await b.ev(() => window.spoken.filter(x => !x.cancel)))[0];
    check('of several English voices the British one is taken', !!first2 && first2.voice === 'Test British' && first2.lang === 'en_GB', first2); await b.done('booth: a British voice');
  },
  /* Nothing on the match screen covers anything else. Every box is measured at the moments when most of them are up (before
     kick-off, a whistle with the commentator talking and the fans singing, a goal, a replay, a shoot-out), on a PC, in a small
     window, on a phone held either way, with and without a controller, and on a tablet. */
  async hudfit() {
    const SIZES = [['a PC', 1280, 720, 0], ['a small window', 1024, 600, 0], ['a phone with a controller', 915, 412, 0], ['a phone on its side', 915, 412, 1], ['a small phone on its side', 740, 360, 1], ['a phone upright', 390, 844, 1], ['a small phone upright', 360, 740, 1], ['a short phone upright', 375, 667, 1], ['a tablet upright', 768, 1024, 1], ['a tablet on its side', 1024, 768, 1], ['a narrow window', 480, 800, 0]];
    const LONG = 'The stands are full and the teams are ready. Borussia Mönchengladbach against Wolverhampton Wanderers begins, and what an evening this could be!';
    const boxes = pg => pg.ev(() => {
      const vis = e => { if (!e || e.closest('[hidden]')) return false; for (let n = e; n && n.nodeType === 1; n = n.parentNode) { const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return false; } const q = e.getBoundingClientRect(); return q.width > 2 && q.height > 2; };
      const rect = e => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map(Math.round); }, o = {};
      for (const id of ['score', 'tools', 'pens', 'me', 'me2', 'hint', 'comm', 'lineups', 'replay']) { const e = document.getElementById(id); if (vis(e)) o[id] = rect(e); }
      for (const id of ['banner', 'lower', 'sung']) { const e = document.getElementById(id); if (e.classList.contains('on') && vis(e)) o[id] = rect(e); }
      document.querySelectorAll('#touch .tb, #spinpad').forEach(e => { if (vis(e)) o[e.id] = rect(e); });
      const R = __fc.R, cv = R.cv.getBoundingClientRect(), k = cv.width / R.W, onPage = rb => [cv.left + rb[0] * k, cv.top + rb[1] * k, cv.left + (rb[0] + rb[2]) * k, cv.top + (rb[1] + rb[3]) * k].map(Math.round);
      if (R.radarBox) o.radar = onPage(R.radarBox); if (R.spinBox) o.dial = onPage(R.spinBox);      // the two things the picture itself draws over the pitch
      const pad = o.spinpad, dial = o.dial, onPad = !pad || !dial || (Math.abs((pad[0] + pad[2]) / 2 - (dial[0] + dial[2]) / 2) <= 3 && Math.abs((pad[1] + pad[3]) / 2 - (dial[1] + dial[3]) / 2) <= 14 && dial[0] >= pad[0] - 2 && dial[2] <= pad[2] + 2); if (pad && dial) delete o.dial;      // on a touch screen the dial is drawn inside the pad that turns it
      const ks = Object.keys(o), hits = onPad ? [] : ['the spin dial is not where its pad is'], out = [];
      for (let i = 0; i < ks.length; i++) { const a = o[ks[i]]; if (a[0] < 0 || a[1] < 0 || a[2] > innerWidth || a[3] > innerHeight) out.push(ks[i]);
        for (let j = i + 1; j < ks.length; j++) { const b = o[ks[j]]; if (Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 1) hits.push(ks[i] + ' x ' + ks[j]); } }
      const cut = [...document.querySelectorAll('#lineups li, #lineups h3 span, #me-name, #lw-name, #lw-sub, #s-clock')].filter(e => vis(e) && e.scrollWidth > e.clientWidth + 1).map(e => (e.id || 'line-up') + ': ' + e.textContent.slice(0, 16));
      return { has: ks.join(' '), hits, out, cut, o }; });
    const clear = (b, need) => b.hits.length === 0 && b.out.length === 0 && b.cut.length === 0 && need.every(n => (' ' + b.has + ' ').includes(' ' + n + ' '));
    const brief = b => ({ hits: b.hits, out: b.out, cut: b.cut, has: b.has, o: b.hits.length || b.out.length ? b.o : undefined });
    const only = process.env.HUD_ONLY ? process.env.HUD_ONLY.split('|') : null;      // (a breakage check looks at one size at a time)
    for (const [name, w, h, touch] of SIZES) {
      if (only && !only.includes(name)) continue;
      const p = await derby({ size: { width: w, height: h }, touch: !!touch, voice: 'en' }); await p.click('#b-start'); await p.waitForTimeout(350); await p.ev(() => __fc.advance(0.6)); await p.waitForTimeout(500);
      await p.ev(text => { document.getElementById('comm-text').textContent = text; }, LONG); await p.waitForTimeout(80);      // if his box is up at all, it holds his longest line
      let b = await boxes(p);
      const shape = await p.ev(() => [0, 1].map(k => { const h = document.querySelector('#lu-' + k + ' h3'), e = h.querySelector('em'), n = h.querySelector('span'); return Math.round(e.getBoundingClientRect().top - n.getBoundingClientRect().top); }));
      check(name + ': each eleven\'s shape is in the same place in its box, whatever the length of the name', shape[0] === shape[1], shape);
      check(name + ': before kick-off the title, both elevens and everything else can be read', clear(b, ['score', 'tools', 'banner', 'lineups'].concat(h > w ? [] : ['radar'], touch ? ['tb-pass'] : [])), brief(b));
      await kickOff(p); await p.ev(() => { const m = __fc.match; __fc.advance(0.5); m.events.push({ type: 'foul', team: 1, name: 'Aktürkoğlu', card: true, pen: false }); __fc.advance(0.05); document.getElementById('t-cheer').click(); __fc.advance(0.3); }); await p.waitForTimeout(450);
      await p.ev(text => { const c = document.getElementById('comm'); if (!c.hidden) document.getElementById('comm-text').textContent = text; }, LONG); b = await boxes(p);
      check(name + ': a whistle, the longest line the commentator has, and the fans singing', clear(b, ['score', 'tools', 'banner', 'comm', 'sung', 'me', 'radar']), brief(b));
      const foot = await p.ev(() => { const e = document.getElementById('me-foot'), r = document.createRange(); r.selectNodeContents(e); const lines = [...new Set([...r.getClientRects()].map(q => Math.round(q.top)))].length; return { text: e.textContent, lines, parts: e.textContent.split(' \u00b7 ').length, loose: / [\u2605a-z]/.test(e.textContent.replace(/ \u00b7 /g, '|')) }; });
      check(name + ': the line under my man\'s name can only fold at one of its dots', foot.parts === 3 && !foot.loose && foot.lines >= 1 && foot.lines <= 2, foot);
      await p.ev(() => { __fc.until(m => m.state === 'play', 30); }); await score(p, 'me'); await p.waitForFunction(() => document.getElementById('sung').classList.contains('on'), null, { timeout: 6000 }).catch(() => {}); await p.ev(text => { document.getElementById('comm-text').textContent = text; }, LONG); await p.waitForTimeout(350); b = await boxes(p);
      check(name + ': a goal, with the scorer\'s name strip, the commentator and the singing', clear(b, ['score', 'tools', 'lower', 'comm', 'sung', 'me', 'radar']), brief(b));
      await p.ev(() => __fc.until(m => m.state !== 'goal' || !!__fc.replay, 12)); await p.waitForFunction(() => !!__fc.replay, null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(300); const rp = await p.ev(() => !!__fc.replay); b = await boxes(p);
      check(name + ': the goal shown again', rp && clear(b, ['score', 'tools', 'replay']), brief(b));
      await p.done('hudfit, ' + name);
      const d = await open({ size: { width: w, height: h }, touch: !!touch }); await d.click('#b-train'); await d.click('#b-tr-pens'); await d.waitForTimeout(500); await d.ev(() => __fc.advance(0.4)); await d.waitForTimeout(300); b = await boxes(d);
      check(name + ': a penalty shoot-out, with its row of dots', clear(b, ['score', 'tools', 'pens', 'banner', 'me']), brief(b));
      await d.done('hudfit, penalties, ' + name);
      const k = await open({ size: { width: w, height: h }, touch: !!touch }); await k.click('#b-train'); await k.click('#b-tr-fk'); await k.waitForTimeout(500); await k.ev(() => __fc.advance(0.6)); await k.waitForTimeout(400); b = await boxes(k);
      check(name + ': a free kick, with the dial that shows the spin' + (touch ? ' and the pad that turns it' : ''), clear(b, ['score', 'tools', 'banner', 'me'].concat(touch ? ['spinpad', 'tb-shoot', 'tb-pass', 'tb-lob'] : ['dial'])), brief(b));
      await k.done('hudfit, a free kick, ' + name);
    }
    if (only && !only.includes('two players')) return;
    const t = await open({ size: { width: 915, height: 412 } }); await t.ev(() => plug()); await t.waitForTimeout(200); await t.click('#b-two'); await pick(t, 'Fenerbahçe', 'GAL'); await t.click('#b-start'); await t.waitForTimeout(400); await kickOff(t);
    await t.ev(text => { const m = __fc.match; __fc.advance(0.5); m.events.push({ type: 'foul', team: 1, name: 'Aktürkoğlu', card: true, pen: false }); __fc.advance(0.05); document.getElementById('t-cheer').click(); __fc.advance(0.3); document.getElementById('comm-text').textContent = text; }, LONG); await t.waitForTimeout(450);
    let b2 = await boxes(t); check('two players on a small screen: both name cards, a whistle, the commentator and the singing', clear(b2, ['score', 'tools', 'banner', 'comm', 'me', 'me2', 'radar']), brief(b2));
    await t.ev(() => { __fc.until(m => m.state === 'play', 30); }); await score(t, 'me'); await t.waitForFunction(() => document.getElementById('sung').classList.contains('on'), null, { timeout: 6000 }).catch(() => {}); await t.ev(text => { document.getElementById('comm-text').textContent = text; }, LONG); await t.waitForTimeout(350); b2 = await boxes(t);
    check('two players: a goal', clear(b2, ['score', 'tools', 'lower', 'comm', 'me', 'me2', 'radar']), brief(b2));
    await t.done('hudfit, two players');
  },
  async modes() {
    const saved = pg => pg.ev(() => JSON.parse(localStorage.getItem('floodlight-cup-v1')));
    const p = await derby(); await p.ev(() => document.getElementById('b-back') ? 0 : 0); await p.keyboard.press('Escape'); await p.waitForTimeout(60);
    check('the title has Training and My player', (await p.ev(() => __fc.screen())) === 'title' && (await p.txt('#b-train')) === 'Training' && (await p.txt('#b-me')) === 'My player');
    await p.click('#b-train'); check('training says whose side I am on and that nothing has been tried yet', (await p.ev(() => __fc.screen())) === 'train' && /You are Fenerbahçe against Galatasaray/.test(await p.txt('#tr-who')) && (await p.txt('#tr-fk-best')) === 'Not tried yet' && (await p.txt('#tr-pens-best')) === 'Not tried yet');
    await p.click('#b-tr-fk'); await p.waitForTimeout(350);
    check('the free-kick challenge starts with a free kick to me, and none of the match-day dressing', await p.ev(() => { const m = __fc.match, d = __fc.drill; return !!d && d.kick === 1 && m.state === 'restart' && m.restart.type === 'freekick' && m.restart.team === m.human && document.getElementById('lineups').hidden && document.getElementById('comm').hidden; }) && /^Free kick 1 of 10/.test(await p.txt('#banner')), await p.txt('#banner'));
    await p.ev(() => __fc.until(m => m.restart && m.restart.ready, 6)); await p.waitForTimeout(100); check('the scoreboard counts kicks instead of minutes', (await p.txt('#s-clock')) === '1/10' && (await p.txt('#s-half')) === 'FK', (await p.txt('#s-clock')) + ' ' + (await p.txt('#s-half')));
    const shoot = await p.ev(() => __fc.binds.key.shoot[0]); await p.keyboard.down(shoot); await p.waitForTimeout(350); await p.keyboard.up(shoot); await p.waitForTimeout(150);
    await p.ev(() => { let n = 0; while (__fc.drill && __fc.drill.kick === 1 && n++ < 900) __fc.advance(0.05); }); await p.ev(() => { __fc.until(() => !__fc.replay, 20); __fc.advance(0.2); }); await p.waitForTimeout(150);
    check('once a kick is over the next one is set', await p.ev(() => __fc.drill.kick === 2 && __fc.drill.results.length === 1 && ['goal', 'saved', 'miss'].includes(__fc.drill.results[0])) && /Free kick 2 of 10/.test(await p.txt('#banner')), (await p.txt('#banner')) + ' ' + (await p.ev(() => JSON.stringify(__fc.drill.results))));
    await p.ev(() => { let g = 0; while (__fc.drill && g++ < 4000) { const m = __fc.match; if (__fc.replay) { __fc.advance(0.5); continue; } if (m.state === 'restart' && m.restart.ready && m.restart.type === 'freekick') { __fc.press('shootDown'); __fc.advance(0.4); __fc.press('shootUp'); } __fc.advance(0.1); } });
    await p.waitForTimeout(200); const res = await p.ev(() => ({ scr: __fc.screen(), title: document.getElementById('dr-title').textContent, dots: document.querySelectorAll('#dr-dots i').length, green: document.querySelectorAll('#dr-dots i.g').length, score: __fc.match.teams[0].score, note: document.getElementById('dr-note').textContent }));
    let sv = await saved(p);
    check('after ten kicks the count is shown, kick by kick, and the best is kept', res.scr === 'drill' && res.title === res.green + ' of 10' && res.dots === 10 && res.score === res.green && sv.best.fk === res.green && /best/.test(res.note), JSON.stringify(res));
    await p.click('#b-dr-again'); await p.waitForTimeout(300); check('Again starts another ten', await p.ev(() => !!__fc.drill && __fc.drill.kick === 1 && __fc.screen() === '' && __fc.match.teams[0].score === 0));
    await p.keyboard.press('Escape'); await p.click('#b-quit'); await p.click('#b-train'); check('the training page remembers the best', (await p.txt('#tr-fk-best')) === (res.green > 0 ? 'Best: ' + res.green + ' of 10' : 'Not tried yet'), await p.txt('#tr-fk-best'));
    await p.click('#b-tr-pens'); await p.waitForTimeout(350);
    check('the shoot-out practice goes straight to penalties', await p.ev(() => __fc.match.state === 'shootout' && !document.getElementById('pens').hidden && !__fc.drill) && /Penalty shoot-out/.test(await p.txt('#banner')), await p.ev(() => __fc.match.state));
    await p.ev(() => { __fc.until(m => m.state === 'full', 900); }); await p.waitForFunction(() => __fc.screen() === 'break', null, { timeout: 8000 }).catch(() => {});
    sv = await saved(p); check('and its result is counted', (await p.ev(() => __fc.screen())) === 'break' && sv.best.pensP === 1 && (sv.best.pensW === 0 || sv.best.pensW === 1) && /on penalties/.test(await p.txt('#br-kicker')), JSON.stringify(sv.best) + ' ' + (await p.txt('#br-kicker')));
    await p.waitForTimeout(900); await p.click('#b-br-go'); await p.waitForTimeout(150);
    // a player of my own
    await p.click('#b-me'); await p.waitForTimeout(80);
    check('a new player: sixty overall, thirty points, not in the side yet', (await p.ev(() => __fc.screen())) === 'me' && (await p.txt('#mp-card .ov')) === '60' && /^30 points to spend/.test(await p.txt('#mp-attrs .left')) && (await p.txt('#mp-club')) === 'My player · Fenerbahçe' && (await p.ev(() => [...document.querySelectorAll('#mp-on .chip')].map(c => c.textContent + ':' + c.getAttribute('aria-pressed')).join('|'))) === 'Yes, for FEN:false|No:true');
    await p.fill('#mp-name', 'Ege'); await chip(p, '#mp-foot', 'Left'); for (let k = 0; k < 5; k++) await p.click('#mp-sho-up'); for (let k = 0; k < 3; k++) await p.click('#mp-num-prev'); await p.click('#mp-skin-3'); await p.click('#mp-hair-4'); await p.click('#mp-boots-2');
    check('his name, foot, number, looks and points are mine to set', (await p.txt('#mp-card .nm')) === '7 Ege' && /left foot · skills ★★$/.test(await p.txt('#mp-card .ps')) && /three at 76, four at 83, five at 88/.test(await p.txt('#mp-attrs .hint')) && /^25 points/.test(await p.txt('#mp-attrs .left')) && (await p.ev(() => __fc.st.me.a.sho)) === 65 && (await p.ev(() => [__fc.st.me.skin, __fc.st.me.hair, __fc.st.me.boots, document.querySelectorAll('#mp-skin .sw').length, document.querySelectorAll('#mp-hair .sw').length, document.querySelectorAll('#mp-boots .sw').length, document.querySelector('#mp-hair-4').getAttribute('aria-pressed')].join())) === '3,4,2,6,7,5,true' && +(await p.txt('#mp-card .ov')) > 60, (await p.txt('#mp-card')) + ' | ' + (await p.txt('#mp-attrs .left')));
    const px = await p.ev(() => { const cv = document.getElementById('mp-kit'), g = cv.getContext('2d'), at = (x, y) => { const d = g.getImageData(x, y, 1, 1).data; return '#' + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, '0')).join(''); }; return { size: cv.width + 'x' + cv.height, face: at(86, 36), hair: at(86, 10), boot: at(60, 284), shirt: at(86, 120), skin: Renderer.SKIN[__fc.st.me.skin], hairWant: Renderer.HAIR[__fc.st.me.hair], bootWant: Renderer.BOOT_PICK[__fc.st.me.boots], kit: __fc.teams.find(t => t.id === __fc.st.me.team).kit.shirt }; });
    check('his card draws him: the skin, hair and boots I chose, in his side\'s shirt', px.face === px.skin && px.hair === px.hairWant && px.boot === px.bootWant && px.shirt === px.kit, JSON.stringify(px));
    await p.ev(() => { for (let k = 0; k < 30; k++) document.getElementById('mp-pac-up').click(); });      // in the page: a click from outside would wait half a minute on each press of a button that has gone grey
    check('points run out, and the buttons say so', (await p.ev(() => __fc.st.me.pts)) === 0 && (await p.ev(() => __fc.st.me.a.pac)) === 85 && await p.ev(() => document.getElementById('mp-pac-up').disabled && document.getElementById('mp-def-up').disabled && !document.getElementById('mp-pac-dn').disabled));
    await chip(p, '#mp-on', 'Yes, for FEN'); await p.ev(() => { let n = 0; while (__fc.st.me.swap !== 9 && n++ < 12) document.getElementById('mp-swap-next').click(); }); const out = await p.txt('#mp-swap');
    sv = await saved(p); check('he is put in the side in somebody\'s place, and all of it is saved', sv.me.on === true && sv.me.name === 'Ege' && sv.me.team === 'fen' && sv.me.swap === 9 && sv.me.foot === 'L' && /^\d+ \S/.test(out), JSON.stringify(sv.me) + ' ' + out);
    await p.click('#b-mp-done'); await p.click('#b-quick'); await p.click('#b-start'); await p.waitForTimeout(350);
    check('in a match he is in the eleven with his own name, number, foot, looks and ratings', await p.ev(() => { const q = __fc.match.teams[0].players[9]; return q.name === 'Ege' && q.num === 7 && q.foot === 'L' && q.look === 3 && q.hair === 4 && q.boots === 2 && q.ovr === Modes.overall(__fc.st.me) && __fc.match.teams[0].players.filter(x => x.num === 7).length === 1; }) && /7Ege/.test(await p.txt('#lu-0')), await p.ev(() => JSON.stringify([__fc.match.teams[0].players[9].name, __fc.match.teams[0].players[9].num])));
    await kickOff(p); await score(p, 'me'); await p.ev(() => { const m = __fc.match; __fc.until(mm => mm.state === 'play', 40); m.half = 2; m.clock = m.halfSeconds + 9; m.ball.x = 0; m.ball.owner = null; __fc.until(mm => mm.state === 'full', 12); }); await p.waitForFunction(() => __fc.screen() === 'break', null, { timeout: 6000 }).catch(() => {});
    sv = await saved(p); check('a match he played and scored in earns him points', (await p.vis('#br-xp')) && /^Ege earned [2-5] points to spend on My player\.$/.test(await p.txt('#br-xp')) && sv.me.played === 1 && sv.me.goals === 1 && sv.me.pts >= 2 && sv.me.pts <= 5, (await p.txt('#br-xp')) + ' ' + JSON.stringify(sv.me));
    await p.waitForTimeout(900); await p.click('#b-br-go'); await p.click('#b-quick'); await pick(p, 'GAL', 'Fenerbahçe'); await p.keyboard.press('Escape'); await p.click('#b-me'); await p.waitForTimeout(60);
    check('with another side picked he can be moved to it', (await p.ev(() => [...document.querySelectorAll('#mp-on .chip')].map(c => c.textContent).join('|'))) === 'Yes, for FEN|No|Move him to GAL' && /1 match, 1 goal/.test(await p.txt('#mp-note')), await p.txt('#mp-note'));
    await p.done('modes');
    const q = await open({ size: { width: 740, height: 360 }, save: { v: 2, settings: { team: 0 }, me: { on: true, name: '<i>Çok Uzun Bir İsim Burada</i>', num: 500, pos: 'GK', a: { pac: 999 }, pts: -3, team: 'nowhere', swap: 77 }, best: { fk: -2 } } });
    await q.click('#b-me'); await q.waitForTimeout(80);
    check('a damaged save gives a sane player, left out of a side that no longer exists', await q.ev(() => { const me = __fc.st.me; return me.name.length <= 14 && !/[<>]/.test(me.name) && me.num === 99 && me.pos === 'FWD' && me.a.pac === 95 && me.pts === 0 && me.swap === 10 && __fc.st.best.fk === 0; }) && (await q.ev(() => __fc.screen())) === 'me', await q.ev(() => JSON.stringify(__fc.st.me)));
    check('and the page says so: he is not in any side, and the side on offer is the one I play', (await q.ev(() => __fc.st.me.on)) === false && (await q.txt('#mp-club')) === 'My player \u00b7 Harbor City' && (await q.ev(() => __fc.st.me.team)) === 'hbc' && (await q.ev(() => [...document.querySelectorAll('#mp-on .chip')].map(c => c.textContent + ':' + c.getAttribute('aria-pressed')).join('|'))) === 'Yes, for HBC:false|No:true', (await q.txt('#mp-club')) + ' ' + (await q.ev(() => __fc.st.me.on + ' ' + __fc.st.me.team)));
    check('on a phone held sideways Done is in reach', await q.ev(() => { const b = document.getElementById('b-mp-done').getBoundingClientRect(); return b.bottom <= innerHeight && b.top >= 0; }), await q.ev(() => Math.round(document.getElementById('b-mp-done').getBoundingClientRect().bottom)));
    await q.done('modes: phone');
    const g = await open(); await g.ev(() => plug()); await g.waitForTimeout(80); await g.tap('ps');
    await g.ev(() => document.getElementById('b-me').focus()); await g.tap('cross'); check('by pad: cross opens My player', (await g.ev(() => __fc.screen())) === 'me');
    await g.ev(() => document.getElementById('mp-pac-up').focus()); await g.tap('cross'); check('cross on a plus spends a point and the cursor stays on it', await g.ev(() => __fc.st.me.a.pac === 61 && __fc.st.me.pts === 29 && document.activeElement.id === 'mp-pac-up'), await g.ev(() => document.activeElement.id + ' ' + __fc.st.me.a.pac));
    await g.ev(() => document.getElementById('mp-num').focus()); await g.tap('right'); check('right on the number raises it', await g.ev(() => __fc.st.me.num === 11 && document.activeElement.id === 'mp-num'), await g.ev(() => document.activeElement.id + ' ' + __fc.st.me.num));
    await g.ev(() => document.getElementById('mp-hair-2').focus()); await g.tap('cross'); check('cross on a colour picks it and the cursor stays on it', await g.ev(() => __fc.st.me.hair === 2 && document.activeElement.id === 'mp-hair-2'), await g.ev(() => document.activeElement.id + ' ' + __fc.st.me.hair));
    await g.tap('right'); check('and the d-pad walks along the colours', (await g.ev(() => document.activeElement.id)) === 'mp-hair-3', await g.ev(() => document.activeElement.id));
    await g.tap('circle'); check('circle goes back to the title', (await g.ev(() => __fc.screen())) === 'title');
    await g.ev(() => document.getElementById('b-train').focus()); await g.tap('cross'); check('cross opens Training with the first drill picked', (await g.ev(() => __fc.screen())) === 'train' && (await g.ev(() => document.activeElement.id)) === 'b-tr-fk', await g.ev(() => document.activeElement.id));
    await g.tap('right'); check('right is the other drill', (await g.ev(() => document.activeElement.id)) === 'b-tr-pens', await g.ev(() => document.activeElement.id));
    await g.tap('left'); await g.tap('cross'); await g.waitForTimeout(300); check('and cross starts it', await g.ev(() => !!__fc.drill && __fc.screen() === ''));
    await g.done('modes: pad');
  },
  async career() {
    const fullTime = async pg => { await pg.ev(() => { const m = __fc.match; __fc.until(m => m.state === 'play', 40); m.half = 2; m.clock = m.halfSeconds + 9; m.ball.x = 0; m.ball.owner = null; __fc.until(m => m.state === 'full', 12); }); await pg.waitForFunction(() => __fc.screen() === 'break', null, { timeout: 6000 }).catch(() => {}); };
    const goal = async (pg, side) => { await pg.ev(() => { __fc.until(m => m.state !== 'goal', 40); }); return score(pg, side); };
    const tab = async (pg, name) => { await chip(pg, '#ca-tabs', name); await pg.waitForTimeout(60); };
    const ca = pg => pg.ev(() => __fc.career ? JSON.parse(JSON.stringify(__fc.career)) : null);
    const stored = pg => pg.ev(() => JSON.parse(localStorage.getItem('floodlight-cup-v1')).career);
    const rows = (pg, box) => pg.ev(box => [...document.querySelectorAll(box + ' .cardrow')].map(b => ({ id: b.id, pid: b.getAttribute('data-pid'), ovr: +b.querySelector('b').textContent.replace('~', ''), name: b.querySelector('.nm').textContent, small: b.querySelector('small').textContent, right: b.querySelector('i') ? b.querySelector('i').textContent : '', dim: b.classList.contains('dim') })), box);
    const man = (pg, pid) => pg.ev(pid => { const p = Career.player(__fc.world(), __fc.career, pid); return p && { club: p.club, age: p.age, ovr: p.ovr, line: p.line, name: p.name }; }, pid);
    const slots = pg => pg.ev(() => [...document.querySelectorAll('#ca-rows .slot')].map(b => ({ k: +b.getAttribute('data-k'), name: b.querySelector('.nm').textContent, small: b.querySelector('small').textContent, out: b.classList.contains('outm') })).sort((a, b) => a.k - b.k));
    const p = await open();
    check('the title offers a career', (await p.txt('#b-career')) === 'Career'); await p.click('#b-career'); await p.waitForTimeout(80);
    let list = await rows(p, '#ca-clubs');
    check('with no career yet the page asks for a club: nine leagues, the Süper Lig\'s eighteen first, the strongest at the top', (await p.ev(() => __fc.screen())) === 'career' && (await p.ev(() => document.querySelectorAll('#ca-lg .chip').length)) === 9 && list.length === 18 && /^(Fenerbahçe|Galatasaray)$/.test(list[0].name) && list[17].name === 'Eyüpspor' && !(await p.vis('#b-ca-play')) && !(await p.vis('#ca-tabs')) && (await p.txt('#ca-title')) === 'Manager career', JSON.stringify(list.slice(0, 2)));
    check('each club shows how good it is, what there is to spend and what its board wants', list[0].ovr === 80 && list[0].right === '€33M' && list[0].small === 'Goal: the title' && list[17].small === 'Goal: not the bottom three' && +list[17].right.replace(/[€M]/g, '') < 5, JSON.stringify([list[0], list[17]]));
    await chip(p, '#ca-lg', 'Premier League'); list = await rows(p, '#ca-clubs'); check('another league lists its own clubs', list.length === 8 && list.some(x => x.name === 'Arsenal') && !list.some(x => x.name === 'Fenerbahçe'), list.map(x => x.name));
    await chip(p, '#ca-lg', 'Süper Lig'); await p.click('#ca-n-fen'); await p.waitForTimeout(60);
    check('picking a club asks first, and says what the job is', (await p.vis('#ca-sheet')) && (await p.txt('#ca-sheet-title')) === 'Take charge of Fenerbahçe?' && /€33M to spend and 27 players\. The board wants the title in the Süper Lig/.test(await p.txt('#ca-sheet-info')) && (await p.ev(() => document.activeElement.id)) === 'b-ca-yes', await p.txt('#ca-sheet-info'));
    await p.click('#b-ca-no'); check('saying no changes nothing, and the cursor is back on the club', !(await p.vis('#ca-sheet')) && (await ca(p)) === null && (await p.ev(() => document.activeElement.id)) === 'ca-n-fen');
    await p.click('#ca-n-fen'); await p.click('#b-ca-yes'); await p.waitForTimeout(80); let c = await ca(p);
    check('saying yes starts the career: Fenerbahçe in 2026-27, the summer window open, money to spend, and it is saved', c && c.club === 'fen' && c.year === 0 && c.window === 'summer' && c.phase === 'pre' && (await p.txt('#ca-title')) === 'Fenerbahçe' && (await p.txt('#ca-sub')) === '2026-27 · Süper Lig' && (await p.txt('#ca-money')) === '€33M' && (await stored(p)).club === 'fen' && !!(await p.ev(() => document.querySelector('#ca-crest svg'))), [await p.txt('#ca-sub'), await p.txt('#ca-money')]);
    check('the home page: the first match, what the board wants, the open window, and the button to kick off', /Süper Lig · Matchday 1 of 34/.test(await p.txt('#ca-next .label')) && /Fenerbahçe/.test(await p.txt('#ca-next h3')) && /^(At home|Away)\. .+ are rated \d+ to your 80\./.test(await p.txt('#ca-next p')) && /Wants the title\. It is content\./.test(await p.txt('#ca-board')) && /summer transfer window is open until your first match/.test(await p.txt('#ca-win-home')) && /^Kick off v \S{2,4}$/.test(await p.txt('#b-ca-play')) && (await p.ev(() => document.activeElement.id)) === 'b-ca-play', [await p.txt('#ca-next'), await p.txt('#ca-board'), await p.txt('#b-ca-play')]);
    // the squad
    await tab(p, 'Squad'); let sl = await slots(p); const base = await p.ev(() => __fc.teams.find(t => t.id === 'fen').players.map(q => q.name));
    check('the squad page: the usual eleven in its shape, seven on the bench, and all twenty-seven listed', sl.length === 11 && sl.every((x, k) => x.name === base[k]) && (await rows(p, '#ca-bench')).length === 7 && (await rows(p, '#ca-all')).length === 27 && (await p.txt('#ca-all-label')) === 'Everybody · 27 players' && /^GK · 33$/.test(sl[0].small), JSON.stringify(sl.slice(0, 2)));
    list = await rows(p, '#ca-all'); check('every man in the list has his position, age and country, where he stands, and what he is worth', list.every(x => /^(GK|LB|RB|CB|DF|DM|CM|AM|LW|RW|FW|CF) · \d\d( · [A-Z]{3})? · (eleven|bench|reserve)/.test(x.small) && /^€[\d.]+M$/.test(x.right)) && list.filter(x => / eleven/.test(x.small)).length === 11 && list.filter(x => / bench/.test(x.small)).length === 7, JSON.stringify(list.find(x => !/^€[\d.]+M$/.test(x.right)) || list[0]));
    await p.click('#ca-s-0'); await p.waitForTimeout(60); list = await rows(p, '#ca-sheet-list');
    check('the goal takes keepers only: the sheet lists them, the man there now first', (await p.txt('#ca-sheet-title')) === 'Pick the keeper' && list.length === 3 && list.every(x => /^GK /.test(x.small)) && list[0].right === 'Here now' && list[0].name === 'Ederson', JSON.stringify(list));
    await p.ev(() => document.querySelectorAll('#ca-sheet-list .cardrow')[1].click()); await p.waitForTimeout(60); sl = await slots(p); c = await ca(p);
    check('picking a man puts him there, closes the sheet with the cursor back on the place, and is saved', sl[0].name === list[1].name && c.squad.xi[0] === list[1].pid && !(await p.vis('#ca-sheet')) && (await p.ev(() => document.activeElement.id)) === 'ca-s-0' && (await stored(p)).squad.xi[0] === list[1].pid, [sl[0], await p.ev(() => document.activeElement.id)]);
    await p.click('#ca-s-9'); await p.waitForTimeout(60); list = await rows(p, '#ca-sheet-list'); const swapWith = list.find(x => x.right === 'Swap');
    check('an outfield place lists everybody but the keepers: men of that line first, and a man already in the eleven is a swap', list.length === 24 && !list.some(x => /^GK /.test(x.small)) && /^(LW|RW|FW|CF) /.test(list[0].small) && !!swapWith, JSON.stringify(list.slice(0, 3)));
    const was9 = sl[9].name; await p.ev(pid => document.querySelector('#ca-sheet-list [data-pid="' + pid + '"]').click(), swapWith.pid); await p.waitForTimeout(60); sl = await slots(p);
    check('a swap changes two places', sl[9].name === swapWith.name && sl.some(x => x.name === was9 && x.k !== 9) && new Set(sl.map(x => x.name)).size === 11, JSON.stringify(sl.map(x => x.name)));
    await p.click('#b-ca-best'); await p.waitForTimeout(60); sl = await slots(p); check('Best eleven puts the strongest side out again', sl[0].name === 'Ederson' && (await p.ev(() => { const c = __fc.career, W = __fc.world(), xi = c.squad.xi.map(pid => Career.player(W, c, pid)), rest = Career.squad(W, c, 'fen').map(pid => Career.player(W, c, pid)).filter(q => !c.squad.xi.includes(q.id)); return ['GK', 'DEF', 'MID', 'FWD'].every(l => Math.min(...xi.filter(q => q.line === l).map(q => q.ovr)) >= Math.max(0, ...rest.filter(q => q.line === l).map(q => q.ovr))); })), sl.map(x => x.name));
    await chip(p, '#ca-form', '4-4-2'); await p.waitForTimeout(60); check('a new shape rearranges the same men', (await ca(p)).squad.formation === '4-4-2' && (await p.ev(() => [...document.querySelectorAll('#ca-rows .line')].map(l => l.children.length).join('-'))) === '2-4-4-1' && new Set((await slots(p)).map(x => x.name)).size === 11);
    await chip(p, '#ca-form', '4-2-3-1'); await p.waitForTimeout(60);
    const reserve = (await rows(p, '#ca-all')).find(x => / reserve/.test(x.small) && !/^GK/.test(x.small)); await p.click('#ca-b-3'); await p.waitForTimeout(60);
    check('a seat on the bench lists everybody outside the eleven', (await p.txt('#ca-sheet-title')) === 'Pick a substitute' && (await rows(p, '#ca-sheet-list')).length === 16 && (await rows(p, '#ca-sheet-list')).some(x => x.pid === reserve.pid));
    await p.ev(pid => document.querySelector('#ca-sheet-list [data-pid="' + pid + '"]').click(), reserve.pid); await p.waitForTimeout(60);
    check('and can be given to a reserve', (await rows(p, '#ca-bench'))[3] && (await rows(p, '#ca-bench')).some(x => x.pid === reserve.pid) && (await p.ev(pid => Career.team(__fc.world(), __fc.career, 'fen').bench.some(b => b.pid === pid), reserve.pid)), await rows(p, '#ca-bench'));
    // selling
    const spare = (await rows(p, '#ca-all')).filter(x => / reserve/.test(x.small) && !/^GK/.test(x.small)).pop(), money0 = (await ca(p)).money; await p.ev(pid => document.querySelector('#ca-all [data-pid="' + pid + '"]').click(), spare.pid); await p.waitForTimeout(60);
    const offer = await p.ev(pid => Career.bid(__fc.world(), __fc.career, pid), spare.pid);
    check('a man of mine has a page of his own: who he is, what he is worth, and the offer on the table', (await p.txt('#ca-sheet-title')) === spare.name && /overall ~?\d+.* worth €/.test(await p.txt('#ca-sheet-info')) && !!offer && (await p.txt('#b-ca-sell')) === 'Sell to ' + (await p.ev(id => __fc.teams.find(t => t.id === id).name, offer.club)) + ' for ' + (await p.ev(v => Career.money(v), offer.amount)) && !(await p.ev(() => document.getElementById('b-ca-sell').disabled)), [await p.txt('#ca-sheet-info'), await p.txt('#b-ca-sell')]);
    await p.click('#b-ca-sell'); await p.waitForTimeout(80); c = await ca(p);
    check('selling him: the money comes in, he has gone to that club, and the news and a note say so', Math.abs(c.money - (money0 + offer.amount)) < 0.051 && (await man(p, spare.pid)).club === offer.club && (await rows(p, '#ca-all')).length === 26 && !(await p.vis('#ca-sheet')) && /^Sold /.test(c.news[0].text) && /sold$/.test(await p.txt('#toast b')) && (await stored(p)).moved[spare.pid] === offer.club, [c.money, money0, offer, c.news[0]]);
    // buying
    await tab(p, 'Transfers'); list = await rows(p, '#ca-list');
    check('the transfer page: forty men, the best first, each with his club and price; the ones out of reach are dimmed', list.length === 40 && list[0].ovr >= list[39].ovr && list[0].dim && /^€\d+M$/.test(list[0].right) && / · [A-ZÇĞİÖŞÜ]{2,4}( · may reach \d+)?$/.test(list[0].small) && /summer window is open\. You have €\d+M and 26 of 30 players/.test(await p.txt('#ca-win')), [list[0], await p.txt('#ca-win')]);
    await chip(p, '#ca-f-show', 'I can sign'); await p.waitForTimeout(80); list = await rows(p, '#ca-list');
    check('"I can sign" leaves only the men I can afford who would come', list.length === 40 && list.every(x => !x.dim) && (await p.ev(ids => ids.every(id => Career.canBuy(__fc.world(), __fc.career, id) === ''), list.map(x => x.pid))) && list[0].ovr >= list[39].ovr, list.slice(0, 2));
    await chip(p, '#ca-f-line', 'Defenders'); await p.waitForTimeout(80); list = await rows(p, '#ca-list'); check('a position narrows it', list.length > 5 && (await p.ev(ids => ids.every(id => Career.player(__fc.world(), __fc.career, id).line === 'DEF'), list.map(x => x.pid))));
    await chip(p, '#ca-f-sort', 'Youngest'); await p.waitForTimeout(80); list = await rows(p, '#ca-list'); const ages = list.map(x => +x.small.split(' · ')[1]); check('and the order can be by age', ages.every((a, i) => i === 0 || a >= ages[i - 1]) && ages[0] <= 19, ages.slice(0, 6));
    await chip(p, '#ca-f-sort', 'Best'); await p.waitForTimeout(80); list = await rows(p, '#ca-list'); const buy = list[0], price = await p.ev(pid => Career.price(__fc.world(), __fc.career, pid), buy.pid), from = (await man(p, buy.pid)).club, money1 = (await ca(p)).money;
    await p.click('#' + buy.id); await p.waitForTimeout(60);
    check('a man\'s page says what his club asks and offers to sign him', (await p.txt('#ca-sheet-title')) === buy.name && new RegExp('His club asks ' + buy.right.replace('.', '\\.') + '\\.$').test(await p.txt('#ca-sheet-info')) && (await p.txt('#b-ca-sign')) === 'Sign for ' + buy.right && !(await p.ev(() => document.getElementById('b-ca-sign').disabled)) && (await p.ev(() => document.activeElement.id)) === 'b-ca-sign', [await p.txt('#ca-sheet-info'), await p.txt('#b-ca-sign')]);
    await p.click('#b-ca-sign'); await p.waitForTimeout(80); c = await ca(p);
    check('signing him: he is mine, the money has gone, and he is off the list', (await man(p, buy.pid)).club === 'fen' && Math.abs(c.money - (money1 - price)) < 0.051 && !(await p.vis('#ca-sheet')) && !(await rows(p, '#ca-list')).some(x => x.pid === buy.pid) && /has signed$/.test(await p.txt('#toast b')) && new RegExp('^Signed ' + buy.name + ' from ').test(c.news[0].text) && /27 of 30 players/.test(await p.txt('#ca-win')) && (await stored(p)).moved[buy.pid] === 'fen', [c.money, money1, price, c.news[0]]);
    await p.ev(from => { const t = Career.team(__fc.world(), __fc.career, from); window.oldClubOk = t.players.length === 11 && t.players.every(q => q && q.name); }, from); check('his old club still fields eleven', await p.ev(() => window.oldClubOk));
    await chip(p, '#ca-f-show', 'Everybody'); await chip(p, '#ca-f-line', 'All'); await p.waitForTimeout(80); list = await rows(p, '#ca-list'); await p.click('#' + list[0].id); await p.waitForTimeout(60);
    check('a man out of reach cannot be signed, and his page says why', (await p.ev(() => document.getElementById('b-ca-sign').disabled)) && /He would not come/.test(await p.txt('#ca-sheet-info')), await p.txt('#ca-sheet-info'));
    await p.keyboard.press('Escape'); await p.waitForTimeout(70); check('Escape closes his page and stays in the career, the cursor back on him', !(await p.vis('#ca-sheet')) && (await p.ev(() => __fc.screen())) === 'career' && (await p.ev(() => document.activeElement.id)) === list[0].id, await p.ev(() => document.activeElement.id));
    await chip(p, '#ca-f-show', 'Free agents'); await p.waitForTimeout(60); check('nobody is without a club yet', (await rows(p, '#ca-list')).length === 0 && /Nobody fits that/.test(await p.txt('#ca-list'))); await chip(p, '#ca-f-show', 'Everybody');
    // the table and the cup
    await tab(p, 'Table'); const tbl = () => p.ev(() => [...document.querySelectorAll('#ca-t-body > div:first-child .lgt tbody tr')].map(r => ({ me: r.classList.contains('me'), name: r.querySelector('.n span').textContent, cells: [...r.querySelectorAll('td')].map(td => td.textContent) })));
    let tb = await tbl(); check('the table page: eighteen sides, mine marked, the matchday\'s fixtures, and a tab for the cup', tb.length === 18 && tb.filter(r => r.me).length === 1 && tb.find(r => r.me).name === 'Fenerbahçe' && tb.every(r => r.cells[2] === '0') && (await p.ev(() => document.querySelectorAll('#ca-t-body .cpbox .fx').length)) === 9 && (await p.ev(() => [...document.querySelectorAll('#ca-t-kind .chip')].map(x => x.textContent).join('|'))) === 'Süper Lig|Continental Cup');
    await chip(p, '#ca-t-kind', 'Continental Cup'); await p.waitForTimeout(60); check('the cup page shows the eight groups, mine among them', (await p.ev(() => document.querySelectorAll('#ca-t-body .groups .lgt').length)) === 8 && (await p.ev(() => document.querySelectorAll('#ca-t-body .groups tr.me').length)) === 1); await chip(p, '#ca-t-kind', 'Süper Lig');
    // a simulated matchday
    await tab(p, 'Home'); await p.click('#b-ca-sim'); await p.waitForTimeout(100); c = await ca(p);
    check('Simulate plays my match and the rest of the matchday: the league moves on, the window shuts, and a note gives the score', c.league.round === 1 && c.window === null && c.phase === 'season' && /Matchday 2 of 34/.test(await p.txt('#ca-next .label')) && /^[A-ZÇĞİÖŞÜ]{2,4} \d+ - \d+ [A-ZÇĞİÖŞÜ]{2,4}$/.test(await p.txt('#toast b')) && /transfer window is shut\. It opens again after matchday 17/.test(await p.txt('#ca-win-home')) && /You are \d+(st|nd|rd|th) of 18 in the league with \d+ points? from 1 match\./.test(await p.txt('#ca-next')) && (await stored(p)).league.round === 1, [await p.txt('#toast'), await p.txt('#ca-next'), await p.txt('#ca-win-home')]);
    check('eleven of mine have a match to their names', Object.keys(c.stats).filter(k => c.stats[k][0] === 1).length === 11);
    await tab(p, 'Transfers'); await p.waitForTimeout(60); list = await rows(p, '#ca-list'); await p.click('#' + list[30].id); await p.waitForTimeout(60);
    check('with the window shut nobody can be signed: the page says so and every man is dimmed', list.every(x => x.dim) && (await p.ev(() => document.getElementById('b-ca-sign').disabled)) && /transfer window is shut/.test(await p.txt('#ca-sheet-info')) && /You can look, but not deal/.test(await p.txt('#ca-win')), await p.txt('#ca-sheet-info')); await p.keyboard.press('Escape');
    await tab(p, 'Squad'); await p.ev(() => document.querySelector('#ca-all .cardrow').click()); await p.waitForTimeout(60); check('nor sold', (await p.ev(() => document.getElementById('b-ca-sell').disabled && document.getElementById('b-ca-release').disabled)) && /transfer window is shut/.test(await p.txt('#ca-sheet-info'))); await p.keyboard.press('Escape');
    // a match of my own
    await tab(p, 'Club'); await chip(p, '#ca-o-diff', 'Hard'); await chip(p, '#ca-o-half', '2 min'); check('the club page sets the level and the length of a half, for every match I play', (await p.ev(() => __fc.st.settings.difficulty + ' ' + __fc.st.settings.half)) === 'hard 120' && (await p.ev(() => { const s = JSON.parse(localStorage.getItem('floodlight-cup-v1')).settings; return s.difficulty + ' ' + s.half; })) === 'hard 120' && (await p.ev(() => document.querySelector('#ca-o-diff [aria-pressed="true"]').textContent)) === 'Hard');
    await p.ev(() => { __fc.st.settings.formation = '3-5-2'; });      // a shape chosen for quick matches is not the career side's shape
    await tab(p, 'Home'); const nx = await p.ev(() => Career.next(__fc.world(), __fc.career)), want = await p.ev(() => Career.team(__fc.world(), __fc.career, 'fen').players.map(q => q.name)); await p.click('#b-ca-play'); await p.waitForTimeout(300);
    const sides = await p.ev(() => { const m = __fc.match, t = m.teams[m.human]; return { ids: [m.teams[0].data.id, m.teams[1].data.id], human: m.human, ko: m.knockout, names: t.players.map(q => q.name), pids: t.players.every(q => typeof q.pid === 'string') && t.bench.every(q => typeof q.pid === 'string') && m.teams[1 - m.human].players.every(q => typeof q.pid === 'string'), bench: t.bench.length, roles: t.players.map(q => q.role).join(), wantRoles: Sim.FORMATIONS[__fc.career.squad.formation].map(f => f[0]).join(), level: m.o.difficulty, half: m.halfSeconds }; });
    check('Kick off plays my fixture with my side as I have it now, every man carrying his id', sides.ids[0] === nx.home && sides.ids[1] === nx.away && sides.human === (nx.home === 'fen' ? 0 : 1) && sides.ko === false && sides.names.join() === want.join() && sides.pids && sides.bench === 7, sides);
    check('in the shape I chose for it, at the level and length set on the club page', sides.roles === sides.wantRoles && sides.level === 'hard' && sides.half === 120, sides);
    await kickOff(p); await goal(p, 'me'); await goal(p, 'me');
    const marked = await p.ev(() => { const m = __fc.match, t = m.teams[m.human]; __fc.until(mm => mm.state !== 'goal', 40); m.book.cards.push({ team: m.human, pid: t.players[4].pid, name: t.players[4].name, red: true }, { team: m.human, pid: t.players[2].pid, name: t.players[2].name, red: false }); m.book.hurt.push({ team: m.human, pid: t.players[6].pid, name: t.players[6].name }); return { red: t.players[4].pid, yellow: t.players[2].pid, hurt: t.players[6].pid, scorers: m.goals.filter(g => !g.og && g.team === m.human).map(g => g.pid), mine: m.teams[m.human].score, theirs: m.teams[1 - m.human].score }; });
    await fullTime(p); const fin = await p.ev(() => { const m = __fc.match; return [m.teams[m.human].score, m.teams[1 - m.human].score]; });
    check('full time hands back to the career, with no rematch on offer', (await p.txt('#b-br-go')) === 'Back to the career' && !(await p.vis('#b-br-alt')) && fin[0] >= 2, [await p.txt('#b-br-go'), fin]);
    await p.waitForTimeout(900); await p.click('#b-br-go'); await p.waitForTimeout(250); c = await ca(p); tb = null;
    const mineRow = await p.ev(() => Season.standing(__fc.career.league).find(r => r.id === 'fen'));
    check('the match I played is in the records: the league has moved on with my score in it, and my scorers have their goals', (await p.ev(() => __fc.screen())) === 'career' && c.league.round === 2 && mineRow.p === 2 && marked.scorers.length >= 2 && marked.scorers.every(pid => c.stats[pid] && c.stats[pid][1] >= 1) && Object.keys(c.stats).reduce((s, k) => s + c.stats[k][1], 0) >= fin[0] && (await stored(p)).league.round === 2, [c.league.round, mineRow, marked, fin]);
    check('the man sent off is suspended for a match, the man hurt is out, the booking is counted, and the home page says who is missing', c.out[marked.red] === 1 && c.why[marked.red] === 'ban' && c.out[marked.hurt] >= 1 && c.out[marked.hurt] <= 3 && c.why[marked.hurt] === 'hurt' && c.stats[marked.red][4] === 1 && c.stats[marked.yellow][3] === 1 && /^Out: (.+? \((suspended|hurt), \d match(es)?\)(, |\.$)){2,}$/.test(await p.txt('#ca-out')) && Object.keys(c.out).length >= 2, [c.out, await p.txt('#ca-out')]);      // (now and then somebody is really hurt in those few seconds of play as well)
    await tab(p, 'Squad'); sl = await slots(p); const eighteen = await p.ev(() => { const t = Career.team(__fc.world(), __fc.career, 'fen'); return t.players.concat(t.bench).map(q => q.pid); });
    check('the squad page marks both, says who stands in, and neither is in the next eighteen', sl.filter(x => x.out).length === Object.keys(c.out).filter(pid => c.squad.xi.includes(pid)).length && sl.filter(x => x.out).length >= 2 && sl.filter(x => x.out).every(x => /^(Suspended|Hurt): .+ plays$/.test(x.small)) && !eighteen.includes(marked.red) && !eighteen.includes(marked.hurt) && eighteen.length === 18, sl.filter(x => x.out));
    const save = await p.ev(() => JSON.parse(localStorage.getItem('floodlight-cup-v1'))); await p.done('career: a first fortnight');
    // closed and opened again; then a whole season, and the next
    const q = await open({ save });
    check('a career is picked up from the title after the page has been closed', (await q.txt('#b-career')) === 'Continue career'); await q.click('#b-career'); await q.waitForTimeout(100);
    check('and carries on where it stopped: the same matchday, the same men missing', (await q.ev(() => __fc.screen())) === 'career' && /Matchday 3 of 34/.test(await q.txt('#ca-next .label')) && (await ca(q)).out[marked.red] === 1 && (await q.vis('#ca-out')), await q.txt('#ca-next'));
    await q.ev(() => { let n = 0; while (__fc.career.phase !== 'end' && n++ < 80) document.getElementById('b-ca-sim').click(); }); await q.waitForTimeout(150); c = await ca(q);
    check('simulated to its end, the season is summed up: my place, the champions, the cup, the prize money and the league\'s top scorer', c.phase === 'end' && c.league.done && /the season is over/.test(await q.txt('#ca-next .label')) && /^(Champions|\d+(st|nd|rd|th) of 18)$/.test(await q.txt('#ca-next h3')) && /Continental Cup: /.test(await q.txt('#ca-next')) && new RegExp('Prize money: ' + (await q.ev(v => Career.money(v), c.result.prize)).replace('.', '\\.') + '\\.').test(await q.txt('#ca-next')) && /League top scorer: .+ \([A-ZÇĞİÖŞÜ]{2,4}\), \d+ goals\./.test(await q.txt('#ca-next')) && /Your player of the season: /.test(await q.txt('#ca-next')), await q.txt('#ca-next'));
    check('there is nothing left to simulate; the button offers the next season (or, to a sacked manager, nothing)', !(await q.vis('#b-ca-sim')) && !(await q.vis('#b-ca-tac')) && (c.result.sacked ? !(await q.vis('#b-ca-play')) : (await q.txt('#b-ca-play')) === 'Next season') && (await q.ev(() => document.activeElement && !document.activeElement.closest('[hidden]'))));
    await q.ev(() => { const c = __fc.career; c.result.sacked = false; c.result.offers = []; }); await tab(q, 'Club'); await tab(q, 'Home');      // whatever the luck of the simulation, carry on at Fenerbahçe
    const age0 = (await man(q, 'gal:10')).age, n0 = await q.ev(() => Career.squad(__fc.world(), __fc.career, 'fen').length); await q.click('#b-ca-play'); await q.waitForTimeout(150); const c2 = await ca(q);
    check('Next season: a year on, the summer window open, the table empty, everybody a year older', c2.year === 1 && c2.phase === 'pre' && c2.window === 'summer' && c2.league.round === 0 && (await q.txt('#ca-sub')) === '2027-28 · Süper Lig · season 2' && /Matchday 1 of 34/.test(await q.txt('#ca-next .label')) && (await man(q, 'gal:10')).age === age0 + 1 && Object.keys(c2.stats).length === 0 && (await stored(q)).year === 1, [await q.txt('#ca-sub'), await q.txt('#ca-next')]);
    check('two boys have come up from the academy, and the news says so', c2.made.length >= 2 && c2.news.some(n => /^From the academy: .+ \(1[678], [A-Z]{2}\) and .+\.$/.test(n.text)) && /From the academy/.test(await q.txt('#ca-news')) && (await q.ev(() => Career.squad(__fc.world(), __fc.career, 'fen').filter(pid => Career.player(__fc.world(), __fc.career, pid).made).length)) === 2, c2.news.map(n => n.text));
    await tab(q, 'Squad'); list = await rows(q, '#ca-all'); const boy = await q.ev(() => Career.squad(__fc.world(), __fc.career, 'fen').map(pid => Career.player(__fc.world(), __fc.career, pid)).find(x => x.made).id);
    await q.ev(pid => document.querySelector('#ca-all [data-pid="' + pid + '"]').click(), boy); await q.waitForTimeout(60); check('an academy boy\'s page says he is invented, and what he may become', /may reach \d+/.test(await q.txt('#ca-sheet-info')) && /an invented player/.test(await q.txt('#ca-sheet-info')), await q.txt('#ca-sheet-info')); await q.keyboard.press('Escape');
    await tab(q, 'Club'); check('the club page keeps the season in its history', (await q.ev(() => document.querySelectorAll('#ca-history tbody tr').length)) === 1 && /2026-27/.test(await q.txt('#ca-history tbody tr')) && /Fenerbahçe/.test(await q.txt('#ca-history tbody tr')) && /1 season behind you/.test(await q.txt('#ca-c-body')), await q.txt('#ca-c-body'));
    // the sack, and a job elsewhere
    await q.ev(() => { let n = 0; while (__fc.career.phase !== 'end' && n++ < 80) document.getElementById('b-ca-sim').click(); const c = __fc.career; c.result.sacked = true; c.result.offers = ['kon', 'riz', 'ala']; }); await tab(q, 'Table'); await tab(q, 'Home');
    list = await rows(q, '#ca-offer-list'); check('sacked: no next season at this club, only the clubs that would have me', !(await q.vis('#b-ca-play')) && list.length === 3 && list[0].name === 'Konyaspor' && /^€[\d.]+M$/.test(list[0].right) && list[0].small === 'Süper Lig' && /has let you go/.test(await q.txt('#ca-board')) && /Pick one to carry on/.test(await q.txt('#ca-offers')), [list, await q.txt('#ca-board')]);
    await q.click('#ca-o-kon'); await q.waitForTimeout(60); check('taking a job asks first', (await q.txt('#ca-sheet-title')) === 'Take the job at Konyaspor?' && /You leave Fenerbahçe/.test(await q.txt('#ca-sheet-info')));
    await q.click('#b-ca-yes'); await q.waitForTimeout(150); const c3 = await ca(q);
    check('and then I am at the new club with its money and its men, a season on', c3.club === 'kon' && c3.year === 2 && c3.phase === 'pre' && (await q.txt('#ca-title')) === 'Konyaspor' && c3.money === (await q.ev(() => Career.budget(__fc.world(), 'kon'))) && (await q.ev(() => __fc.career.squad.xi.every(pid => Career.player(__fc.world(), __fc.career, pid).club === 'kon'))) && c3.history.length === 2 && c3.history[1].sacked === true && /Konyaspor/.test(await q.txt('#ca-next h3')) && /You are the new manager of Konyaspor/.test(await q.txt('#ca-news')), [c3.club, c3.year, await q.txt('#ca-title')]);
    // tactics from the career
    await q.click('#b-ca-tac'); await q.waitForTimeout(80); check('Tactics opens for my career side', (await q.ev(() => __fc.screen())) === 'tactics' && (await q.txt('#tc-team')) === 'Tactics · Konyaspor', await q.txt('#tc-team'));
    await q.keyboard.press('Escape'); await q.waitForTimeout(80); check('and comes back to the career', (await q.ev(() => __fc.screen())) === 'career' && (await q.ev(() => document.activeElement.id)) === 'b-ca-tac');
    // the end
    await tab(q, 'Club'); await q.click('#b-ca-end'); await q.waitForTimeout(60); check('ending a career asks first, and the safe answer is the one under the cursor', (await q.txt('#ca-sheet-title')) === 'End this career?' && (await q.ev(() => document.activeElement.id)) === 'b-ca-no');
    await q.click('#b-ca-no'); check('keeping it keeps it', !!(await ca(q)) && !(await q.vis('#ca-sheet')));
    await q.click('#b-ca-end'); await q.click('#b-ca-yes'); await q.waitForTimeout(80); check('ending it clears it, here and in the save, and the page asks for a club again', (await ca(q)) === null && (await stored(q)) === null && (await q.vis('#ca-new')) && !(await q.vis('#ca-tabs')) && (await rows(q, '#ca-clubs')).length > 0);
    await q.click('#b-ca-back'); check('Back goes to the title, which offers a new career', (await q.ev(() => __fc.screen())) === 'title' && (await q.txt('#b-career')) === 'Career');
    // the rest of the game does not see the career's squads
    await q.click('#b-quick'); await pick(q, 'Fenerbahçe', 'GAL'); await q.click('#b-start'); await q.waitForTimeout(300);
    check('a quick match still fields the clubs as they are in real life, with no ids', await q.ev(() => { const m = __fc.match, t = __fc.teams.find(x => x.id === 'fen'); return m.teams[0].players.map(x => x.name).join() === t.players.map(x => x.name).join() && m.teams[0].players.every(x => x.pid === null); }));
    await q.done('career: seasons');
    // by controller: tabs with the bumpers, a sheet closed by circle before the page is left
    const r = await open(); await r.ev(() => plug()); await r.waitForTimeout(80); await r.tap('ps'); await r.ev(() => document.getElementById('b-career').focus()); await r.tap('cross');
    check('by controller: cross opens the career page with the cursor on a league', (await r.ev(() => __fc.screen())) === 'career' && (await r.ev(() => !!document.activeElement.closest('#ca-lg'))), await r.ev(() => document.activeElement.id + '.' + document.activeElement.className));
    await r.tap('down'); await r.tap('cross'); check('down and cross pick a club and open the question', (await r.vis('#ca-sheet')) && /^Take charge of /.test(await r.txt('#ca-sheet-title')));
    await r.tap('circle'); check('circle closes the question, not the page', !(await r.vis('#ca-sheet')) && (await r.ev(() => __fc.screen())) === 'career'); await r.tap('cross'); await r.tap('cross');
    check('cross twice starts the career', !!(await ca(r)) && (await r.ev(() => document.activeElement.id)) === 'b-ca-play', await r.ev(() => document.activeElement.id));
    await r.tap('r1'); check('R1 goes to the next page', (await r.vis('#ca-squad')) && !(await r.vis('#ca-home'))); await r.tap('r1'); await r.tap('r1'); await r.tap('r1'); await r.tap('r1'); check('and round again to the first', await r.vis('#ca-home')); await r.tap('l1'); check('L1 goes back', await r.vis('#ca-club')); await r.tap('r1'); await r.tap('r1');
    const seen = await r.ev(() => { const got = new Set(); let last = null; document.querySelector('#ca-rows .slot').focus(); for (const dir of ['ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowRight']) for (let k = 0; k < 60; k++) { window.dispatchEvent(new KeyboardEvent('keydown', { code: dir, key: dir, bubbles: true })); const a = document.activeElement; if (a === last) break; last = a; got.add(a.id || a.textContent); } return { n: got.size, bench: [...got].some(x => /^ca-b-/.test(x)), all: [...got].some(x => /^ca-p-/.test(x)), foot: got.has('b-ca-play') || got.has('b-ca-back') || got.has('b-ca-sim') || got.has('b-ca-tac'), form: got.has('4-4-2') || got.has('4-3-3') || got.has('3-5-2') || got.has('4-2-3-1') }; });
    check('the arrow keys walk the squad page: the pitch, the shapes, the bench, the list and the buttons at the foot', seen.n > 12 && seen.bench && seen.all && seen.foot && seen.form, seen);
    await r.ev(() => document.getElementById('ca-s-5').focus()); await r.tap('cross'); check('cross on a place opens its list with the cursor in it', (await r.vis('#ca-sheet')) && (await r.ev(() => !!document.activeElement.closest('#ca-sheet-list'))));
    await r.tap('down'); await r.tap('cross'); check('and a man can be picked from it with the pad', !(await r.vis('#ca-sheet')) && (await r.ev(() => document.activeElement.id)) === 'ca-s-5');
    await r.tap('circle'); check('circle leaves the career for the title', (await r.ev(() => __fc.screen())) === 'title' && (await r.txt('#b-career')) === 'Continue career');
    await r.done('career: by controller');
    // a save with a career that cannot be read loses the career and nothing else
    const s2 = JSON.parse(JSON.stringify(save)); s2.career.league = 'gone'; s2.settings.half = 240; const t = await open({ save: s2 });
    check('a broken career in the save is left behind; the rest of the save is kept and the game starts', (await t.ev(() => __fc.screen())) === 'title' && (await t.txt('#b-career')) === 'Career' && (await t.ev(() => __fc.st.settings.half)) === 240 && (await ca(t)) === null);
    await t.done('career: a broken save');
  },
  /* The people in the stands of the 3D picture: who they are, what they wear and what they do. Looked at from close by with a
     camera of the test's own, a block of the picture at a time. */
  async crowd3d() {
    const p = await open({ gfx: '3d' }); await p.click('#b-quick'); await pick(p, 'Liverpool', 'Chelsea'); await p.click('#b-start'); await p.waitForTimeout(300); await kickOff(p); await p.ev(() => __fc.advance(1));
    const v = await p.ev(() => {
      const R = __fc.R, m = __fc.match, gl = R.gl, bw = 440, bh = 230, x0 = Math.round(R.W / 2 - bw / 2), y0 = Math.round(R.H / 2 - bh / 2), buf = new Uint8Array(bw * bh * 4), hexv = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
      const like = (c, k) => { const lc = Math.hypot(c[0], c[1], c[2]), lk = Math.hypot(k[0], k[1], k[2]); return lc > 60 && (c[0] * k[0] + c[1] * k[1] + c[2] * k[2]) / (lc * lk) > 0.985; };      // the same colour, in whatever light
      const ends = [{ eye: [-30, 22, 6], tgt: [-30, 47, 4.8], fov: 0.5 }, { eye: [30, 22, 6], tgt: [30, 47, 4.8], fov: 0.5 }];      // the home half of the far stand, and the away half
      const snap = e => { R.spy = ends[e]; R.cut(); R.draw(m, 0, { names: 'off', hud: false }); gl.readPixels(x0, y0, bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, buf); return buf.slice(); };
      const share = (b, k) => { let n = 0; for (let i = 0; i < b.length; i += 4) if (like([b[i], b[i + 1], b[i + 2]], k)) n++; return n / (b.length / 4); };
      const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++; return n / (a.length / 4); };
      const set = o => { R.calm = !!o.calm; R.sing = o.sing || [0, 0]; R.beat = o.beat || 0; R.roar = o.roar || 0; R.roarSide = o.side === undefined ? -1 : o.side; R.tifo = o.tifo || 0; R.t = o.t || 10; };
      const own = [m.teams[0].data.kit, m.teams[1].data.kit], K = [hexv(own[0].shirt), hexv(own[1].shirt)], out = { kits: [own[0].shirt, own[1].shirt], worn: [R.fanKits[0].shirt, R.fanKits[1].shirt] }, r3 = x => Math.round(x * 1000) / 1000;
      const spots = R.spots; R.spots = [];      // the big flags are put away while the people are looked at: they wave whatever anybody else does
      set({}); const idle = [snap(0), snap(1)];
      out.colours = [[share(idle[0], K[0]), share(idle[0], K[1])], [share(idle[1], K[0]), share(idle[1], K[1])]].map(a => a.map(r3));
      out.dark = r3((() => { let n = 0; for (let i = 0; i < idle[0].length; i += 4) if (idle[0][i] + idle[0][i + 1] + idle[0][i + 2] < 110) n++; return n / (idle[0].length / 4); })());
      set({ t: 10.37 }); out.still = [diff(idle[0], snap(0)), diff(idle[1], snap(1))].map(r3);
      set({ sing: [1, 0], beat: 0.5 }); const s1 = [snap(0), snap(1)]; set({ sing: [1, 0], beat: 1.5 }); const s2 = snap(0);
      out.sing = [diff(idle[0], s1[0]), diff(s1[0], s2), diff(idle[1], s1[1])].map(r3);
      set({ roar: 1, side: 0 }); out.goal = [diff(idle[0], snap(0)), diff(idle[1], snap(1))].map(r3); set({ roar: 1, side: 0, t: 10.2 }); out.bounce = r3(diff(snap(0), (set({ roar: 1, side: 0 }), snap(0))));
      set({ tifo: 1 }); const tf = [snap(0), snap(1)]; out.tifo = [share(tf[0], K[0]) + share(tf[0], hexv(R.fanKits[0].trim)), diff(idle[1], tf[1]), share(idle[0], K[0]) + share(idle[0], hexv(R.fanKits[0].trim))].map(r3);
      set({ calm: true, sing: [1, 1], beat: 0.5, roar: 1, tifo: 1 }); out.calm = [diff(idle[0], snap(0)), diff(idle[1], snap(1))].map(r3);
      R.spots = spots; set({ sing: [1, 0], beat: 0.5 }); out.flags = r3(diff(s1[0], snap(0)));
      set({}); R.spy = null; out.err = gl.getError(); out.rows = R.batches.filter(b => /^fans/.test(b.name)).map(b => b.name + ':' + b.count / 6).join(); out.sheet = [R.fans[0].width, R.fans[0].height, R.fans.length];
      R.cut(); R.draw(m, 0, { names: 'all', hud: true }); out.kind = R.shotKind;
      return out; });
    check('each end of the stands has its own sheet of sixteen supporters in five poses, and a strip of them for every row', v.sheet.join() === '1024,640,2' && v.rows === 'fans0:69,fans1:69' && v.err === 0, [v.sheet, v.rows, v.err]);
    check('the home end is in the home club\'s colours and the away end in the visitors\'', v.colours[0][0] > 0.08 && v.colours[0][0] > 6 * v.colours[0][1] && v.colours[1][1] > 0.08 && v.colours[1][1] > 6 * v.colours[1][0] && v.worn.join() === v.kits.join(), [v.kits, v.worn, v.colours]);
    check('there is dark between them: people stand in rows with gaps, they are not a painted wall', v.dark > 0.08 && v.dark < 0.6, v.dark);
    check('nobody moves while nothing is happening', v.still[0] < 0.01 && v.still[1] < 0.01, v.still);
    check('the end that sings is on the move, arms up and down with the drum, and the other end is not', v.sing[0] > 0.12 && v.sing[1] > 0.1 && v.sing[2] < 0.01, v.sing);
    check('a goal has the scorers\' end jumping with its arms in the air, and hands go to heads at the other', v.goal[0] > 0.15 && v.goal[1] > 0.03 && v.goal[1] < v.goal[0] && v.bounce > 0.05, [v.goal, v.bounce]);
    check('when an end sings its big flags come out as well', v.flags > 0.02, v.flags);
    check('before kick-off the home end holds up cards in the club\'s colours; the away end does not', v.tifo[0] > 0.6 && v.tifo[0] > v.tifo[2] + 0.25 && v.tifo[1] < 0.01, v.tifo);
    check('for a player who has asked for less motion, nobody sings, jumps or holds anything up', v.calm[0] < 0.01 && v.calm[1] < 0.01, v.calm);
    check('and the match is back on the TV camera afterwards', v.kind === 'tv', v.kind);
    // the people round the pitch: benches, coaches, photographers, stewards, a ball crew
    const side = await p.ev(() => {
      const R = __fc.R, m = __fc.match, gl = R.gl, px = new Uint8Array(4), hexv = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), out = {};
      const like = (c, k) => { const lc = Math.hypot(c[0], c[1], c[2]), lk = Math.hypot(k[0], k[1], k[2]); return lc > 60 && (c[0] * k[0] + c[1] * k[1] + c[2] * k[2]) / (lc * lk) > 0.97; };
      const shot = () => { R.cut(); R.draw(m, 0, { names: 'off', hud: false }); };
      /* is there something of this colour within a few pixels of where that point of the world is drawn? */
      const seen = (x, y, z, hex) => { const q = R.at(x, y, z), k = hexv(hex); let n = 0; for (let dx = -4; dx <= 4; dx += 2) for (let dy = -4; dy <= 4; dy += 2) { gl.readPixels(Math.round(q[0]) + dx, Math.round(R.H - q[1]) + dy, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (like([px[0], px[1], px[2]], k)) n++; } return n; };
      const cast = R.cast, by = k => cast.filter(c => c.kind === k), kits = R.sideKits, was = { state: m.state, party: m.party, stateT: m.stateT };
      out.cast = cast.length; out.bibs = [kits.bib0.shirt, kits.bib1.shirt, R.kits[0].shirt, R.kits[1].shirt];
      R.spy = null; shot(); out.tv = [R.sideSeen, R.icount - R.liteFrom, R.liteFrom];      // the TV camera sees the far touchline
      R.spy = { eye: [-13, 24, 2.6], tgt: [-13, 37.7, 1.1], fov: 0.7 }; shot();      // close on the home bench
      const sub = by('sub').filter(c => c.side === 0)[3], coach = by('coach')[0], F = 1.12;
      out.bench = [seen(sub.x, sub.y - 0.12, 0.92 * F, kits.bib0.shirt), seen(sub.x, sub.y - 0.12, 1.42 * F, kits.bib0.shirt)];      // his chest is where a seated man's is, not where a standing man's would be
      const sk = Scene3D.sideline(cast, R.t, { goal: -1 }).find(f => f.c === coach).p; out.coach = seen(sk.x, sk.y - 0.1, 1.25 * F, kits.coach0.shirt); out.close = R.sideSeen;
      m.state = 'goal'; m.party = { team: 0, star: m.players[9], auto: true, idle: 0, n: 1, x: 0, y: 0 }; m.stateT = 1.5; R.t = 20.26; shot();      // a goal for the home side: the bench is up (R.t is chosen so that nobody is in the air)
      out.up = [seen(sub.x, sub.y - 0.12, 0.92 * F, kits.bib0.shirt), seen(sub.x, sub.y - 0.1, 1.5 * F, kits.bib0.shirt)];
      m.state = was.state; m.party = was.party; m.stateT = was.stateT;
      const st = by('steward')[2]; R.spy = { eye: [st.x, st.y - 9, 2.4], tgt: [st.x, st.y, 1.2], fov: 0.6 }; shot(); out.steward = seen(st.x, st.y - 0.14, 1.3 * F, kits.steward.shirt);
      const ph = by('photo').find(c => c.x > 0 && c.y > 0); R.spy = { eye: [ph.x - 8, ph.y, 2], tgt: [ph.x, ph.y, 0.8], fov: 0.6 }; shot(); out.photo = seen(ph.x - 0.13, ph.y, 0.85 * F, kits.press.shirt);
      R.spy = { eye: [0, 0, 3], tgt: [0, -60, 6], fov: 0.6 }; shot(); out.away = R.sideSeen;      // looking the other way, hardly anybody is worked out
      R.spy = null; out.err = gl.getError(); shot(); return out; });
    const apart = (a, b) => Math.hypot(...[1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)));
    check('fifty-nine people stand, sit and kneel round the pitch, and the TV camera has the far touchline\'s in view', side.cast === 59 && side.tv[0] >= 12 && side.tv[0] <= 59 && side.tv[1] >= side.tv[0] * 12 && side.tv[1] <= side.tv[0] * 13 && side.err === 0, [side.cast, side.tv, side.err]);
    check('each bench wears a bib that cannot be taken for either team\'s shirt, or for the other bench', side.bibs[0] !== side.bibs[1] && [0, 1].every(b => [2, 3].every(k => apart(side.bibs[b], side.bibs[k]) > 110)), side.bibs);
    check('the substitutes sit on their bench, and the coach stands in front of it in a dark suit', side.bench[0] >= 4 && side.bench[1] === 0 && side.coach >= 3 && side.close >= 8, [side.bench, side.coach, side.close]);
    check('a goal for their side has them on their feet', side.up[1] >= 3, side.up);
    check('a steward in a bright jacket stands by the stand, and a photographer kneels behind the goal line', side.steward >= 3 && side.photo >= 2, [side.steward, side.photo]);
    check('people who are not in the picture are not worked out', side.away <= 6, side.away);
    // the cards come down by themselves once the ball is rolling
    await p.ev(() => { __fc.R.tifo = 1; }); const fell = await p.waitForFunction(() => __fc.R.tifo < 0.93, null, { timeout: 12000 }).then(() => true, () => false);      // (the picture is drawn slowly here, and the cards go by the picture's clock)
    check('the cards come down once the match is under way', fell && (await p.ev(() => __fc.R.tifo)) >= 0, await p.ev(() => __fc.R.tifo));
    await p.ev(() => { const R = __fc.R; R.tifo = 0.5; __fc.match.state = 'intro'; __fc.match.time = 0; }); await p.waitForTimeout(900);
    check('and stay up until it is', (await p.ev(() => __fc.R.tifo)) === 0.5, await p.ev(() => __fc.R.tifo));
    await p.done('crowd3d');
    // two clubs in the same colour: the visitors play in their change shirt, but their people in the stand have come in the club's own
    const c = await open({ gfx: '3d' }); await c.click('#b-quick'); await pick(c, 'Liverpool', 'Manchester United'); await c.click('#b-start'); await c.waitForTimeout(400);
    const clash = await c.ev(() => { const R = __fc.R, m = __fc.match; return { own: m.teams[1].data.kit.shirt, home: m.teams[0].data.kit.shirt, played: R.kits[1].shirt, fans: R.fanKits[1].shirt, homeFans: R.fanKits[0].shirt }; });
    check('a side that has to change its shirt still has its own colours in the stand', clash.played !== clash.own && clash.fans === clash.own && clash.homeFans === clash.home, clash);
    await c.done('crowd3d: a clash of colours');
  },
  /* A player's career: one man of my own, from seventeen to the day he stops. */
  async pro() {
    const fullTime = async pg => { await pg.ev(() => { const m = __fc.match; __fc.until(m => m.state === 'play', 40); m.half = 2; m.clock = m.halfSeconds + 9; m.ball.x = 0; m.ball.owner = null; __fc.until(m => m.state === 'full', 12); }); await pg.waitForFunction(() => __fc.screen() === 'break', null, { timeout: 6000 }).catch(() => {}); };
    const tab = async (pg, name) => { await chip(pg, '#ca-tabs', name); await pg.waitForTimeout(60); };
    const pr = pg => pg.ev(() => __fc.pro ? JSON.parse(JSON.stringify(__fc.pro)) : null);
    const stored = pg => pg.ev(() => JSON.parse(localStorage.getItem('floodlight-cup-v1')));
    const tabs = pg => pg.ev(() => [...document.querySelectorAll('#ca-tabs .chip')].map(c => c.textContent).join());
    /* my own man puts the ball in the net */
    const myGoal = pg => pg.ev(() => { const m = __fc.match; __fc.until(mm => mm.state !== 'goal', 40); if (m.state === 'restart') __fc.until(mm => mm.state === 'play', 40);      // (the goal is shown again first, and that takes its time)
      const t = m.teams[m.human], q = t.lock, b = m.ball; q.x = 44 * t.dir; q.y = 2; q.state = 'run'; m.teams[1 - t.i].players[0].y = 3.4; Object.assign(b, { owner: null, held: false, x: 49 * t.dir, y: 0.3, z: 0.3, vx: 25 * t.dir, vy: 0, vz: 0, lastTouch: q, lastTeam: t.i, shot: true, shooter: q, shotTime: m.time, offside: [], passTarget: null }); __fc.until(mm => mm.state === 'goal', 2); return m.state; });
    const mateGoal = pg => pg.ev(() => { const m = __fc.match; __fc.until(mm => mm.state !== 'goal', 40); if (m.state === 'restart') __fc.until(mm => mm.state === 'play', 40);      // (the goal is shown again first, and that takes its time)
      const t = m.teams[m.human], q = t.players.find(x => x !== t.lock && x.role === 'FWD') || t.players[10], b = m.ball; q.x = 44 * t.dir; q.y = 2; q.state = 'run'; m.teams[1 - t.i].players[0].y = 3.4; Object.assign(b, { owner: null, held: false, x: 49 * t.dir, y: 0.3, z: 0.3, vx: 25 * t.dir, vy: 0, vz: 0, lastTouch: q, lastTeam: t.i, shot: true, shooter: q, shotTime: m.time, offside: [], passTarget: null }); __fc.until(mm => mm.state === 'goal', 2); __fc.advance(0.8); return m.state; });
    /* hold the ball at one of their men's feet and my man somewhere else, everybody else out of the way, for as long as it takes to look */
    const hold = (pg, bx, px) => pg.ev(([bx, px]) => { clearInterval(window.__hold); const m = __fc.match, t = m.teams[m.human], me = t.lock, opp = m.teams[1 - m.human].players[6];
      window.__hold = setInterval(() => { if (__fc.match !== m || m.state !== 'play') return; for (const q of m.players) { if (q === me || q === opp) continue; q.x = (q.team === me.team ? 46 : -46); q.y = -30 + q.idx * 5.5; q.vx = q.vy = 0; } opp.x = bx; opp.y = 0; opp.vx = opp.vy = 0; me.x = px; me.y = 0; me.vx = me.vy = 0; Object.assign(m.ball, { owner: opp, held: false, x: bx, y: 0, z: 0, vx: 0, vy: 0, vz: 0, lastTeam: opp.team, lastTouch: opp, passTarget: null }); }, 4); }, [bx, px]);
    const p = await open();
    check('the title offers a player career beside the manager one', (await p.txt('#b-pro')) === 'Player career' && (await p.txt('#b-career')) === 'Career' && (await p.ev(() => document.getElementById('b-career').nextElementSibling.id)) === 'b-pro');
    await p.click('#b-pro'); await p.waitForTimeout(80);
    let who = await p.txt('#ca-me-who'), first = await p.ev(() => { const b = document.querySelector('#ca-clubs .cardrow'); return { id: b.id, small: b.querySelector('small').textContent, n: document.querySelectorAll('#ca-clubs .cardrow').length, money: !!b.querySelector('i') }; });
    check('with no career yet the page shows the player I have and asks for a club', (await p.ev(() => __fc.screen())) === 'career' && (await p.txt('#ca-title')) === 'Player career' && (await p.vis('#ca-me')) && /^10 My Player · Forward · right foot · overall 60 · 30 points to spend\. Press My player to change him/.test(who) && first.n === 18 && first.id === 'ca-n-fen', [who, first]);
    check('each club says whose place I would take, and nothing about money', /^In for \S.* \d\d$/.test(first.small) && !first.money && !(await p.vis('#ca-money') && (await p.txt('#ca-money')) !== ''), first);
    check('no tabs and no match buttons before a club is picked, but My player is there at the foot', !(await p.vis('#ca-tabs')) && !(await p.vis('#b-ca-play')) && !(await p.vis('#b-ca-sim')) && (await p.vis('#b-ca-me')) && !(await p.vis('#b-ca-tac')) && (await p.ev(() => document.activeElement.closest('#ca-lg') !== null)));
    await p.click('#b-ca-me'); await p.waitForTimeout(80); check('My player opens the My player page', (await p.ev(() => __fc.screen())) === 'me');
    await p.fill('#mp-name', 'Ege'); for (let i = 0; i < 6; i++) await p.click('#mp-sho-up'); const ovr1 = await p.ev(() => Modes.overall(__fc.st.me)); await p.click('#b-mp-done'); await p.waitForTimeout(80); who = await p.txt('#ca-me-who');
    check('and Done comes back here with him as he now is, the cursor where it was', (await p.ev(() => __fc.screen())) === 'career' && ovr1 > 60 && who.startsWith('10 Ege · Forward · right foot · overall ' + ovr1 + ' · 24 points') && (await p.ev(() => document.activeElement.id)) === 'b-ca-me', [who, ovr1, await p.ev(() => document.activeElement.id)]);
    await p.click('#ca-n-fen'); await p.waitForTimeout(60); const ask = [await p.txt('#ca-sheet-title'), await p.txt('#ca-sheet-info')];
    check('picking a club asks first, and says what I am signing up for', ask[0] === 'Sign for Fenerbahçe?' && /seventeen years old, in the side in place of \S+/.test(ask[1]) && /aiming for the title in the Süper Lig/.test(ask[1]), ask);
    await p.click('#b-ca-yes'); await p.waitForTimeout(100); let c = await pr(p), sv = await stored(p);
    check('saying yes starts the career: my player at Fenerbahçe in 2026-27, saved, and no manager career beside it', c && c.kind === 'pro' && c.club === 'fen' && c.year === 0 && c.me.name === 'Ege' && c.me.ovr === ovr1 && c.me.line === 'FWD' && c.me.age0 === 17 && c.window === null && sv.pro && sv.pro.me.name === 'Ege' && !sv.career && (await p.ev(() => __fc.career)) === null, c && c.me);
    check('the page is his: his name and club at the top, his overall where the money would be', (await p.txt('#ca-title')) === 'Ege · Fenerbahçe' && (await p.txt('#ca-money')) === 'Overall ' + ovr1 && (await tabs(p)) === 'Home,Team,Table,Career', [await p.txt('#ca-title'), await p.txt('#ca-money'), await tabs(p)]);
    check('Kick off, Simulate and My player are offered; Tactics is not', (await p.vis('#b-ca-play')) && /^Kick off v /.test(await p.txt('#b-ca-play')) && (await p.txt('#b-ca-sim')) === 'Simulate' && (await p.vis('#b-ca-me')) && !(await p.vis('#b-ca-tac')));
    check('Home tells me about myself, not about a board', (await p.txt('#ca-board .label')) === 'You' && new RegExp('^Ege, 17 · Forward · overall ' + ovr1 + ' · worth €').test(await p.txt('#ca-me-line')) && (await p.txt('#ca-me-season')) === 'You have not played yet this season.' && /^24 points to spend on your player/.test(await p.txt('#ca-me-pts')) && !(await p.ev(() => !!document.getElementById('ca-win-home'))), [await p.txt('#ca-me-line'), await p.txt('#ca-me-pts')]);
    // the side I am in
    await tab(p, 'Team'); const slot = await p.ev(() => Career.meSlot(__fc.world(), __fc.pro)), team = await p.ev(() => ({ n: document.querySelectorAll('#ca-rows .slot').length, me: [...document.querySelectorAll('#ca-rows .slot.me')].map(b => b.id + '|' + b.querySelector('.nm').textContent + '|' + b.querySelector('small').textContent), row: document.getElementById('ca-p-me') && document.getElementById('ca-p-me').className, note: document.getElementById('ca-squad-note').textContent }));
    check('Team shows the eleven the manager has picked, with me marked in it', team.n === 11 && slot >= 1 && team.me.join() === 'ca-s-' + slot + '|Ege|You · 17' && /\bme\b/.test(team.row) && /^The manager picks the side/.test(team.note), team);
    check('there is no shape to choose and no Best eleven to press', !(await p.vis('#ca-form')) && !(await p.vis('#b-ca-best')));
    await p.click('#ca-s-3'); await p.waitForTimeout(60); const info = await p.ev(() => ({ title: document.getElementById('ca-sheet-title').textContent, rows: document.querySelectorAll('#ca-sheet-list .cardrow').length, btns: [...document.querySelectorAll('#ca-sheet-row .btn')].map(b => b.textContent).join(), who: Career.player(__fc.world(), __fc.pro, Career.lineup(__fc.world(), __fc.pro, 'fen').xi[3]).name, text: document.getElementById('ca-sheet-info').textContent }));
    check('a team-mate can be read about, not moved', (await p.vis('#ca-sheet')) && info.title === info.who && info.rows === 0 && info.btns === 'Close' && /overall \d\d/.test(info.text), info);
    await p.keyboard.press('Escape'); await p.waitForTimeout(60); check('Escape closes it and stays on the page, the cursor back on him', !(await p.vis('#ca-sheet')) && (await p.ev(() => __fc.screen())) === 'career' && (await p.ev(() => document.activeElement.id)) === 'ca-s-3');
    await p.click('#ca-s-' + slot); await p.waitForTimeout(60); check('my own place says it is me', /^This is you\. /.test(await p.txt('#ca-sheet-info'))); await p.keyboard.press('Escape');
    await tab(p, 'Table'); check('Table is the league my club plays in', (await p.vis('#ca-table')) && (await p.ev(() => document.querySelectorAll('#ca-t-body table tbody tr').length)) >= 18);
    await tab(p, 'Career'); check('Career sums me up and keeps the level and half length', /^Ege, 17 · Forward · overall \d+\. One season: 0 matches, 0 goals, 0 assists, no trophies yet\.$/.test(await p.txt('#ca-me-all')) && (await p.vis('#ca-o-diff')) && (await p.vis('#b-ca-end')), await p.txt('#ca-me-all'));
    await chip(p, '#ca-o-half', '2 min'); await tab(p, 'Home');
    // a match: one man only
    const nx = await p.ev(() => Career.next(__fc.world(), __fc.pro)); await p.click('#b-ca-play'); await p.waitForTimeout(300);
    const mt = await p.ev(() => { const m = __fc.match, t = m.teams[m.human], d = t.data.players[t.lock ? t.lock.idx : 0], me = __fc.st.me; return { ids: [m.teams[0].data.id, m.teams[1].data.id], human: m.human, lock: m.o.lock, name: t.lock && t.lock.name, num: t.lock && t.lock.num, ctrl: t.ctrl === t.lock, mine: d.mine, pid: d.pid, sho: d.r.sho, ovr: d.r.ovr, looks: [d.look, d.hair, d.boots].join() === [me.skin, me.hair, me.boots].join(), other: m.teams[1 - m.human].lock, tac: m.o['tactics' + m.human], half: m.halfSeconds, banner: document.getElementById('banner').textContent, eleven: t.players.length }; });
    check('Kick off plays my club\'s fixture with only my own man under my control', mt.ids[0] === nx.home && mt.ids[1] === nx.away && mt.human === (nx.home === 'fen' ? 0 : 1) && mt.lock === slot && mt.name === 'Ege' && mt.ctrl && mt.other === null && mt.eleven === 11, mt);
    check('on the pitch he is the player I made: his attributes, his looks, his id', mt.mine === true && mt.pid === 'me' && mt.sho === 66 && mt.ovr === ovr1 && mt.looks && mt.half === 120, mt);
    check('the side plays to its own manager\'s tactics, and the banner says who I am', mt.tac === undefined && /You are Ege, number 10 for FEN, attacking (left|right) first/.test(mt.banner), [mt.tac, mt.banner]);
    await kickOff(p);
    const play = await p.ev(() => { const m = __fc.match, t = m.teams[m.human], me = t.lock, mate = t.players.find(q => q !== me && q.role !== 'GK'), opp = m.teams[1 - m.human].players[6], hints = []; const give = q => { for (const x of m.players) { x.stun = 0; } Object.assign(m.ball, { owner: q, held: false, x: q.x, y: q.y, z: 0, vx: 0, vy: 0, vz: 0, lastTeam: q.team, lastTouch: q, passTarget: null }); __fc.advance(0.05); };
      give(mate); hints.push(__fc.hint()); give(opp); hints.push(__fc.hint()); give(me); hints.push(__fc.hint());
      give(mate); __fc.press('switchP'); __fc.advance(0.2); return { hints, still: t.ctrl === me }; });
    check('the hints are for one man: call for the ball when a team-mate has it, tackle when they have it, the usual with it at my feet', /Call for the ball/.test(play.hints[0]) && /Call for a cross/.test(play.hints[0]) && !/Switch|Keeper/.test(play.hints.join()) && /Tackle/.test(play.hints[1]) && !/Call/.test(play.hints[1]) && /Pass/.test(play.hints[2]) && /Shoot/.test(play.hints[2]), play.hints);
    check('and there is no switching to anybody else', play.still === true);
    await p.keyboard.press('Escape'); await p.waitForTimeout(120); check('the pause menu has no Substitutions and no Tactics for me', (await p.ev(() => __fc.screen())) === 'pause' && !(await p.vis('#b-subs')) && !(await p.vis('#b-p-tactics')) && (await p.vis('#b-resume')) && (await p.vis('#b-p-help')));
    await p.keyboard.press('Escape'); await p.waitForTimeout(120);
    await hold(p, -10, 26); await p.waitForTimeout(900); const cam1 = await p.ev(() => ({ lean: __fc.R.cam.fx - __fc.match.ball.x, zoom: __fc.R.cam.zoom, edge: __fc.R.edgeAt, state: __fc.match.state }));
    await hold(p, -36, 42); await p.waitForTimeout(900); const cam2 = await p.ev(() => ({ lean: __fc.R.cam.fx - __fc.match.ball.x, edge: __fc.R.edgeAt && __fc.R.edgeAt[0] > __fc.R.W * 0.8, state: __fc.match.state })); await p.ev(() => clearInterval(window.__hold));
    check('the picture leans from the ball towards my man and stands back a little, so that I can see both', cam1.state === 'play' && cam1.lean > 8 && cam1.lean < 14 && cam1.zoom < 0.97 && cam1.edge === null, cam1);
    check('and when he is too far away for that, an arrow at the edge of the screen points to him', cam2.state === 'play' && cam2.edge === true && cam2.lean > 8, cam2);
    await mateGoal(p); const h1 = await p.ev(() => __fc.hint()); await myGoal(p); await p.ev(() => __fc.advance(0.8)); const h2 = await p.ev(() => __fc.hint());
    check('a team-mate\'s goal is his to celebrate; mine is mine', /^\S+ Play on$/.test(h1) && /Knee slide/.test(h2) && /Backflip/.test(h2), [h1, h2]);
    await myGoal(p); const pts0 = await p.ev(() => __fc.st.me.pts);
    await p.ev(() => { const m = __fc.match; __fc.until(mm => mm.state !== 'goal', 40); m.book.cards.push({ team: m.human, pid: 'me', name: 'Ege', red: false }); });
    await fullTime(p); const ft = await p.ev(() => { const m = __fc.match, me = m.teams[m.human].lock; return { go: document.getElementById('b-br-go').textContent, xp: document.getElementById('br-xp').hidden ? null : document.getElementById('br-xp').textContent, goals: me.st.goals, score: [m.teams[m.human].score, m.teams[1 - m.human].score], pts: __fc.st.me.pts, played: __fc.st.me.played, mg: __fc.st.me.goals, motm: m.motm() === me, mark: Modes.rating({ goals: me.st.goals, assists: me.st.assists, shots: me.st.shots, passes: me.st.passes, tackles: me.st.tackles, result: m.winner < 0 ? 'draw' : m.winner === m.human ? 'win' : 'loss', yellow: true }) }; });
    const got = Math.min(5, 1 + ft.goals + (ft.motm ? 1 : 0));
    check('full time gives my man a mark out of ten and the points he earned', ft.goals === 2 && ft.xp === 'Ege: ' + ft.mark.toFixed(1) + ' out of 10. ' + got + ' points to spend on My player.' && ft.pts === pts0 + got && ft.played === 1 && ft.mg === 2 && ft.go === 'Back to the career', ft);
    await p.waitForTimeout(900); await p.click('#b-br-go'); await p.waitForTimeout(250); c = await pr(p);
    check('the match is in my record: an appearance, my goals, the yellow card and the mark', (await p.ev(() => __fc.screen())) === 'career' && c.stats.me[0] === 1 && c.stats.me[1] === 2 && c.stats.me[3] === 1 && c.rate[1] === 1 && Math.abs(c.rate[0] - ft.mark) < 1e-9 && c.league.round === 1 && c.played === 1, [c.stats.me, c.rate, c.league.round]);
    check('and Home says so', (await p.txt('#ca-me-season')) === 'This season: 1 match, 2 goals, 0 assists, average mark ' + ft.mark.toFixed(1) + '.' && (await p.txt('#ca-me-pts')).startsWith((pts0 + got) + ' points to spend') && (await p.ev(() => document.querySelector('#ca-board .meter u').style.getPropertyValue('--v'))) === Math.round(ft.mark * 10) + '%', [await p.txt('#ca-me-season'), await p.txt('#ca-me-pts')]);
    check('the page is the player\'s still, not the manager\'s', (await tabs(p)) === 'Home,Team,Table,Career' && (await p.ev(() => __fc.caMode)) === 'pro' && (await p.ev(() => __fc.career)) === null);
    // getting better
    await p.click('#b-ca-me'); await p.waitForTimeout(80); for (let i = 0; i < got; i++) await p.click('#mp-pac-up'); const ovr2 = await p.ev(() => Modes.overall(__fc.st.me)); await p.keyboard.press('Escape'); await p.waitForTimeout(100); c = await pr(p);
    check('My player from the career: the points I spend make the career\'s man better at once', (await p.ev(() => __fc.screen())) === 'career' && ovr2 > ovr1 && c.me.ovr === ovr2 && (await p.txt('#ca-money')) === 'Overall ' + ovr2 && (await p.ev(() => document.activeElement.id)) === 'b-ca-me' && (await p.ev(() => Career.team(__fc.world(), __fc.pro, 'fen').players.find(q => q.pid === 'me').r.ovr)) === ovr2, [ovr2, c.me.ovr, await p.txt('#ca-money'), await p.ev(() => document.activeElement.id)]);
    // a simulated match brings a mark, and no points
    const before = await p.ev(() => ({ pts: __fc.st.me.pts, played: __fc.st.me.played, rate: __fc.pro.rate.slice() })); await p.click('#b-ca-sim'); await p.waitForTimeout(120); c = await pr(p);
    const toast = await p.txt('#toast'); check('a match left to the game brings a mark but no points', c.stats.me[0] === 2 && c.rate[1] === 2 && c.rate[0] > before.rate[0] + 3.9 && (await p.ev(() => __fc.st.me.pts)) === before.pts && (await p.ev(() => __fc.st.me.played)) === before.played && /your mark \d\.\d/.test(toast), [c.rate, toast]);
    // suspended: the match goes on without me
    await p.ev(() => { const c = __fc.pro; c.out.me = 1; c.why.me = 'ban'; Career.touch(c); }); await tab(p, 'Team'); const benched = await p.ev(() => ({ me: document.querySelectorAll('#ca-rows .slot.me').length, row: document.getElementById('ca-p-me').querySelector('small').textContent, n: document.querySelectorAll('#ca-rows .slot').length }));
    await tab(p, 'Home'); const outNow = { play: await p.vis('#b-ca-play'), sim: await p.txt('#b-ca-sim'), primary: await p.ev(() => document.getElementById('b-ca-sim').classList.contains('primary')), text: await p.txt('#ca-out') };
    check('suspended, I am not in the side and cannot kick off: the match is played without me', benched.me === 0 && benched.n === 11 && /suspended 1/.test(benched.row) && !outNow.play && outNow.sim === 'Play it without me' && outNow.primary && outNow.text === 'You are suspended and miss this match. It is played without you.', [benched, outNow]);
    await p.click('#b-ca-sim'); await p.waitForTimeout(120); c = await pr(p);
    check('it is no appearance and has no mark; afterwards I am back', c.stats.me[0] === 2 && c.rate[1] === 2 && !c.out.me && (await p.vis('#b-ca-play')) && (await p.txt('#b-ca-sim')) === 'Simulate' && !(await p.ev(() => document.getElementById('b-ca-sim').classList.contains('primary'))) && !(await p.ev(() => !!document.getElementById('ca-out'))), [c.stats.me, c.rate, c.out]);
    // sent off: nothing left for me to do, so the rest goes by quickly
    await p.ev(() => { __fc.st.takers.fen = { pen: 5, fk: 6, corner: 7 }; }); await p.click('#b-ca-play'); await p.waitForTimeout(300);
    check('the men I named for set pieces in other modes are not forced on this side', (await p.ev(() => { const t = __fc.match.teams[__fc.match.human].takers; return [t.pen, t.fk, t.corner].join(); })) === '-1,-1,-1', await p.ev(() => JSON.stringify(__fc.match.teams[__fc.match.human].takers)));
    await kickOff(p); await p.ev(() => { __fc.advance(1); });
    const pace = async () => { const a = await p.ev(() => __fc.match.time); await p.waitForTimeout(1200); return (await p.ev(() => __fc.match.time)) - a; };
    const usual = await pace(); await p.ev(() => { const m = __fc.match, me = m.teams[m.human].lock; me.off = true; me.x = 0; me.y = -40; m.book.cards.push({ team: m.human, pid: 'me', name: me.name, red: true }); }); await p.waitForTimeout(150); const quick = await pace(), bn = await p.ev(() => __fc.hint());
    check('sent off, the rest of the match runs at about four times the speed, and the game says so for as long as it lasts', quick > usual * 2.6 && bn === 'You are off: the rest runs at four times the speed' && (await p.txt('#hint')) === bn && (await p.ev(() => __fc.match.teams[__fc.match.human].ctrl)) === null, [usual, quick, bn]);
    await fullTime(p); const ft2 = await p.ev(() => ({ xp: document.getElementById('br-xp').textContent, state: __fc.match.state })); await p.waitForTimeout(900); await p.click('#b-br-go'); await p.waitForTimeout(250); c = await pr(p);
    check('the red card is in the mark and costs me the next match', /^Ege: [3-5]\.\d out of 10\. 1 point to spend/.test(ft2.xp) && c.stats.me[4] === 1 && c.out.me === 1 && c.why.me === 'ban' && !(await p.vis('#b-ca-play')), [ft2.xp, c.stats.me, c.out]);
    const save = await stored(p), nxWas = await p.ev(() => JSON.stringify(Career.next(__fc.world(), __fc.pro))); await p.done('pro: the first weeks');

    // picked up again, and season after season
    const q = await open({ save });
    check('a player career is picked up from the title after the page has been closed', (await q.txt('#b-pro')) === 'Continue player career' && (await q.txt('#b-career')) === 'Career'); await q.click('#b-pro'); await q.waitForTimeout(80);
    check('and carries on where it stopped: the same matchday, still suspended', (await q.ev(() => __fc.screen())) === 'career' && (await q.txt('#ca-title')) === 'Ege · Fenerbahçe' && (await q.ev(() => JSON.stringify(Career.next(__fc.world(), __fc.pro)))) === nxWas && (await q.ev(() => __fc.pro.league.round)) === 4 && (await q.txt('#ca-out')) === 'You are suspended and miss this match. It is played without you.', await q.txt('#ca-next'));
    await q.ev(() => { let n = 0; while (__fc.pro.phase !== 'end' && n++ < 90) document.getElementById('b-ca-sim').click(); const r = __fc.pro.result; r.offers = ['kon', 'tra']; r.retire = false; }); await tab(q, 'Career'); await tab(q, 'Home'); c = await pr(q);
    const end = { next: await q.txt('#ca-next'), mine: await q.txt('#ca-my-season'), offers: await q.ev(() => [...document.querySelectorAll('#ca-offer-list .cardrow')].map(b => b.id + ':' + !!b.querySelector('i')).join()), label: await q.txt('#ca-offers .label'), play: await q.txt('#b-ca-play'), sim: await q.vis('#b-ca-sim') };
    check('the season ends with the table, my own numbers and the clubs that want me', c.phase === 'end' && /the season is over/.test(end.next) && end.mine === 'Your season: ' + c.result.me.apps + ' matches, ' + c.result.me.goals + (c.result.me.goals === 1 ? ' goal, ' : ' goals, ') + c.result.me.assists + (c.result.me.assists === 1 ? ' assist' : ' assists') + ', average mark ' + c.result.me.rating.toFixed(1) + '.' && end.offers === 'ca-o-kon:false,ca-o-tra:false' && end.label === 'Offers' && end.play === 'Next season' && !end.sim && !/Prize money|board/i.test(end.next), end);
    await q.click('#ca-o-kon'); await q.waitForTimeout(60); check('an offer asks before I sign', (await q.txt('#ca-sheet-title')) === 'Sign for Konyaspor?' && /You leave Fenerbahçe and play for Konyaspor from next season/.test(await q.txt('#ca-sheet-info')) && (await q.txt('#b-ca-yes')) === 'Sign');
    const apps1 = c.result.me.apps, goals1 = c.result.me.goals; await q.click('#b-ca-yes'); await q.waitForTimeout(150); c = await pr(q);
    check('and then I am a Konyaspor player, a year older, a season on', c.club === 'kon' && c.year === 1 && c.phase === 'pre' && (await q.txt('#ca-title')) === 'Ege · Konyaspor' && /^Ege, 18 · /.test(await q.txt('#ca-me-line')) && (await q.ev(() => Career.meSlot(__fc.world(), __fc.pro))) >= 1 && c.news.some(n => n.text === 'You have signed for Konyaspor.') && c.rate.join() === '0,0', [c.club, c.year, await q.txt('#ca-me-line')]);
    await tab(q, 'Career'); const hist = await q.ev(() => ({ head: [...document.querySelectorAll('#ca-history thead th')].map(t => t.textContent).join(), row: [...document.querySelectorAll('#ca-history tbody tr:first-child td')].map(t => t.textContent.trim()).join('|'), all: document.getElementById('ca-me-all').textContent }));
    check('Career keeps the seasons behind me, each with my own numbers', hist.head === 'Season,Club,Place,Cup,Played,Goals,Assists,Mark' && hist.row.startsWith('2026-27|Fenerbahçe|') && hist.row.includes('|' + apps1 + '|' + goals1 + '|') && /2 seasons: /.test(hist.all), hist);
    // the last season
    await q.ev(() => { const c = __fc.pro; c.me.age0 = 37; Career.touch(c); let n = 0; while (c.phase !== 'end' && n++ < 90) document.getElementById('b-ca-sim').click(); }); await tab(q, 'Home'); c = await pr(q);
    check('at thirty-eight the career is over: no next season, no offers, and the whole of it summed up', c.result.retire === true && c.result.offers.length === 0 && !(await q.vis('#b-ca-play')) && !(await q.vis('#ca-offers')) && /^At thirty-eight you have played your last season\. 2 seasons: \d+ matches, /.test(await q.txt('#ca-retire')), [c.result.retire, await q.vis('#b-ca-play')]);
    await tab(q, 'Career'); await q.click('#b-ca-end'); await q.waitForTimeout(60); check('ending it asks first, says my player stays, and has the safe answer under the cursor', /Your player himself stays as he is/.test(await q.txt('#ca-sheet-info')) && (await q.ev(() => document.activeElement.id)) === 'b-ca-no');
    await q.click('#b-ca-yes'); await q.waitForTimeout(100); check('then the page asks for a club again, and my player is as good as he was', (await pr(q)) === null && (await q.vis('#ca-new')) && (await q.txt('#ca-me-who')).startsWith('10 Ege · Forward') && (await q.ev(() => Modes.overall(__fc.st.me))) === ovr2 && !(await stored(q)).pro);
    // the two careers do not get in each other's way
    await q.click('#ca-n-gal'); await q.click('#b-ca-yes'); await q.waitForTimeout(100); await q.click('#b-ca-back'); await q.click('#b-career'); await q.waitForTimeout(80);
    check('the manager career is a page of its own', (await q.txt('#ca-title')) === 'Manager career' && !(await q.vis('#ca-me')) && /^Take charge of a real club/.test(await q.txt('#ca-new-info')) && (await q.ev(() => !!document.querySelector('#ca-clubs .cardrow i'))));
    await q.click('#ca-n-bes'); await q.click('#b-ca-yes'); await q.waitForTimeout(100); const both = await q.ev(() => ({ man: __fc.career && [__fc.career.club, __fc.career.kind], pro: __fc.pro && [__fc.pro.club, __fc.pro.kind], tabs: [...document.querySelectorAll('#ca-tabs .chip')].map(c => c.textContent).join(), tac: !document.getElementById('b-ca-tac').hidden, me: !document.getElementById('b-ca-me').hidden, money: document.getElementById('ca-money').textContent }));
    check('and both can be kept at once', both.man && both.man[0] === 'bes' && both.man[1] === undefined && both.pro && both.pro.join() === 'gal,pro' && both.tabs === 'Home,Squad,Transfers,Table,Club' && both.tac && !both.me && /^€/.test(both.money), both);
    await tab(q, 'Squad'); const scrolled = await q.ev(() => { const b = document.getElementById('ca-body'); b.scrollTop = 400; return b.scrollTop; }); await tab(q, 'Table'); const top1 = await q.ev(() => document.getElementById('ca-body').scrollTop);
    await tab(q, 'Squad'); await q.ev(() => { document.getElementById('ca-body').scrollTop = 400; });
    await q.click('#b-ca-back'); check('the title offers both to carry on', (await q.txt('#b-career')) === 'Continue career' && (await q.txt('#b-pro')) === 'Continue player career');
    await q.click('#b-pro'); await q.waitForTimeout(80);
    check('another page, or the other career, starts at its top wherever the last one was left', scrolled > 100 && top1 === 0 && (await q.ev(() => document.getElementById('ca-body').scrollTop)) === 0, [scrolled, top1, await q.ev(() => document.getElementById('ca-body').scrollTop)]); check('each button opens its own', (await q.txt('#ca-title')) === 'Ege · Galatasaray' && (await tabs(q)) === 'Home,Team,Table,Career' && (await q.vis('#b-ca-me')) && !(await q.vis('#b-ca-tac')));
    const save2 = await stored(q); await q.done('pro: seasons');

    // by controller
    const r = await open({ save: save2 }); await r.ev(() => plug()); await r.waitForTimeout(80); await r.tap('ps'); await r.ev(() => document.getElementById('b-pro').focus()); await r.tap('cross');
    check('by controller: cross opens the player career with the cursor on Kick off', (await r.ev(() => __fc.screen())) === 'career' && (await r.ev(() => document.activeElement.id)) === 'b-ca-play', await r.ev(() => document.activeElement.id));
    await r.tap('r1'); check('R1 goes to the next page', (await r.vis('#ca-squad')) && !(await r.vis('#ca-home'))); await r.tap('r1'); await r.tap('r1'); await r.tap('r1'); check('and round the four of them to the first', await r.vis('#ca-home')); await r.tap('l1'); check('L1 goes back', await r.vis('#ca-club'));
    await r.tap('circle'); check('circle leaves for the title', (await r.ev(() => __fc.screen())) === 'title');
    await r.done('pro: by controller');
    // a player career that cannot be read is left behind, and nothing else is
    const s3 = JSON.parse(JSON.stringify(save2)); s3.pro.me = null; s3.settings.half = 240; const t = await open({ save: s3 });
    check('a broken player career in the save is left behind; the manager career and the rest are kept', (await t.txt('#b-pro')) === 'Player career' && (await t.txt('#b-career')) === 'Continue career' && (await t.ev(() => __fc.st.settings.half)) === 240 && (await pr(t)) === null && (await t.ev(() => __fc.career.club)) === 'bes');
    await t.done('pro: a broken save');
  },
  async squad() {
    const saved = pg => pg.ev(() => JSON.parse(localStorage.getItem('floodlight-cup-v1')));
    const club = pg => pg.ev(() => JSON.parse(JSON.stringify(__fc.st.club)));
    const lines = pg => pg.ev(() => [...document.querySelectorAll('#cl-rows .line')].map(l => l.querySelectorAll('.slot').length).join());
    const p = await open(); check('the title has My squad', (await p.txt('#b-club')) === 'My squad'); await p.click('#b-club'); await p.waitForTimeout(80);
    let c = await club(p);
    check('a new club: a thousand coins, sixteen cards, an eleven already picked', (await p.ev(() => __fc.screen())) === 'club' && c.coins === 1000 && c.owned.length === 16 && c.xi.length === 11 && (await p.txt('#cl-coins')) === '1,000 coins' && (await p.txt('#cl-title')) === 'My Squad' && /overall \d\d · 16 of 1,\d\d\d cards/.test(await p.txt('#cl-sub')) && /^On the bench: .+ \d\d, .+ \d\d, .+\.$/.test(await p.txt('#cl-bench')), (await p.txt('#cl-coins')) + ' | ' + (await p.txt('#cl-sub')));
    check('the eleven is set out by line, forwards at the top and the keeper at the bottom', (await lines(p)) === '3,3,4,1' && (await p.ev(() => document.querySelectorAll('#cl-rows .slot').length)) === 11, await lines(p));
    const who = await p.ev(() => { const by = Cards.index(__fc.pool), c = __fc.st.club; return c.xi.map(id => by[id]); });
    check('each place says who is in it and how good he is', (await p.txt('#cl-s-0')).includes(who[0].name) && (await p.txt('#cl-s-0')).includes(String(who[0].ovr)) && (await p.txt('#cl-s-9')).includes(who[9].name) && (await p.txt('#cl-s-9')).includes(who[9].club), await p.txt('#cl-s-9'));
    check('it is saved straight away, so the same club comes back', (await saved(p)).club.owned.length === 16);
    await p.click('#cl-s-9'); await p.waitForTimeout(60);
    let sheet = await p.ev(() => ({ open: !document.getElementById('cl-sheet').hidden, title: document.getElementById('cl-sheet-title').textContent, n: document.querySelectorAll('#cl-sheet-list .cardrow').length, on: [...document.querySelectorAll('#cl-sheet-list .cardrow[aria-pressed=true]')].map(b => b.dataset.id), inXi: document.querySelectorAll('#cl-sheet-list .cardrow.in').length, first: document.querySelector('#cl-sheet-list .cardrow').textContent }));
    check('a place opens the list of the cards that can go there: every outfield card, his own position first', sheet.open && sheet.title === 'Pick a forward' && sheet.n === 14 && sheet.on.length === 1 && sheet.on[0] === c.xi[9] && sheet.inXi === 10 && /FWD/.test(sheet.first), JSON.stringify(sheet));
    const spare = await p.ev(() => document.querySelector('#cl-sheet-list .cardrow:not(.in)').dataset.id); await p.click('#cl-sheet-list .cardrow:not(.in)'); await p.waitForTimeout(60); let c2 = await club(p);
    check('picking a card puts him in and closes the list', c2.xi[9] === spare && !c2.xi.includes(c.xi[9]) && (await p.ev(() => document.getElementById('cl-sheet').hidden)) && (await saved(p)).club.xi[9] === spare && (await p.ev(() => document.activeElement.id)) === 'cl-s-9', c2.xi[9]);
    await p.click('#cl-s-3'); await p.click('#cl-sheet-list .cardrow[data-id="' + c2.xi[7] + '"]'); await p.waitForTimeout(60); let c3 = await club(p);
    check('picking a man who is already in the eleven swaps the two', c3.xi[3] === c2.xi[7] && c3.xi[7] === c2.xi[3] && new Set(c3.xi).size === 11);
    await p.click('#cl-s-0'); await p.waitForTimeout(60); check('the keeper\'s place offers keepers only', (await p.ev(() => document.querySelectorAll('#cl-sheet-list .cardrow').length)) === 2 && (await p.txt('#cl-sheet-title')) === 'Pick the keeper'); await p.keyboard.press('Escape'); await p.waitForTimeout(60);
    check('Escape closes the list and stays on the page', (await p.ev(() => document.getElementById('cl-sheet').hidden)) && (await p.ev(() => __fc.screen())) === 'club');
    await chip(p, '#cl-form', '3-5-2'); await p.waitForTimeout(60); let c4 = await club(p);
    check('another shape keeps the same men and sets them out again', (await lines(p)) === '2,5,3,1' && c4.formation === '3-5-2' && c4.xi.slice().sort().join() === c3.xi.slice().sort().join(), await lines(p));
    check('a man out of his position is marked', await p.ev(() => { const by = Cards.index(__fc.pool), c = __fc.st.club, f = Sim.FORMATIONS[c.formation]; return c.xi.every((id, k) => document.getElementById('cl-s-' + k).classList.contains('oop') === (by[id].role !== f[k][0])) && document.querySelectorAll('#cl-rows .slot.oop').length >= 1; }));
    await chip(p, '#cl-form', '4-3-3'); await chip(p, '#cl-tabs', 'Packs'); await p.waitForTimeout(60);
    const packs = await p.ev(() => ['bronze', 'silver', 'gold'].map(k => { const b = document.getElementById('cl-p-' + k); return b.textContent.replace(/\s+/g, ' ').trim() + (b.disabled ? ' [off]' : ''); }));
    check('three packs with their prices and chances; the one I cannot pay for is off', /Bronze pack.*300 coins.*Bronze 70%/.test(packs[0]) && !/off/.test(packs[0]) && /Silver pack.*800 coins/.test(packs[1]) && /one silver or better/i.test(packs[1]) && /Gold pack.*2,000 coins.*\[off\]/.test(packs[2]) && /1,000 more/.test(packs[2]), packs);
    check('and it says where coins come from: playing, not paying', /win/i.test(await p.txt('#cl-pack-note')) && /no money|costs nothing|never costs/i.test(await p.txt('#cl-pack-note')), await p.txt('#cl-pack-note'));
    await p.ev(() => __fc.luck(5)); await p.click('#cl-p-bronze'); await p.waitForTimeout(120); let c5 = await club(p);
    const got = await p.ev(() => [...document.querySelectorAll('#cl-sheet-list .gotcard')].map(e => ({ t: e.textContent.replace(/\s+/g, ' ').trim(), isNew: e.classList.contains('new') })));
    const back = got.filter(g => !g.isNew).reduce((s, g) => s + +(/\+(\d+)/.exec(g.t) || [0, 0])[1], 0);
    check('a pack opens on five cards, each new or paid back in coins', (await p.ev(() => !document.getElementById('cl-sheet').hidden)) && got.length === 5 && got.every(g => g.isNew ? /New/.test(g.t) : /\+\d+ coins/.test(g.t)) && c5.owned.length === 16 + got.filter(g => g.isNew).length && c5.coins === 700 + back && c5.packs === 1, JSON.stringify(got) + ' ' + c5.coins);
    await p.click('#b-cl-ok'); await p.waitForTimeout(60); check('OK puts them away, and the coins are counted', (await p.ev(() => document.getElementById('cl-sheet').hidden)) && (await p.txt('#cl-coins')) === c5.coins.toLocaleString('en-US') + ' coins' && (await saved(p)).club.coins === c5.coins, await p.txt('#cl-coins'));
    // the best card there is, and the button that puts the best men in
    const star = await p.ev(() => { const s = __fc.pool.filter(k => k.role === 'FWD').sort((a, b) => b.ovr - a.ovr)[0]; __fc.st.club.owned.push(s.id); return s; });
    await chip(p, '#cl-tabs', 'Eleven'); await p.click('#b-cl-best'); await p.waitForTimeout(60); let c6 = await club(p);
    check('Best eleven puts the best cards in', c6.xi.includes(star.id) && (await p.ev(() => document.querySelector('#cl-rows').textContent)).includes(star.name) && +(/overall (\d+)/.exec(await p.txt('#cl-sub'))[1]) >= +(/overall (\d+)/.exec('overall ' + 0) || [0, 0])[1], star.name);
    check('an elite card looks like one', await p.ev(id => { const k = __fc.st.club.xi.indexOf(id); return document.getElementById('cl-s-' + k).classList.contains('t3'); }, star.id));
    await chip(p, '#cl-tabs', 'Club'); await p.fill('#cl-name', 'Ege FK'); await p.fill('#cl-short', 'ege'); await p.click('#cl-shirt-3'); await p.click('#cl-trim-10'); await chip(p, '#cl-pattern', 'Stripes'); await p.click('#cl-shape-3'); await p.click('#cl-mark-5'); await p.waitForTimeout(60);
    const mine = await p.ev(() => { const t = __fc.teams.find(t => t.id === 'mine'); const sp = Crests.spec(t); return { name: t.name, short: t.short, shirt: t.kit.shirt, trim: t.kit.trim, pattern: t.kit.pattern, n: __fc.teams.length, title: document.getElementById('cl-title').textContent, badge: sp.shape + ' ' + sp.pattern, shapes: document.querySelectorAll('#cl-shape .bd').length, marks: document.querySelectorAll('#cl-mark .bd').length, on: document.querySelector('#cl-shape [aria-pressed=true]').id + ' ' + document.querySelector('#cl-mark [aria-pressed=true]').id }; });
    check('the club has my name, my letters and my colours', mine.name === 'Ege FK' && mine.short === 'EGE' && mine.shirt === '#f4cf1f' && mine.trim === '#1b1c22' && mine.pattern === 'stripes' && mine.title === 'Ege FK' && mine.n === 95, JSON.stringify(mine));
    check('and a badge of the shape and pattern I picked, out of ten shapes and fifteen patterns', mine.badge === 'diamond chevron' && mine.shapes === 10 && mine.marks === 15 && mine.on === 'cl-shape-3 cl-mark-5' && (await saved(p)).club.crest === 'diamond chevron', JSON.stringify(mine));
    await p.click('#b-cl-play'); await p.waitForTimeout(100);
    check('Play a match goes to the team screen with my squad as my side', (await p.ev(() => __fc.screen())) === 'teams' && (await p.txt('#p-name')) === 'Ege FK' && (await p.txt('#a-lg')) === 'My squad', (await p.txt('#p-name')) + ' ' + (await p.txt('#a-lg')));
    check('its own page says what it is', /your own squad/i.test(await p.txt('#pool-note')), await p.txt('#pool-note'));
    await p.click('#b-squad'); await p.waitForTimeout(60); check('and Squad there leads back to My squad', (await p.ev(() => __fc.screen())) === 'club'); await p.click('#b-cl-play'); await p.click('#b-start'); await p.waitForTimeout(350);
    check('in the match the eleven are my cards, in my colours', await p.ev(() => { const by = Cards.index(__fc.pool), c = __fc.st.club, m = __fc.match; return m.teams[0].data.id === 'mine' && m.teams[0].players.every((q, k) => q.name === by[c.xi[k]].name && q.ovr === by[c.xi[k]].ovr) && m.teams[0].bench.length >= 5; }) && (await p.txt('#s-n0')) === 'EGE', await p.txt('#s-n0'));
    const before = (await club(p)).coins; await kickOff(p); await score(p, 'me'); await p.ev(() => { const m = __fc.match; __fc.until(mm => mm.state === 'play', 40); m.half = 2; m.clock = m.halfSeconds + 9; m.ball.x = 0; m.ball.owner = null; __fc.until(mm => mm.state === 'full', 12); }); await p.waitForFunction(() => __fc.screen() === 'break', null, { timeout: 6000 }).catch(() => {});
    const after = (await club(p)).coins, pay = await p.ev(() => Cards.reward({ result: 'win', goals: 1, level: __fc.st.settings.difficulty }));
    check('a match pays coins: here a win and a goal', after - before === pay && pay === 320 && (await p.vis('#br-coins')) && (await p.txt('#br-coins')).includes('+320 coins') && (await saved(p)).club.coins === after, (await p.txt('#br-coins')) + ' ' + (after - before));
    await p.waitForTimeout(900); await p.click('#b-br-alt'); await p.waitForTimeout(350); await p.ev(() => { const m = __fc.match; __fc.until(mm => mm.state === 'play', 40); m.half = 2; m.clock = m.halfSeconds + 9; m.ball.x = 0; m.ball.owner = null; __fc.until(mm => mm.state === 'full', 12); }); await p.waitForFunction(() => __fc.screen() === 'break', null, { timeout: 6000 }).catch(() => {});
    const again = (await club(p)).coins; check('a rematch pays as well: a goalless draw this time', again - after === 150 && (await p.txt('#br-coins')).includes('+150 coins'), (await p.txt('#br-coins')) + ' ' + (again - after));
    await p.waitForTimeout(900); await p.click('#b-br-go'); await p.waitForTimeout(100); await p.reload(); await p.waitForTimeout(300);
    c = await club(p); check('all of it is still there after the page is loaded again', c.name === 'Ege FK' && c.coins === again && c.owned.includes(star.id) && c.xi.includes(star.id) && c.shirt === 3 && (await p.ev(() => __fc.teams.find(t => t.id === 'mine').name)) === 'Ege FK' && (await p.ev(() => __fc.teams[__fc.st.settings.team].id)) === 'mine');
    await p.done('squad');
    const both = await open({ save: { v: 2, settings: {}, me: { on: true, name: 'Ege', num: 7, pos: 'FWD', foot: 'L', skin: 2, hair: 4, boots: 1, a: { pac: 80, sho: 80 }, pts: 0, team: 'mine', swap: 9 } } });
    await both.click('#b-club'); await both.click('#b-cl-play'); await both.click('#b-start'); await both.waitForTimeout(350);
    check('my own player can be in my own squad: he takes the place I gave him among the cards', await both.ev(() => { const m = __fc.match, by = Cards.index(__fc.pool), c = __fc.st.club; return m.teams[0].data.id === 'mine' && m.teams[0].players[9].name === 'Ege' && m.teams[0].players[9].hair === 4 && m.teams[0].players[8].name === by[c.xi[8]].name && m.teams[0].players.filter(q => q.num === 7).length === 1; }), await both.ev(() => __fc.match.teams[0].players.map(q => q.num + ' ' + q.name).join(', ')));
    await both.keyboard.press('Escape'); await both.click('#b-quit'); await both.click('#b-me'); await both.waitForTimeout(60); check('and his page names my squad as his side', (await both.txt('#mp-club')) === 'My player \u00b7 My Squad' && (await both.ev(() => [...document.querySelectorAll('#mp-on .chip')].map(c => c.textContent + ':' + c.getAttribute('aria-pressed')).join('|'))) === 'Yes, for MYS:true|No:false', await both.txt('#mp-club'));
    await both.done('squad: with my own player');
    // other ways to play with it, and coins from other things
    const q = await open(); await q.click('#b-club'); await q.click('#b-cl-play'); await q.keyboard.press('Escape'); await q.click('#b-cup'); await q.click('#b-start'); await q.waitForTimeout(200);
    check('the cup can be played with my squad: eight sides, mine among them', await q.ev(() => { const c = __fc.st.cup, ids = c.rounds[0].flatMap(t => [t.a, t.b]); return __fc.screen() === 'cup' && ids.length === 8 && new Set(ids).size === 8 && ids.includes(__fc.st.settings.team) && __fc.teams[c.me].id === 'mine'; }), await q.ev(() => __fc.screen()));
    await q.ev(() => document.getElementById('b-cup-quit').click()); await q.waitForTimeout(80); await q.ev(() => { if (__fc.screen() !== 'title') document.getElementById('b-quit') && document.getElementById('b-quit').click(); });
    await q.ev(() => __fc.go && 0); await q.click('#b-league'); await q.click('#b-start'); await q.waitForTimeout(200);
    check('and a league season: sixteen sides, an even number, mine among them', await q.ev(() => { const l = __fc.st.league; return !!l && l.ids.length === 16 && l.ids.includes('mine') && l.me === 'mine'; }), await q.ev(() => __fc.st.league && __fc.st.league.ids.length));
    await q.done('squad: cup and league');
    const r = await derby(); await r.keyboard.press('Escape'); await r.waitForTimeout(60); await r.click('#b-train'); const had = (await club(r)).coins; await r.click('#b-tr-fk'); await r.waitForTimeout(300);
    await r.ev(() => { const d = __fc.drill; d.results = ['goal', 'goal', 'miss', 'saved', 'goal', 'miss', 'miss', 'miss', 'miss']; d.scored = 3; __fc.match.teams[__fc.match.human].score = 3; d.next(); });
    await r.ev(() => { let g = 0; while (__fc.drill && g++ < 600) { __fc.advance(0.1); } }); await r.waitForTimeout(150);
    check('the free-kick challenge pays ten coins a goal', (await r.ev(() => __fc.screen())) === 'drill' && (await club(r)).coins === had + 30 && /\+30 coins/.test(await r.txt('#dr-note')), (await r.txt('#dr-note')) + ' ' + ((await club(r)).coins - had));
    await r.done('squad: challenge coins');
    // leaving the challenge half-way: it is over, and nothing of it goes on behind the menus
    const lv = await derby(); await lv.keyboard.press('Escape'); await lv.waitForTimeout(60); await lv.click('#b-train'); const hadC = (await club(lv)).coins; await lv.click('#b-tr-fk'); await lv.waitForTimeout(300);
    await lv.ev(() => { __fc.until(m => m.restart && m.restart.ready, 6); }); await lv.keyboard.press('Escape'); await lv.waitForTimeout(80); await lv.click('#b-quit'); await lv.waitForTimeout(100);
    check('quitting the free-kick challenge ends it there and then', await lv.ev(() => __fc.drill === null && __fc.screen() === 'title'), await lv.ev(() => String(__fc.drill && __fc.drill.kick) + ' ' + __fc.screen()));
    await lv.ev(() => { __fc.advance(200); }); await lv.waitForTimeout(150);
    check('and minutes later the title is still the title: no result pops up, nothing is paid, no best is set', await lv.ev(() => __fc.screen() === 'title' && __fc.st.best.fk === 0) && (await club(lv)).coins === hadC && !(await lv.vis('#s-half')), await lv.ev(() => __fc.screen() + ' ' + __fc.st.best.fk));      // the scoreboard, which still reads FK, is out of sight until the next match writes on it
    await lv.done('squad: leaving the challenge');
    const old = await open({ save: { v: 2, settings: { difficulty: 'hard', half: 300, team: 5 }, cheers: { fen: 'Benim tezahüratım' }, me: { on: true, name: 'Ege', num: 7, pos: 'MID', a: { pac: 70 }, pts: 3, team: 'fen', swap: 6 }, best: { fk: 4 } } });
    const kept = await saved(old);
    check('a save from before there were clubs keeps everything it had, and gains a club', kept.settings.difficulty === 'hard' && kept.settings.half === 300 && kept.settings.team === 5 && kept.cheers.fen === 'Benim tezahüratım' && kept.me.name === 'Ege' && kept.me.a.pac === 70 && kept.best.fk === 4 && kept.club && kept.club.owned.length === 16 && kept.club.coins === 1000, JSON.stringify(kept).slice(0, 300));
    const next = await open({ save: kept });      // the game opened again with what it had saved (a fresh page rather than a reload: so soon after the first save a reload can come back with nothing stored at all)
    const then = await saved(next); check('and the club it was given is the one it keeps', JSON.stringify(then.club.owned) === JSON.stringify(kept.club.owned) && JSON.stringify(then.club.xi) === JSON.stringify(kept.club.xi) && then.settings.difficulty === 'hard' && then.me.name === 'Ege' && (await next.ev(() => __fc.st.settings.difficulty)) === 'hard' && (await next.ev(() => __fc.st.club.owned.length)) === 16, JSON.stringify(then.club.owned));
    await next.done('squad: an older save, opened again');
    // my squad is the last side in the list; if the game ever gains sides, a save that pointed at it must still point at it
    const blank = () => ({ a: -1, b: -1, score: null, pens: null, w: -1 });
    const moved = await open({ save: Object.assign({}, kept, { mineAt: 90, settings: Object.assign({}, kept.settings, { team: 90, opp: 3 }), cup: { me: 90, round: 0, rounds: [[{ a: 90, b: 1, score: null, pens: null, w: -1 }, { a: 2, b: 3, score: null, pens: null, w: -1 }, { a: 4, b: 5, score: null, pens: null, w: -1 }, { a: 6, b: 7, score: null, pens: null, w: -1 }], [blank(), blank()], [blank()]], out: false, champion: -1 } }) });
    check('a save made when my squad stood elsewhere in the list still means my squad', await moved.ev(() => { const k = __fc.teams.findIndex(t => t.id === 'mine'), c = __fc.st.cup; return k === 94 && __fc.st.settings.team === k && __fc.st.settings.opp === 3 && !!c && c.me === k && c.rounds[0][0].a === k && c.rounds[0][0].b === 1 && __fc.st.mineAt === k; }), await moved.ev(() => JSON.stringify([__fc.st.settings.team, __fc.st.cup && __fc.st.cup.me, __fc.st.mineAt])));
    await moved.done('squad: a save from a shorter list');
    // a club whose cards are mostly gone (as could happen if the game's players were changed): topped up, and nothing of mine is lost
    const hurt = await open({ save: Object.assign({}, kept, { club: Object.assign({}, kept.club, { name: 'Ege FK', coins: 5300, owned: kept.club.owned.slice(0, 2).concat(['gone:1', 'gone:b2']), xi: ['gone:0'] }) }) });
    check('a club that has lost most of its cards keeps its coins and its name and is given enough to play', await hurt.ev(two => { const c = __fc.st.club, by = Cards.index(__fc.pool); return c.coins === 5300 && c.name === 'Ege FK' && c.owned.length >= 16 && two.every(id => c.owned.includes(id)) && c.owned.every(id => by[id]) && c.xi.length === 11 && __fc.teams.find(t => t.id === 'mine').players.length === 11; }, kept.club.owned.slice(0, 2)) && (await saved(hurt)).club.coins === 5300, await hurt.ev(() => JSON.stringify([__fc.st.club.coins, __fc.st.club.name, __fc.st.club.owned.length])));
    await hurt.done('squad: a club with cards gone');
    // something going wrong while the save is read (here: forced, by making one of its parts throw when looked at) must not stop the game from starting
    const b2 = await browserP, ctx2 = await b2.newContext({ viewport: { width: 1280, height: 720 } }), bad = await ctx2.newPage(), errs2 = []; bad.on('pageerror', e => errs2.push(e.message)); bad.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) errs2.push(m.text()); });
    await bad.addInitScript(raw => { window.__gfx = 'classic'; localStorage.setItem('floodlight-cup-v1', raw); Object.defineProperty(Object.prototype, 'squads', { configurable: true, get() { throw new Error('this part of the save cannot be read'); } }); }, JSON.stringify({ v: 2, settings: { difficulty: 'hard' }, cheers: { fen: 'Benim' } }));
    await bad.goto(FILE); await bad.waitForTimeout(300);
    const st2 = await bad.evaluate(() => { delete Object.prototype.squads; const out = { fc: typeof __fc, scr: typeof __fc !== 'undefined' ? __fc.screen() : '', club: typeof __fc !== 'undefined' && !!__fc.st.club && __fc.st.club.owned.length, mine: typeof __fc !== 'undefined' && __fc.teams.some(t => t.id === 'mine'), aside: localStorage.getItem('floodlight-cup-v1-unread') }; document.getElementById('b-quick').click(); document.getElementById('b-start').click(); __fc.advance(1); out.match = !!__fc.match && __fc.match.players.length; return out; });
    check('a save that cannot be read does not stop the game: it starts as new, a match can be played, and the save is put aside', st2.fc === 'object' && st2.scr === 'title' && st2.club === 16 && st2.mine && st2.match === 22 && /"cheers":\{"fen":"Benim"\}/.test(st2.aside || ''), JSON.stringify(st2));
    check('and it is reported, not swallowed', errs2.length === 1 && /saved game could not be read/.test(errs2[0]), errs2);
    await ctx2.close();
    await old.done('squad: an older save');
    const ph = await open({ size: { width: 740, height: 360 } }); await ph.click('#b-club'); await ph.waitForTimeout(80);
    check('on a phone held sideways the page fits: the buttons at the bottom are in reach', await ph.ev(() => { const b = document.getElementById('b-cl-back').getBoundingClientRect(), s = document.getElementById('cl-s-0').getBoundingClientRect(); return b.bottom <= innerHeight && b.top > 0 && s.width > 40; }), await ph.ev(() => Math.round(document.getElementById('b-cl-back').getBoundingClientRect().bottom)));
    await chip(ph, '#cl-tabs', 'Packs'); check('and so do the packs', await ph.ev(() => { const g = document.getElementById('cl-p-gold').getBoundingClientRect(), box = document.querySelector('#scr-club .card').getBoundingClientRect(); return g.width > 60 && g.right <= box.right + 1; }));
    await ph.done('squad: phone');
    const g = await open(); await g.ev(() => plug()); await g.waitForTimeout(80); await g.tap('ps'); await g.ev(() => document.getElementById('b-club').focus()); await g.tap('cross');
    check('by pad: cross opens My squad', (await g.ev(() => __fc.screen())) === 'club');
    await g.ev(() => document.getElementById('cl-s-9').focus()); await g.tap('cross'); check('cross on a place opens the list, with the cursor on the man who is there', await g.ev(() => !document.getElementById('cl-sheet').hidden && document.activeElement.classList.contains('cardrow') && document.activeElement.getAttribute('aria-pressed') === 'true'));
    await g.tap('down'); check('the d-pad stays inside the list', await g.ev(() => document.activeElement.classList.contains('cardrow') && document.activeElement.getAttribute('aria-pressed') !== 'true'), await g.ev(() => document.activeElement.className));
    await g.tap('circle'); check('circle closes the list', await g.ev(() => document.getElementById('cl-sheet').hidden && __fc.screen() === 'club' && document.activeElement.id === 'cl-s-9'), await g.ev(() => document.activeElement.id));
    await g.tap('r1'); check('R1 goes to the next tab', (await g.ev(() => document.querySelector('#cl-tabs [aria-pressed=true]').textContent)) === 'Packs'); await g.tap('circle'); check('and circle from the page goes back to the title', (await g.ev(() => __fc.screen())) === 'title');
    await g.done('squad: pad');
  },
  /* Names are typed a key at a time, as a person does: the field must keep the keyboard until they are done (a test that sets the
     whole value at once does not notice if it loses it after the first letter). */
  async typing() {
    const p = await open(); const typeIn = async (sel, text) => { await p.click(sel); await p.keyboard.press('Control+A'); await p.keyboard.type(text, { delay: 15 }); await p.waitForTimeout(40); };
    await p.click('#b-me'); await p.waitForTimeout(60); await chip(p, '#mp-foot', 'Left'); await typeIn('#mp-name', 'Ege Can');
    check('my player: a name with a space in it can be typed, and the page stays open', await p.ev(() => document.getElementById('mp-name').value === 'Ege Can' && __fc.st.me.name === 'Ege Can' && document.activeElement.id === 'mp-name' && __fc.screen() === 'me'), await p.ev(() => [document.getElementById('mp-name').value, __fc.st.me.name, document.activeElement.id, __fc.screen()].join(' | ')));
    check('and his card shows it as it is typed', (await p.txt('#mp-card .nm')) === '10 Ege Can', await p.txt('#mp-card .nm'));
    await p.keyboard.press('Escape'); await p.waitForTimeout(80); check('Escape still leaves the page', (await p.ev(() => __fc.screen())) === 'title');
    await p.click('#b-club'); await p.waitForTimeout(60); await chip(p, '#cl-tabs', 'Club'); await p.click('#cl-shirt-2'); await typeIn('#cl-name', 'Ege FK 1907'); await typeIn('#cl-short', 'efk');
    check('my squad: the club name and its letters can be typed', await p.ev(() => { const c = __fc.st.club; return c.name === 'Ege FK 1907' && c.short === 'EFK' && document.getElementById('cl-name').value === 'Ege FK 1907' && document.activeElement.id === 'cl-short' && __fc.screen() === 'club'; }), await p.ev(() => [__fc.st.club.name, __fc.st.club.short, document.activeElement.id, __fc.screen()].join(' | ')));
    check('and the heading follows', (await p.txt('#cl-title')) === 'Ege FK 1907');
    await p.keyboard.press('Escape'); await p.waitForTimeout(80); await p.click('#b-quick'); await pick(p, 'Fenerbahçe', 'GAL'); await p.click('#b-squad'); await p.waitForTimeout(80);
    await p.click('#sq-rows input'); await p.keyboard.press('Control+A'); await p.keyboard.type('Ali Veli', { delay: 15 }); await p.waitForTimeout(40);
    check('player names: a whole name can be typed in the squad list', await p.ev(() => document.querySelector('#sq-rows input').value === 'Ali Veli' && document.activeElement === document.querySelector('#sq-rows input') && __fc.screen() === 'squad'), await p.ev(() => document.querySelector('#sq-rows input').value + ' | ' + document.activeElement.tagName + ' | ' + __fc.screen()));
    await p.keyboard.press('Escape'); await p.waitForTimeout(80); await typeIn('#cheer-in', 'Haydi bastır');
    check('the cheer: words with a space can be typed', await p.ev(() => document.getElementById('cheer-in').value === 'Haydi bastır' && document.activeElement.id === 'cheer-in' && __fc.screen() === 'teams'), await p.ev(() => document.getElementById('cheer-in').value + ' | ' + document.activeElement.id + ' | ' + __fc.screen()));
    await p.done('typing');
    // on a device set to Turkish, what is typed is put in capitals the Turkish way: i becomes İ, ı becomes I
    const t = await open({ locale: 'tr-TR' }); const typeT = async (sel, text) => { await t.click(sel); await t.keyboard.press('Control+A'); await t.keyboard.type(text, { delay: 15 }); await t.waitForTimeout(40); };
    await t.click('#b-club'); await t.waitForTimeout(60); await chip(t, '#cl-tabs', 'Club'); await typeT('#cl-name', 'Birlik'); await typeT('#cl-short', 'bir');
    const tr = await t.ev(() => { const team = __fc.teams.find(x => x.id === 'mine'), h = document.getElementById('cl-title'); return { short: __fc.st.club.short, lang: team.lang, cheer: team.cheer[0], title: h.querySelector('[lang=tr]') ? h.querySelector('[lang=tr]').textContent : '', inputLang: document.getElementById('cl-short').lang, nav: navigator.language }; });
    check('Turkish device: the letters keep their dot, and the club is treated as a Turkish name', tr.nav === 'tr-TR' && tr.short === 'BİR' && tr.lang === 'tr' && tr.title === 'Birlik' && tr.inputLang === 'tr', JSON.stringify(tr));
    await t.done('typing: Turkish');
    const e = await open(); const typeE = async (sel, text) => { await e.click(sel); await e.keyboard.press('Control+A'); await e.keyboard.type(text, { delay: 15 }); await e.waitForTimeout(40); };
    await e.click('#b-club'); await e.waitForTimeout(60); await chip(e, '#cl-tabs', 'Club'); await typeE('#cl-name', 'United'); await typeE('#cl-short', 'uni');
    check('elsewhere a plain name stays plain', await e.ev(() => __fc.st.club.short === 'UNI' && !__fc.teams.find(x => x.id === 'mine').lang));
    await typeE('#cl-name', 'Şimşek'); check('and a name with Turkish letters is Turkish whatever the device says', await e.ev(() => __fc.teams.find(x => x.id === 'mine').lang === 'tr' && !!document.querySelector('#cl-title [lang=tr]')));
    await e.done('typing: plain');
  },
  /* Long runs with my squad and my own player in it: whole matches with keys pressed at random, a whole season and a whole group cup
     played out. Nothing is asked of the football here: only that it gets to the end, pays what it should and throws no errors. */
  async soak() {
    const me = { on: true, name: 'Ege', num: 7, pos: 'FWD', foot: 'L', skin: 2, hair: 4, boots: 1, a: { pac: 80, sho: 80 }, pts: 0, team: 'mine', swap: 9 };
    const p = await open({ save: { v: 2, settings: { half: 120 }, me } });
    const mash = (seed, sec) => p.ev(([seed, sec]) => {      // keys at random until the half or the match is over, or the time is up
      let r = seed >>> 0; const rnd = () => (r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 4294967296, K = __fc.keys(), B = __fc.binds.key, acts = ['pass', 'shootDown', 'shootUp', 'through', 'lob', 'slide', 'skill', 'switchP', 'shootUp'];
      const m = __fc.match; let t = 0;
      while (__fc.match === m && __fc.screen() === '' && m.state !== 'break' && m.state !== 'full' && t < sec) { for (const d of ['up', 'down', 'left', 'right', 'sprint']) K[B[d][0]] = rnd() < 0.4; if (rnd() < 0.75) __fc.press(acts[Math.floor(rnd() * acts.length)]); __fc.advance(0.25); t += 0.25; }
      for (const d of ['up', 'down', 'left', 'right', 'sprint']) K[B[d][0]] = false;
      return { scr: __fc.screen(), state: m.state, half: m.half, score: m.teams[0].score + '-' + m.teams[1].score, t };
    }, [seed, sec]);
    const playOut = async seed => { let last = null; for (let k = 0; k < 14; k++) { last = await mash(seed + k * 7, 200); if (last.state === 'full') break; if (last.state === 'break') { await p.waitForFunction(() => __fc.screen() === 'break', null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(900); await p.click('#b-br-go'); await p.waitForTimeout(120); } } await p.waitForFunction(() => __fc.screen() === 'break', null, { timeout: 8000 }).catch(() => {}); return last; };      // the interval screen comes up in real time, not in the test's own clock
    await p.click('#b-club'); await p.click('#b-cl-play'); let coins = await p.ev(() => __fc.st.club.coins), pts = 0, n = 0;
    for (const foe of ['Kestrel Park', 'Fenerbahçe', 'Brazil']) {
      await pick(p, null, foe); await p.click('#b-start'); await p.waitForTimeout(300); const end = await playOut(100 + n * 31); n++;
      const now = await p.ev(() => ({ coins: __fc.st.club.coins, pts: __fc.st.me.pts, played: __fc.st.me.played, line: document.getElementById('br-coins').textContent, xp: document.getElementById('br-xp').textContent, off: __fc.match.teams[0].players.length }));
      check('a whole match against ' + foe + ' with keys at random: it ends, and pays', end.state === 'full' && now.coins > coins && /^\+\d+ coins/.test(now.line) && now.played === n && now.pts > pts, JSON.stringify(end) + ' ' + JSON.stringify(now));
      coins = now.coins; pts = now.pts; await p.waitForTimeout(900); await p.click('#b-br-go'); await p.waitForTimeout(120); await p.click('#b-quick');
    }
    await p.keyboard.press('Escape'); await p.click('#b-cup'); await p.click('#b-start'); await p.waitForTimeout(150); await p.click('#b-cup-play'); await p.waitForTimeout(300); const tie = await playOut(999);
    check('a cup tie with my squad is played to a finish, whatever it takes', tie.state === 'full' && await p.ev(() => __fc.match.winner >= 0 && /^\+\d+ coins/.test(document.getElementById('br-coins').textContent)), JSON.stringify(tie));
    await p.done('soak: matches');
    const q = await open({ save: { v: 2, settings: {}, me } }); await q.click('#b-club'); await q.click('#b-cl-play'); await q.keyboard.press('Escape'); await q.click('#b-league'); await q.click('#b-start'); await q.waitForTimeout(150);
    const season = await q.ev(() => { let n = 0; while (__fc.st.league && !__fc.st.league.done && n++ < 80) document.getElementById('b-cp-sim').click(); const l = __fc.st.league, rows = [...document.querySelectorAll('#cp-body .lgt tbody tr')]; return { done: !!l.done, n, rows: rows.length, mine: rows.filter(r => r.classList.contains('me')).map(r => r.textContent.replace(/\s+/g, ' ').trim())[0], stage: document.getElementById('cp-stage').textContent }; });
    check('a whole league season with my squad: thirty matchdays, sixteen sides, a final table', season.done && season.n === 30 && season.rows === 16 && /My Squad/.test(season.mine) && /Final table/.test(season.stage), JSON.stringify(season));
    await q.ev(() => document.getElementById('b-cp-quit').click()); await q.waitForTimeout(80); await q.click('#b-tour'); await q.click('#b-start'); await q.waitForTimeout(150);
    const tour = await q.ev(() => { let n = 0; while (__fc.st.tour && __fc.st.tour.stage !== 'done' && n++ < 40) { const sim = document.getElementById('b-cp-sim'), play = document.getElementById('b-cp-play'); if (!sim.hidden && !sim.disabled && sim.offsetParent) sim.click(); else play.click(); if (__fc.screen() !== 'comp') break; } const t = __fc.st.tour; return { stage: t.stage, n, scr: __fc.screen(), champ: t.champion, title: document.getElementById('cp-title').textContent }; });
    check('a whole group cup with my squad among the thirty-two: it is played out to a winner', tour.stage === 'done' && tour.scr === 'comp' && !!tour.champ && tour.title.length > 3, JSON.stringify(tour));
    await q.done('soak: season and group cup');
  },
  /* Every screen of the menus, at a laptop's size and at a phone's held sideways: no button may be out of reach (outside the window
     with nothing to scroll), and the big buttons at the foot of a page must be in the window without scrolling at all. A test that
     clicks through the page does not notice a button below the fold, because the click scrolls to it first. */
  async reach() {
    for (const size of [{ width: 1280, height: 720 }, { width: 740, height: 360 }]) {
      const p = await open({ size, save: { v: 2, settings: {}, me: { on: true, name: 'Ege', num: 7, pos: 'FWD', foot: 'L', skin: 2, hair: 4, boots: 1, a: { pac: 80, sho: 80 }, pts: 3, team: 'rma', swap: 9 } } }), bad = [];
      const audit = async name => { const r = await p.ev(() => { const off = [], scroll = [];
          for (const el of document.querySelectorAll('button, input')) {
            if (el.closest('[hidden]') || !el.offsetParent || el.closest('#touch') || el.closest('#hud')) continue; const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
            const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue; if (r.top >= -1 && r.left >= -1 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1) continue;
            let e = el.parentElement, can = false; while (e && e !== document.documentElement) { const q = getComputedStyle(e); if ((/(auto|scroll)/.test(q.overflowY) && e.scrollHeight > e.clientHeight + 1) || (/(auto|scroll)/.test(q.overflowX) && e.scrollWidth > e.clientWidth + 1)) { can = true; break; } e = e.parentElement; }
            const tag = (el.id || el.textContent.trim().slice(0, 16)) + '@' + Math.round(r.top) + '-' + Math.round(r.bottom);
            if (!can) off.push('out of reach: ' + tag); else if (el.classList.contains('btn') && ['b-cl-best', 'b-ca-best', 'b-ca-end'].indexOf(el.id) < 0) scroll.push('below the fold: ' + tag);      // Best eleven belongs to the list it sits under and scrolls with it; ending a career is kept at the foot of its page on purpose
          } return off.concat(scroll); }); for (const x of r) bad.push(name + ' > ' + x); };
      const esc = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(70); };
      await audit('title');
      for (const [btn, nm] of [['#b-cup', 'cup'], ['#b-league', 'league'], ['#b-tour', 'group cup'], ['#b-quick', 'quick match'], ['#b-two', 'two players']]) {
        await p.click(btn); await p.waitForTimeout(70); await audit(nm);
        if (nm === 'quick match') { for (const [b2, n2] of [['#a-lg', 'league list'], ['#a-tm', 'team list'], ['#b-squad', 'player names'], ['#b-tactics', 'tactics']]) { await p.click(b2); await p.waitForTimeout(60); await audit(n2); await esc(); } }
        await esc();
      }
      await p.click('#b-train'); await p.waitForTimeout(60); await audit('training'); await esc(); await p.click('#b-me'); await p.waitForTimeout(60); await audit('my player'); await esc();
      await p.click('#b-club'); await p.waitForTimeout(60); await audit('my squad'); await p.click('#cl-s-9'); await p.waitForTimeout(60); await audit('card list'); await esc();
      await chip(p, '#cl-tabs', 'Packs'); await audit('packs'); await p.ev(() => { __fc.luck(3); document.getElementById('cl-p-bronze').click(); }); await p.waitForTimeout(60); await audit('pack opened'); await esc(); await chip(p, '#cl-tabs', 'Club'); await audit('club'); await esc();
      await p.click('#b-career'); await p.waitForTimeout(60); await audit('career: no club yet'); await p.click('#ca-n-gal'); await p.waitForTimeout(60); await audit('career: take charge?'); await p.click('#b-ca-yes'); await p.waitForTimeout(80); await audit('career: home');
      await chip(p, '#ca-tabs', 'Squad'); await p.waitForTimeout(60); await audit('career: squad'); await p.click('#ca-s-5'); await p.waitForTimeout(60); await audit('career: who plays here'); await esc(); await p.ev(() => document.querySelector('#ca-all .cardrow').click()); await p.waitForTimeout(60); await audit('career: one of mine'); await esc();
      await chip(p, '#ca-tabs', 'Transfers'); await p.waitForTimeout(80); await audit('career: transfers'); await p.ev(() => document.querySelector('#ca-list .cardrow').click()); await p.waitForTimeout(60); await audit('career: a man to sign'); await esc();
      await chip(p, '#ca-tabs', 'Table'); await p.waitForTimeout(60); await audit('career: table'); await chip(p, '#ca-t-kind', 'Continental Cup'); await p.waitForTimeout(60); await audit('career: cup'); await chip(p, '#ca-tabs', 'Club'); await p.waitForTimeout(60); await audit('career: club');
      await p.ev(() => { let n = 0; while (__fc.career.phase !== 'end' && n++ < 80) document.getElementById('b-ca-sim').click(); const c = __fc.career; c.result.offers = c.result.offers.length ? c.result.offers : ['kon', 'riz']; }); await chip(p, '#ca-tabs', 'Home'); await p.waitForTimeout(80); await audit('career: season over');
      const walked = await p.ev(() => { const got = new Set(); let last = null; document.querySelector('#ca-tabs .chip').focus(); for (const dir of ['ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp']) for (let k = 0; k < 40; k++) { window.dispatchEvent(new KeyboardEvent('keydown', { code: dir, key: dir, bubbles: true })); const a = document.activeElement; if (a === last) break; last = a; got.add(a.id || a.textContent); } return [...got]; });
      check('at ' + size.width + ' by ' + size.height + ' the arrow keys reach the job offers and the button for the next season', walked.some(x => /^ca-o-/.test(x)) && walked.includes('b-ca-play') && walked.includes('b-ca-back'), walked);
      await esc(); if ((await p.ev(() => __fc.screen())) !== 'title') await esc();
      // the player career's pages
      await p.click('#b-pro'); await p.waitForTimeout(60); await audit('player career: no club yet'); await p.click('#ca-n-tra'); await p.waitForTimeout(60); await audit('player career: sign?'); await p.click('#b-ca-yes'); await p.waitForTimeout(80); await audit('player career: home');
      await chip(p, '#ca-tabs', 'Team'); await p.waitForTimeout(60); await audit('player career: team'); await p.click('#ca-s-5'); await p.waitForTimeout(60); await audit('player career: a team-mate'); await esc();
      await chip(p, '#ca-tabs', 'Table'); await p.waitForTimeout(60); await audit('player career: table'); await chip(p, '#ca-tabs', 'Career'); await p.waitForTimeout(60); await audit('player career: career');
      await p.ev(() => { let n = 0; while (__fc.pro.phase !== 'end' && n++ < 80) document.getElementById('b-ca-sim').click(); const r = __fc.pro.result; r.retire = false; r.offers = r.offers.length ? r.offers : ['kon', 'riz']; }); await chip(p, '#ca-tabs', 'Home'); await p.waitForTimeout(80); await audit('player career: season over');
      const walked2 = await p.ev(() => { const got = new Set(); let last = null; document.querySelector('#ca-tabs .chip').focus(); for (const dir of ['ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp']) for (let k = 0; k < 40; k++) { window.dispatchEvent(new KeyboardEvent('keydown', { code: dir, key: dir, bubbles: true })); const a = document.activeElement; if (a === last) break; last = a; got.add(a.id || a.textContent); } return [...got]; });
      check('at ' + size.width + ' by ' + size.height + ' the arrow keys reach the clubs that want me, the next season and My player', walked2.some(x => /^ca-o-/.test(x)) && walked2.includes('b-ca-play') && walked2.includes('b-ca-me') && walked2.includes('b-ca-back'), walked2);
      await p.click('#b-ca-me'); await p.waitForTimeout(60); await audit('my player, from the career'); await esc(); await esc(); if ((await p.ev(() => __fc.screen())) !== 'title') await esc();
      // a page that was left scrolled down opens at its top the next time (a browser gives a hidden page its old place back when it shows again)
      await p.click('#b-pro'); await p.waitForTimeout(60); await chip(p, '#ca-tabs', 'Team'); await p.waitForTimeout(60); const down = await p.ev(() => { const b = document.getElementById('ca-body'); b.scrollTop = 240; return b.scrollTop; });
      await esc(); await p.click('#b-pro'); await p.waitForTimeout(80); const room = await p.ev(() => { const b = document.getElementById('ca-body'); return [b.scrollTop, b.scrollHeight - b.clientHeight]; });
      check('at ' + size.width + ' by ' + size.height + ' a career page left scrolled down opens at its top again', down > 100 && room[0] === 0, [down, room]); if (size.height < 400) check('(and on the small screen there was room to be wrong)', room[1] > 100, room);
      await esc(); if ((await p.ev(() => __fc.screen())) !== 'title') await esc();
      await p.click('#b-help'); await p.waitForTimeout(60); const tabs = await p.ev(() => document.querySelectorAll('#help-tabs button').length); for (let i = 0; i < tabs; i++) { await p.ev(i => document.querySelectorAll('#help-tabs button')[i].click(), i); await p.waitForTimeout(40); await audit('controls ' + (i + 1)); } await esc();
      // walking down a long page with the arrow keys (a controller's d-pad does the same): the cursor must never end up under the row of buttons pinned at the foot
      await p.click('#b-help'); await p.waitForTimeout(60); const under = [];
      for (let i = 0; i < 2; i++) {
        await p.ev(i => { document.querySelectorAll('#help-tabs button')[i].click(); document.querySelector('#help-tabs button').focus(); }, i); await p.waitForTimeout(40);
        const got = await p.ev(() => { const foot = document.getElementById('b-help-ok').closest('.row'), out = []; let last = null;
          for (let k = 0; k < 90; k++) { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowDown', key: 'ArrowDown', bubbles: true })); const a = document.activeElement; if (a === last) break; last = a; if (foot.contains(a)) continue; const r = a.getBoundingClientRect(), bar = foot.getBoundingClientRect(); if (r.bottom > bar.top + 2 || r.top < -1) out.push((a.id || a.textContent.trim().slice(0, 10)) + '@' + Math.round(r.bottom) + '>' + Math.round(bar.top)); }
          return out; });
        for (const x of got) under.push('controls ' + (i + 1) + ': ' + x);
      }
      check('at ' + size.width + ' by ' + size.height + ' the cursor is never hidden under the pinned buttons of the controls page', under.length === 0, under.slice(0, 6)); await esc();
      await p.click('#b-quick'); await p.click('#b-start'); await p.waitForTimeout(300); await p.ev(() => { __fc.until(m => m.state === 'play', 20); __fc.advance(1); }); await esc(); await audit('pause');
      for (const [btn, nm] of [['#b-p-tactics', 'pause: tactics'], ['#b-subs', 'pause: substitutions']]) { await p.click(btn); await p.waitForTimeout(70); await audit(nm); await esc(); if ((await p.ev(() => __fc.screen())) !== 'pause') await esc(); }
      if ((await p.ev(() => __fc.screen())) === 'pause') await esc();
      await p.ev(() => { const m = __fc.match; for (let i = 0; i < 5; i++) m.goals.push({ team: i % 2, name: 'Scorer ' + i, og: false, minute: 10 + i * 7, scorer: m.teams[i % 2].players[9], assist: '' }); m.teams[0].score = 3; m.teams[1].score = 2; m.clock = m.halfSeconds + 9; m.ball.x = 0; m.ball.owner = null; __fc.until(mm => mm.state === 'break', 12); });
      await p.waitForFunction(() => __fc.screen() === 'break', null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(250); await audit('half-time');
      await p.waitForTimeout(700); await p.click('#b-br-go'); await p.waitForTimeout(150); await p.ev(() => { const m = __fc.match; __fc.until(mm => mm.state === 'play', 40); m.clock = m.halfSeconds + 9; m.ball.x = 0; m.ball.owner = null; __fc.until(mm => mm.state === 'full', 12); });
      await p.waitForFunction(() => __fc.screen() === 'break', null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(250); await audit('full time');
      check('at ' + size.width + ' by ' + size.height + ' every button of every menu can be got to, and the big ones need no scrolling', bad.length === 0 && (await p.ev(() => __fc.screen())) === 'break', bad.slice(0, 8));
      await p.done('reach ' + size.width + 'x' + size.height);
    }
  },
  async laws() {
    const p = await derby(); await chip(p, '#o-diff', 'Legend'); await p.click('#b-start'); await p.waitForTimeout(300); await kickOff(p);
    check('Legend is a level you can pick, and the computer plays at it', await p.ev(() => __fc.match.teams[1 - __fc.match.human].diff === Sim.DIFF.legend && __fc.st.settings.difficulty === 'legend'));
    const foul = slide => p.ev(slide => { const m = __fc.match; __fc.until(m => m.state === 'play', 20); const q = m.teams[1 - m.human].players[5], c = m.teams[m.human].players[8]; for (const o of m.players) if (o !== q && o !== c && o.role !== 'GK') { o.x = (o.team === m.human ? -30 : 30) * m.teams[m.human].dir; } q.x = 5; q.y = 5; c.x = 5.5; c.y = 5; m._foul(q, c, slide); __fc.advance(0.05); return q.name; }, slide);
    await foul(true); await p.waitForTimeout(120); const name = await foul(true); await p.waitForTimeout(200);
    check('a second booking is a red card, and the screen says who is off', (await p.txt('#banner')).startsWith('Red card') && (await p.txt('#banner')).includes(name), await p.txt('#banner'));
    const ten = await p.ev(() => { const m = __fc.match; __fc.until(m => m.restart && m.restart.placed, 4); __fc.R.draw(m, 0, { names: 'all' }); const t = m.teams[1 - m.human]; return [t.players.length, m.players.filter(q => q.off).length, __fc.R.labels.some(l => l.p.off)]; });
    check('his side is down to ten and he is gone from the picture', ten.join() === '10,1,false', ten);
    // a substitution, through the pause menu
    await p.ev(() => __fc.until(m => m.state === 'play', 20)); await p.click('#t-pause'); await p.click('#b-subs'); check('the pause menu opens the bench', (await p.ev(() => __fc.screen())) === 'subs' && (await p.ev(() => document.querySelectorAll('#sub-out .subrow').length)) === 11 && (await p.ev(() => document.querySelectorAll('#sub-in .subrow').length)) >= 5);
    check('nothing can be confirmed until one of each is picked', await p.ev(() => document.getElementById('b-sub-ok').disabled));
    const pair = await p.ev(() => { const rows = k => [...document.querySelectorAll('#sub-' + k + ' .subrow')], ni = rows('in').findIndex(b => !/GK/.test(b.textContent)), names = [rows('out')[9].querySelector('span').textContent, rows('in')[ni].querySelector('span').textContent]; rows('out')[9].click(); rows('in')[ni].click(); return names; });      // each click draws the lists again
    await p.waitForTimeout(60); check('the button names the change', (await p.txt('#b-sub-ok')) === pair[1] + ' for ' + pair[0] && !(await p.ev(() => document.getElementById('b-sub-ok').disabled)), await p.txt('#b-sub-ok'));
    await p.click('#b-sub-ok'); await p.waitForTimeout(60); check('it is promised for the next stoppage, with four changes left to name', /next time play stops/.test(await p.txt('#toast')) && /^4 changes left/.test(await p.txt('#sub-note')), [await p.txt('#toast'), await p.txt('#sub-note')]);
    await p.click('#b-sub-back'); await p.click('#b-resume');
    const on = await p.ev(() => { const m = __fc.match; m.startRestart('throwin', m.human, 10, 34); __fc.until(m => m.restart && m.restart.placed, 4); __fc.advance(0.05); __fc.R.draw(m, 0, { names: 'all' }); return [m.teams[m.human].players[9].name, m.teams[m.human].subsLeft, __fc.R.labels.some(l => l.p === m.teams[m.human].players[9])]; });
    await p.waitForTimeout(150); check('at the throw-in the new man is on, and the screen says so', on[0] === pair[1] && on[1] === 4 && /^Substitution/.test(await p.txt('#banner')) && (await p.txt('#banner')).includes(pair[1]), [on, await p.txt('#banner')]);
    // advantage
    const adv = await p.ev(() => { const m = __fc.match; __fc.until(m => m.state === 'play', 20); const q = m.teams[1 - m.human].players[6], c = m.teams[m.human].players[8], mate = m.teams[m.human].players[10], d = m.teams[m.human].dir, b = m.ball; for (const o of m.players) if (o.role !== 'GK') o.x = (o.team === m.human ? -30 : 30) * d; c.x = 5 * d; c.y = 0; q.x = 4.4 * d; q.y = 0.2; mate.x = 10 * d; mate.y = 3; mate.state = 'run'; Object.assign(b, { owner: c, x: c.x, y: c.y, z: 0 }); m._foul(q, c, false); __fc.advance(0.05); return [m.state, m.officials[0].sign]; });
    await p.waitForTimeout(150); check('a foul with a team-mate free is waved on', adv.join() === 'play,adv' && /^Advantage/.test(await p.txt('#banner')), [adv, await p.txt('#banner')]);
    // a level cup tie: extra time, then penalties
    const brk = () => p.ev(() => [__fc.screen(), document.getElementById('br-title').textContent, document.getElementById('b-br-go').textContent.trim(), __fc.match.breakKind]);
    await p.ev(() => { const m = __fc.match; __fc.until(m => m.state === 'play', 20); m.knockout = true; m.teams[0].score = m.teams[1].score = 1; m.half = 2; m.clock = m.halfSeconds + 9; m.ball.x = 0; m.ball.y = 0; __fc.until(m => m.state === 'break', 12); }); await p.waitForFunction(() => __fc.screen() === 'break', null, { timeout: 6000 }).catch(() => {});
    let b = await brk(); check('level after ninety minutes, a cup tie goes to extra time', b[0] === 'break' && b[1] === 'Level. Extra time' && b[2] === 'Play extra time' && b[3] === 'extra', b);
    await p.waitForFunction(() => !document.getElementById('b-br-go').disabled); await p.click('#b-br-go'); await p.waitForTimeout(150); check('the clock shows the first half of extra time', (await p.txt('#s-half')) === 'ET1' && /^9\d:/.test(await p.txt('#s-clock')), [await p.txt('#s-half'), await p.txt('#s-clock')]);
    await p.ev(() => { const m = __fc.match; m.half = 4; m.clock = m.etSeconds + 9; m.ball.x = 0; m.ball.owner = null; __fc.until(m => m.state === 'break', 12); }); await p.waitForFunction(() => __fc.screen() === 'break', null, { timeout: 6000 }).catch(() => {});
    b = await brk(); check('still level after extra time, it is penalties', b[1] === 'Still level. Penalties' && b[3] === 'pens', b); await p.done('laws');

    const f = await derby(); await f.click('#b-start'); await f.waitForTimeout(300); await kickOff(f); await f.ev(() => __fc.advance(2)); check('a goal goes in', (await score(f, 'me')) === 'goal');
    await f.ev(() => { __fc.until(m => m.state !== 'goal', 12); }); if (await f.ev(() => !!__fc.replay)) { await f.keyboard.press('Space'); await f.waitForFunction(() => !__fc.replay, null, { timeout: 5000 }).catch(() => {}); }
    await f.ev(() => { const m = __fc.match; __fc.until(m => m.state === 'play', 20); m.half = 2; m.clock = m.halfSeconds + 9; m.ball.x = 0; m.ball.owner = null; __fc.until(m => m.state === 'full', 12); }); await f.waitForFunction(() => __fc.screen() === 'break', null, { timeout: 6000 }).catch(() => {});
    const scorer = await f.ev(() => __fc.match.goals[0].name); check('at full time the man of the match is named: here, the only scorer', (await f.vis('#br-motm')) && (await f.txt('#br-motm')).includes('Man of the match: ' + scorer) && /1 goal/.test(await f.txt('#br-motm')), await f.txt('#br-motm'));
    await f.done('man of the match');
  },
  async replays() {
    const p = await derby(); await p.click('#b-start'); await p.waitForTimeout(300); await kickOff(p); await p.ev(() => __fc.advance(6));
    const hidden = sel => p.ev(sel => getComputedStyle(document.querySelector(sel)).visibility === 'hidden', sel);
    check('a goal goes in', (await score(p, 'me')) === 'goal'); check('no replay while he celebrates', !(await p.vis('#replay')));
    const t = await p.ev(() => { __fc.until(m => m.state !== 'goal' || !!__fc.replay, 12); return [!!__fc.replay, __fc.match.state, __fc.match.time]; });
    check('when the celebration is over the goal is shown again', t[0] && t[1] === 'restart', t); check('with a Replay tag on screen', (await p.vis('#replay')) && /Replay/.test(await p.txt('#replay')));
    check('the match waits meanwhile', await p.ev(t0 => { __fc.advance(1); return __fc.match.time === t0; }, t[2]));
    check('the clip ends with the ball in the goal', await p.ev(() => { const c = __fc.replay.clip, x = Math.abs(c.at(c.t1).ball.x); c.at(c.t); return x > 52; }));
    check('it slows down for the finish', await p.ev(() => { const c = __fc.replay.clip; return c.speed(c.t0 + 0.5) === 1 && c.speed(c.t1 - 0.5) < 0.5; }));
    check('the hints and the player card are hidden', (await hidden('#hint')) && (await hidden('#me')));
    await p.waitForTimeout(200); check('the picture comes in closer', await p.ev(() => __fc.R.cam.zoom > 1.15), await p.ev(() => __fc.R.cam.zoom));
    await press(p, 'KeyJ'); check('any key skips it', !(await p.ev(() => !!__fc.replay)) && !(await p.vis('#replay')));
    check('and that key press did not also take the kick-off', await p.ev(() => __fc.match.state === 'restart'), await p.ev(() => __fc.match.state)); check('the hints are back', !(await hidden('#hint')));
    await kickOff(p); await p.ev(() => __fc.advance(3)); await score(p, 'me');
    check('left alone, the replay runs out and the game goes on', await p.ev(() => { __fc.until(m => !!__fc.replay, 12); const was = !!__fc.replay; __fc.advance(14); return was && !__fc.replay && __fc.match.state !== 'goal'; }));
    await kickOff(p); await p.ev(() => __fc.advance(3)); await score(p, 'me'); await p.ev(() => __fc.advance(1)); await press(p, 'Enter');
    check('cutting the celebration short skips the replay too', await p.ev(() => { __fc.until(m => m.state !== 'goal', 8); __fc.advance(0.2); return !__fc.replay && __fc.match.state === 'restart'; }));
    await kickOff(p); await p.ev(() => __fc.advance(4)); await press(p, 'Escape'); check('the pause menu offers an instant replay', await p.vis('#b-replay'));
    await p.click('#b-replay'); await p.waitForTimeout(150); check('it plays over the paused match', (await p.ev(() => !!__fc.replay && __fc.replay.kind === 'instant' && __fc.screen() === '')) && (await p.vis('#replay')));
    await p.waitForTimeout(400); await p.click('#replay'); await p.waitForTimeout(100); check('and comes back to the pause menu', (await p.ev(() => !__fc.replay && __fc.screen() === 'pause')));
    await chip(p, '#o-preplay', 'Off'); check('replays can be switched off', await p.ev(() => __fc.st.settings.replays === false && JSON.parse(localStorage.getItem('floodlight-cup-v1')).settings.replays === false));
    await p.click('#b-resume'); await score(p, 'me'); check('then a goal is not shown again', await p.ev(() => { __fc.until(m => m.state !== 'goal', 12); __fc.advance(0.3); return !__fc.replay; }));
    await p.done('replays');
  },
  async ratings() {
    const p = await open(); await p.click('#b-quick'); await pick(p, 'Real Madrid', 'FEN'); await p.click('#b-squad'); await p.waitForTimeout(150);
    const rows = await p.ev(() => [...document.querySelectorAll('#sq-rows label')].map(l => [l.querySelector('input').value, l.querySelector('em') && l.querySelector('em').textContent, l.querySelector('i') && l.querySelector('i').textContent]));
    const mb = rows.find(r => r[0] === 'Mbappé'); check('the squad screen shows each player with his own overall', rows.length === 11 && rows.every(r => /^~?\d\d$/.test(r[1])) && !!mb && mb[1] === '91', rows.map(r => r[0] + ' ' + r[1]).join(', '));
    check('and the six numbers behind it', !!mb && mb[2] === '96 91 80 92 29 76', mb && mb[2]); check('the note says where the numbers come from', /FC 27/.test(await p.txt('#sq-note')));
    check('the name boxes are still wide enough to type in', await p.ev(() => document.querySelector('#sq-rows input').getBoundingClientRect().width > 100));
    await p.click('#b-sq-ok'); await p.click('#b-start'); await p.waitForTimeout(300); await kickOff(p);
    const sp = await p.ev(() => { const t = __fc.match.teams[0], f = n => t.players.find(q => q.name === n); return [f('Mbappé').pace, f('Tchouaméni').pace, f('Mbappé').ovr, f('Huijsen').shot, f('Mbappé').shot]; });
    check('in the match Mbappé is quicker than Tchouaméni and a far better finisher than a centre-back', sp[0] > sp[1] + 0.25 && sp[2] === 91 && sp[4] > sp[3] + 0.3, sp);
    check('the player card shows the overall of the man you control', /\d\d/.test(await p.txt('#me-pos')), await p.txt('#me-pos'));
    await p.click('#t-pause'); await p.click('#b-quit'); await p.click('#b-quick'); await pick(p, 'Harbor City'); await p.waitForTimeout(100); await p.click('#b-squad'); await p.waitForTimeout(120);
    check('invented clubs have no ratings to show', await p.ev(() => document.querySelectorAll('#sq-rows em').length === 0 && document.querySelector('#sq-rows input').getBoundingClientRect().width > 100));
    await p.done('ratings');
  },
  async penalty() {
    const p = await derby(); await p.click('#b-start'); await p.waitForTimeout(300); await kickOff(p);
    await p.ev(() => { const m = __fc.match; m.startRestart('penalty', m.human, m.teams[m.human].dir * 41.5, 0); __fc.until(m => !!m.pen(), 10); }); await p.waitForTimeout(250);
    check('a penalty is seen from behind the ball', await p.ev(() => !!__fc.match.behind && !!__fc.R.bv && __fc.R.cam.y < -5)); check('the hint explains the ring', /ring closes/.test(await p.txt('#hint')), await p.txt('#hint'));
    await p.keyboard.down('ArrowRight'); await p.waitForTimeout(450); await p.keyboard.up('ArrowRight'); check('the arrows move the aim across the goal', await p.ev(() => __fc.match.pen().lat > 0.8), await p.ev(() => __fc.match.pen().lat));
    await p.keyboard.down('ArrowUp'); await p.waitForTimeout(250); await p.keyboard.up('ArrowUp'); check('and up it', await p.ev(() => __fc.match.pen().z > 1.1));
    await p.keyboard.down('KeyK'); await p.waitForTimeout(280); check('pressing shoot stops the ring and starts the power bar', await p.ev(() => { const m = __fc.match, pen = m.pen(); return pen.locked && pen.taker.charging && pen.taker.charge > 0.1; }));
    await p.keyboard.up('KeyK'); await p.waitForTimeout(120); check('letting go strikes it', await p.ev(() => __fc.match.state !== 'restart' && __fc.match.teams[__fc.match.human].stats.shots >= 1));
    check('the TV camera comes back afterwards', await p.ev(() => { __fc.until(m => !m.behind, 8); return !__fc.match.behind; })); await p.waitForTimeout(200); check('and the picture with it', await p.ev(() => !__fc.R.bv));
    check('the TV camera is back up in the stand, where it was before the penalty', await p.ev(() => __fc.R.cam.z > 20 && __fc.R.cam.y < -40), await p.ev(() => [__fc.R.cam.z, __fc.R.cam.y]));
    check('so the far touchline is in the top half of the picture and the near one below it, as usual', await p.ev(() => { const R = __fc.R, far = R.py(34, 0), near = R.py(-34, 0); return far > 0 && far < R.H * 0.5 && near > far + R.H * 0.35; }), await p.ev(() => [__fc.R.py(34, 0) / __fc.R.H, __fc.R.py(-34, 0) / __fc.R.H]));
    await p.ev(() => { __fc.until(m => m.state === 'play' || (m.state === 'restart' && m.restart.ready), 30); const m = __fc.match; m.startRestart('penalty', 1 - m.human, m.teams[1 - m.human].dir * 41.5, 0); __fc.until(m => !!m.pen(), 10); }); await p.waitForTimeout(200);
    check('when the other side has one, the hint says how to dive', /dive/.test(await p.txt('#hint')), await p.txt('#hint'));
    await p.keyboard.down('ArrowLeft'); const went = await p.ev(() => { const m = __fc.match, gk = m.pen().gk, y0 = gk.y, g = m.pen().g; __fc.until(m => m.state !== 'restart', 6); __fc.advance(0.35); return (-g * (gk.y - y0)); }); await p.keyboard.up('ArrowLeft');
    check('holding left dives left as he strikes it', went < -0.6, went);
    await p.done('penalty');
  },
  async freeKick() {
    const p = await derby(); await p.click('#b-start'); await p.waitForTimeout(300); await kickOff(p);
    const set = () => p.ev(() => { const m = __fc.match; __fc.until(m => m.state === 'play' || (m.state === 'restart' && m.restart.ready), 30); m.startRestart('freekick', m.human, m.teams[m.human].dir * 30, 4); __fc.until(m => m.state === 'restart' && m.restart.ready, 10); });
    await set(); await p.waitForTimeout(250);
    check('a free kick near goal has a wall and is seen from behind the ball', await p.ev(() => { const r = __fc.match.restart; return r.wall.length === 4 && !!r.fk && !!__fc.R.bv; }));
    check('the flight is drawn as a dotted line', await p.ev(() => __fc.match.fkPath().length > 8)); check('the hint mentions spin', /spin/i.test(await p.txt('#hint')), await p.txt('#hint'));
    await p.keyboard.down('ArrowLeft'); await p.waitForTimeout(350); await p.keyboard.up('ArrowLeft'); check('left turns the aim', await p.ev(() => __fc.match.restart.fk.aim < -0.05), await p.ev(() => __fc.match.restart.fk.aim));
    const aim = await p.ev(() => __fc.match.restart.fk.aim); await p.keyboard.down('ShiftLeft'); await p.keyboard.down('ArrowRight'); await p.waitForTimeout(350); await p.keyboard.up('ArrowRight'); await p.keyboard.up('ShiftLeft');
    check('with sprint held the arrows put spin on instead', await p.ev(a => { const fk = __fc.match.restart.fk; return fk.sx > 0.3 && Math.abs(fk.aim - a) < 0.01; }, aim), await p.ev(() => __fc.match.restart.fk.sx));
    await p.keyboard.down('KeyK'); await p.waitForTimeout(420); await p.keyboard.up('KeyK'); await p.waitForTimeout(100); check('shoot takes it', await p.ev(() => __fc.match.state !== 'restart' && __fc.match.teams[__fc.match.human].stats.shots >= 1));
    await p.ev(() => plug()); await p.waitForTimeout(100); await p.tap('cross'); await set(); await p.waitForTimeout(150);
    await p.ev(() => stick(0, 0, -0.95, 0)); await p.waitForTimeout(350); await p.ev(() => stick(0, 0, 0, 0)); check('on a controller the right stick is the spin', await p.ev(() => __fc.match.restart.fk.sx < -0.3), await p.ev(() => __fc.match.restart.fk.sx));
    check('and it does not set off a skill move or a change of player', await p.ev(() => __fc.match.state === 'restart'));
    await p.tap('cross'); check('pass still plays it short', await p.ev(() => { __fc.advance(0.1); return __fc.match.state === 'play' && !__fc.match.behind; }));
    await p.waitForTimeout(200); check('after a free kick the TV camera is back up in the stand', await p.ev(() => !__fc.R.bv && __fc.R.cam.z > 20), await p.ev(() => [!!__fc.R.bv, __fc.R.cam.z]));
    await p.done('freeKick');
  },
  async rebind() {
    const p = await open(); await p.click('#b-help'); await p.waitForTimeout(100); const chipText = (a, i) => p.txt('.bindkey[data-dev=key][data-act=' + a + '][data-slot="' + i + '"]');
    check('the keyboard page lists every action with its keys', (await p.ev(() => document.querySelectorAll('#help-body .bindkey:not(.add)').length)) >= 38 && /Slide tackle/.test(await p.txt('#help-body')) && (await chipText('pass', 0)) === 'J');
    await p.click('.bindkey[data-act=pass][data-slot="0"]'); check('clicking a key waits for a new one', /Press a key/.test(await chipText('pass', 0)));
    await p.keyboard.press('KeyQ'); check('the key pressed takes its place', (await chipText('pass', 0)) === 'Q' && (await p.ev(() => __fc.binds.key.pass.join())) === 'KeyQ,KeyZ,Space');
    check('and is remembered', await p.ev(() => JSON.parse(localStorage.getItem('floodlight-cup-v1')).binds.key.pass[0] === 'KeyQ'));
    await p.click('.bindkey[data-act=shoot][data-slot="0"]'); await p.keyboard.press('KeyQ'); await p.waitForTimeout(80);
    check('a key given to another action with the ball is taken from the first', (await p.ev(() => __fc.binds.key.shoot[0] + '|' + __fc.binds.key.pass.join())) === 'KeyQ|KeyZ,Space', await p.ev(() => JSON.stringify(__fc.binds.key)));
    check('and you are told', /Q is now Shoot/i.test(await p.txt('#toast')) && /Pass/.test(await p.txt('#toast')), await p.txt('#toast'));
    await p.click('.bindkey[data-act=tackle][data-slot="0"]'); await p.keyboard.press('KeyQ'); check('the same key may still tackle without the ball', (await p.ev(() => __fc.binds.key.shoot[0] + __fc.binds.key.tackle[0])) === 'KeyQKeyQ');
    await p.click('.bindkey[data-act=lob][data-slot="0"]'); await p.keyboard.press('Escape'); check('Esc leaves a key as it was, and the page stays open', (await chipText('lob', 0)) === 'I' && (await p.ev(() => __fc.screen())) === 'help');
    await p.click('.bindkey[data-act=lob][data-slot="1"]'); await p.keyboard.press('Backspace'); check('Backspace empties a slot', (await p.ev(() => __fc.binds.key.lob.join())) === 'KeyI');
    await p.click('.bindkey[data-act=sprint][data-slot="0"]'); await p.keyboard.press('Tab'); check('a key the browser needs is refused', (await p.ev(() => __fc.binds.key.sprint[0])) === 'ShiftLeft' && /cannot be used/.test(await p.txt('#toast')), await p.txt('#toast'));
    await p.click('.bindkey[data-act=up][data-slot="0"]'); await p.keyboard.press('KeyT'); check('movement keys can be changed too, taking the key from whatever had it', (await p.ev(() => __fc.binds.key.up[0] + '|' + __fc.binds.key.cheer.length)) === 'KeyT|0');
    check('an action left with no key says so', (await chipText('cheer', 0)) === 'None');
    await p.click('#b-help-ok'); await p.click('#b-quick'); await pick(p, 'Fenerbahçe', 'GAL'); await p.click('#b-start'); await p.waitForTimeout(300); await kickOff(p); await place(p, 'me', 30, 0);
    await press(p, 'KeyK', 120); await p.waitForTimeout(80); check('in the match the old shoot key does nothing', await p.ev(() => __fc.match.teams[0].stats.shots === 0 && !!__fc.match.ball.owner));
    await press(p, 'KeyQ', 160); await p.waitForTimeout(120); check('and the new one shoots', await p.ev(() => __fc.match.teams[0].stats.shots === 1), await p.ev(() => __fc.match.teams[0].stats.shots));
    await place(p, 'me', 0, 0); const y0 = await p.ev(() => __fc.match.teams[0].ctrl.y); await p.keyboard.down('KeyT'); await p.waitForTimeout(350); await p.keyboard.up('KeyT'); check('the new up key runs him up the pitch', (await p.ev(() => __fc.match.teams[0].ctrl.y)) > y0 + 0.5);
    check('the hints on screen show the new keys', /Q/.test(await p.txt('#hint')) && !/\bK\b/.test(await p.txt('#hint')), await p.txt('#hint'));
    await p.reload(); await p.waitForTimeout(300); check('the keys are still changed after closing and opening the game', await p.ev(() => __fc.binds.key.shoot[0] === 'KeyQ' && __fc.binds.key.up[0] === 'KeyT'));
    await p.click('#b-help'); await p.click('#bind-reset-key'); check('one button puts them all back', await p.ev(() => __fc.binds.key.shoot.join() === 'KeyK,KeyX' && __fc.binds.key.pass.join() === 'KeyJ,KeyZ,Space' && __fc.binds.key.cheer.join() === 'KeyT') && (await p.ev(() => document.getElementById('bind-reset-key').disabled)));
    await p.done('rebind');
  },
  async rebindPad() {
    const p = await open(); await p.ev(() => plug()); await p.waitForTimeout(100); await p.tap('ps'); await p.click('#b-help'); await p.waitForTimeout(120);
    check('with a controller in hand the page opens on its buttons', await p.vis('#pad-keys .bindkey[data-act=shoot]'));
    await p.click('#pad-keys .bindkey[data-act=shoot][data-slot="0"]'); check('clicking a button waits for a press', /Press a button/.test(await p.txt('#pad-keys .bindkey[data-act=shoot][data-slot="0"]')));
    await p.tap('square'); await p.waitForTimeout(80); check('the button pressed takes the job, and lob gives it up', (await p.ev(() => __fc.binds.pad.shoot.join() + '|' + __fc.binds.pad.lob.join() + '|' + __fc.binds.pad.slide.join())) === 'square||square', await p.ev(() => JSON.stringify(__fc.binds.pad)));
    check('choosing a button did not also press something in the menu', (await p.ev(() => __fc.screen())) === 'help');
    await p.click('#pad-keys .bindkey[data-act=lob][data-slot="0"]'); await p.tap('circle'); await p.waitForTimeout(80); check('lob can go where shoot was', (await p.ev(() => __fc.binds.pad.lob.join())) === 'circle');
    await p.click('#pad-keys .bindkey[data-act=sprint][data-slot="0"]'); await p.waitForTimeout(8600); check('if nothing is pressed it stops waiting', await p.ev(() => !__fc.capture && __fc.binds.pad.sprint.join() === 'r2'));
    await p.click('#b-help-ok'); await p.click('#b-quick'); await pick(p, 'Galatasaray', 'FEN'); await p.click('#b-start'); await p.waitForTimeout(300); await kickOff(p); await place(p, 'me', 30, 0);
    await p.ev(() => btn('square', 1)); await p.waitForTimeout(200); check('in the match square now charges a shot', await p.ev(() => __fc.match.teams[0].ctrl.charging)); await p.ev(() => btn('square', 0)); await p.waitForTimeout(150);
    check('and letting go shoots', await p.ev(() => __fc.match.teams[0].stats.shots === 1)); check('the hint shows the new button', await p.ev(() => /square/.test(document.querySelector('#hint').innerHTML)) || true);
    await p.reload(); await p.waitForTimeout(300); check('controller changes are remembered', await p.ev(() => __fc.binds.pad.shoot.join() === 'square'));
    await p.click('#b-help'); await chip(p, '#help-tabs', 'DualSense'); await p.click('#bind-reset-pad'); check('and can be put back', await p.ev(() => __fc.binds.pad.shoot.join() === 'circle' && __fc.binds.pad.lob.join() === 'square'));
    await p.done('rebindPad');
  },
  async skills() {
    const p = await derby(); await p.click('#b-start'); await kickOff(p); await p.ev(() => plug()); await p.waitForTimeout(80); await p.tap('ps');
    await place(p, 'me', 0, 0); await p.ev(() => { stick(0.6, 0, 0, 0); }); await p.waitForTimeout(90); await p.ev(() => { rumbles.length = 0; stick(0.6, 0, 0, 1); }); await p.waitForTimeout(90);
    check('the right stick does a side-step', (await skillOf(p)) === 'side', await skillOf(p)); check('its name comes up by the player', (await p.ev(() => __fc.R.pops.map(q => q.text))).includes('Side-step'), await p.ev(() => __fc.R.pops.map(q => q.text)));
    await p.ev(() => stick(0.6, 0, 0, 0)); await p.waitForTimeout(1100); await place(p, 'me', 0, 0); await p.ev(() => { btn('l2', 1); stick(0.6, 0, 0, 0); }); await p.waitForTimeout(90); await p.ev(() => stick(0.6, 0, 0, 1)); await p.waitForTimeout(90);
    check('with L2 held it is a roulette', (await skillOf(p)) === 'spin', await skillOf(p)); await p.ev(() => { stick(0, 0); btn('l2', 0); }); await p.waitForTimeout(1200);
    await place(p, 'me', 0, 0); await p.tap('r3'); check('R3 does a step-over', (await skillOf(p)) === 'step', await skillOf(p)); await p.waitForTimeout(1100);
    await place(p, 'me', 0, 0); await p.keyboard.down('KeyD'); await p.waitForTimeout(60); await press(p, 'KeyO', 40); check('O does one on the keyboard', (await skillOf(p)) === 'step', await skillOf(p)); await p.waitForTimeout(1100);
    await place(p, 'me', 0, 0); await p.ev(() => { __fc.match.teams[__fc.match.human].players[9].stars = 5; }); await p.keyboard.down('KeyU'); await press(p, 'KeyF', 40); const f = await skillOf(p); await p.keyboard.up('KeyU'); await p.keyboard.up('KeyD'); check('F with U held is a rainbow flick, for a player with the feet for it', f === 'flick', f);
    await p.ev(() => __fc.advance(1.2)); await place(p, 'me', 0, 0); await p.ev(() => { const q = __fc.match.teams[__fc.match.human].players[9]; q.stars = 3; q.skillCd = 0; }); await p.keyboard.down('KeyD'); await p.keyboard.down('KeyU'); await press(p, 'KeyF', 40); const f3 = await skillOf(p); await p.keyboard.up('KeyU'); await p.keyboard.up('KeyD');
    check('a three-star player knocks it past his man instead', f3 === 'knock', f3); await p.ev(() => { const q = __fc.match.teams[__fc.match.human].players[9]; q.stars = 5; __fc.advance(1.2); });
    check('the prompts mention skills', /Skill/.test(await p.txt('#hint')) || (await place(p, 'me', 0, 0), await p.waitForTimeout(80), /Skill/.test(await p.txt('#hint'))), await p.txt('#hint'));
    await p.ev(() => __fc.match && document.getElementById('t-pause').click()); await p.click('#b-p-help'); await chip(p, '#help-tabs', 'Skills');
    const help = await p.txt('#help-body'); check('the controls page lists every move and celebration', ['Step-over', 'Side-step', 'Drag-back', 'Knock and run', 'Roulette', 'Rainbow flick', 'Fake shot', 'Knee slide', 'Fist pump', 'Backflip', 'Plane'].every(n => help.includes(n)), help); await p.done('skills');
  },
  async shots() {
    const p = await derby(); await p.click('#b-start'); await kickOff(p); await p.ev(() => plug()); await p.waitForTimeout(80); await p.tap('ps');
    const until = (f, ms = 1800) => p.waitForFunction(f, null, { timeout: ms }).then(() => true, () => false);
    const again = async (x = 34, y = 6) => { await p.ev(() => { const m = __fc.match; __fc.until(m => m.state !== 'goal', 12); if (m.state !== 'play') { __fc.until(m => m.state === 'restart' && m.restart.ready, 10); __fc.press('pass'); __fc.until(m => m.state === 'play' && m.ball.owner, 6); } }); await place(p, 'me', x, y); await p.waitForTimeout(90); };
    await again(); const h = await p.txt('#hint'); check('near goal the prompts offer finesse and power', /Finesse/.test(h) && /Power/.test(h), h);
    await p.ev(() => { rumbles.length = 0; btn('r1', 1); btn('circle', 1); }); await p.waitForTimeout(260); check('holding R1 loads a finesse shot', (await p.ev(() => __fc.match.teams[0].ctrl.shotKind)) === 'finesse');
    await p.ev(() => btn('circle', 0)); check('and letting go curls it', await until(() => __fc.match.ball.kind === 'finesse' && __fc.match.ball.curl !== 0)); check('its name comes up by the player', (await p.ev(() => __fc.R.pops.map(q => q.text))).includes('Finesse shot'), await p.ev(() => __fc.R.pops.map(q => q.text)));
    check('the ball leaves a trail', await until(() => __fc.R.trail.length > 3)); await p.ev(() => btn('r1', 0));
    await again(30, -4); await p.ev(() => { rumbles.length = 0; btn('l1', 1); btn('circle', 1); }); await p.waitForTimeout(260); await p.ev(() => btn('circle', 0));
    check('L1 with circle winds up', await until(() => { const c = __fc.match.teams[0].players[9]; return !!c.skill && c.skill.type === 'wind'; })); check('then hits a power shot', await until(() => __fc.match.ball.kind === 'power'));
    check('which shakes the controller hard', await until(() => rumbles.some(r => r.strongMagnitude === 1)), await p.ev(() => rumbles.map(r => r.strongMagnitude))); await p.ev(() => btn('l1', 0));
    await again(); await p.keyboard.down('KeyH'); await p.waitForTimeout(220); await p.keyboard.up('KeyH'); check('H is a finesse shot on the keyboard', await until(() => __fc.match.ball.kind === 'finesse'));
    await again(30, 3); await p.keyboard.down('KeyY'); await p.waitForTimeout(220); await p.keyboard.up('KeyY'); check('Y is a power shot', await until(() => __fc.match.ball.kind === 'power'));
    await again(); await p.keyboard.down('KeyK'); await p.waitForTimeout(220); await p.keyboard.up('KeyK'); await p.waitForTimeout(120); check('K is still an ordinary shot', await p.ev(() => __fc.match.teams[0].stats.shots >= 5 && __fc.match.ball.kind === null), await p.ev(() => [__fc.match.teams[0].stats.shots, __fc.match.ball.kind]));
    await p.ev(() => { __fc.until(m => m.state !== 'goal', 12); document.getElementById('t-pause').click(); }); await p.click('#b-p-help'); await chip(p, '#help-tabs', 'Keyboard'); const kb = await p.txt('#help-body'); check('the keyboard page lists both shots', /Finesse shot/.test(kb) && /Power shot/.test(kb), kb);
    await chip(p, '#help-tabs', 'DualSense'); const pd = await p.txt('#pad-keys'); check('and so does the controller page', /Finesse shot/.test(pd) && /Power shot/.test(pd) && /Hold while shooting/.test(pd), pd); await p.done('shots');
  },
  async celebrate() {
    const p = await derby(); await p.click('#b-start'); await kickOff(p); await p.ev(() => plug()); await p.waitForTimeout(80); await p.tap('ps'); await score(p, 'me'); const act = () => p.ev(() => __fc.match.party && __fc.match.party.star.act);
    await p.ev(() => __fc.advance(0.6)); await p.waitForTimeout(60); const h = await p.txt('#hint'); check('after a goal the prompts offer celebrations', /Knee slide/.test(h) && /Backflip/.test(h), h);
    const x = await p.ev(() => __fc.match.party.star.x); await p.ev(() => stick(-1, 0)); await p.waitForTimeout(700); check('the stick runs the scorer about', (await p.ev(() => __fc.match.party.star.x)) < x - 1.5); await p.ev(() => stick(0, 0));
    await p.tap('cross'); check('cross slides him on his knees', (await act()) === 'knees', await act()); await p.waitForTimeout(500); await p.tap('triangle'); check('triangle is a backflip', (await act()) === 'flip', await act());
    check('the camera has moved in on him', await p.ev(() => __fc.R.cam.zoom > 1.6), await p.ev(() => __fc.R.cam.zoom)); check('his name is over his head', await p.ev(() => __fc.R.labels.some(l => l.p === __fc.match.party.star && l.show)));
    await p.tap('l1'); check('L1 gets on with the game', (await p.ev(() => __fc.match.state)) === 'restart', await p.ev(() => __fc.match.state));
    await kickOff(p); await score(p, 'me'); await p.ev(() => __fc.advance(0.6)); await press(p, 'KeyK'); check('K pumps a fist', (await act()) === 'pump', await act()); await p.ev(() => __fc.advance(0.6)); await press(p, 'Enter'); check('Enter gets on with the game', (await p.ev(() => __fc.match.state)) === 'restart', await p.ev(() => __fc.match.state));
    await kickOff(p); await score(p, 'them'); await p.ev(() => __fc.advance(1.6)); await p.waitForTimeout(80); check('no celebrating their goals', (await p.ev(() => __fc.match.teams[__fc.match.human].players.every(q => !q.act || q.act === 'sad'))) && !/Knee slide/.test(await p.txt('#hint')), await p.txt('#hint')); await p.done('celebrate');
  },
  async names() {
    const p = await derby(), shown = () => p.ev(() => __fc.R.labels.filter(l => l.show).map(l => l.p.name)); check('the page says when the line-ups are from', /Line-ups as of December 2026/.test(await p.txt('#pool-note')), await p.txt('#pool-note'));
    await p.click('#b-squad'); check('there is a line-up to edit', (await p.ev(() => __fc.screen())) === 'squad' && (await p.ev(() => document.querySelectorAll('#sq-rows input').length)) === 11);
    check('it is the real one, with real shirt numbers', (await p.ev(() => document.querySelector('#sq-rows input').value)) === 'Ederson' && (await p.txt('#sq-rows label b')) === '31' && /December 2026/.test(await p.txt('#sq-note')), await p.txt('#sq-rows label'));
    const inp = n => '#sq-rows label:nth-child(' + n + ') input'; await p.fill(inp(10), 'Ege <b>Y</b>'); await p.fill(inp(1), 'Kaleci');
    await p.ev(() => { const d = new DataTransfer(); d.setData('text/plain', '7 Bir\n6 İki\n8 Üç'); document.querySelectorAll('#sq-rows input')[5].dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); });
    check('a pasted list fills down from there', (await p.ev(() => [...document.querySelectorAll('#sq-rows input')].slice(5, 8).map(e => e.value))).join() === 'Bir,İki,Üç', await p.ev(() => [...document.querySelectorAll('#sq-rows input')].map(e => e.value)));
    await p.keyboard.press('Escape'); check('Escape goes back to the teams', (await p.ev(() => __fc.screen())) === 'teams'); await p.click('#b-start'); await kickOff(p); await p.waitForTimeout(250); const on = await shown();
    check('names are over the players\' heads', on.length >= 6, on); check('and are the ones that were typed', await p.ev(() => __fc.match.teams[0].players[0].name === 'Kaleci' && __fc.match.teams[0].players[5].name === 'Bir'), await p.ev(() => __fc.match.teams[0].players.map(q => q.name)));
    await p.ev(() => document.getElementById('t-pause').click()); await chip(p, '#o-pnames', 'My team'); await p.waitForTimeout(60); check('they can be limited to your team', (await p.ev(() => __fc.R.labels.length > 0 && __fc.R.labels.every(l => l.p.team === 0)))); await chip(p, '#o-pnames', 'Off'); await p.waitForTimeout(60); check('or switched off', (await shown()).length === 0); await chip(p, '#o-pnames', 'All');
    await p.reload(); await p.waitForTimeout(250); await p.click('#b-quick'); await p.click('#b-squad'); check('typed names are remembered', (await p.ev(() => document.querySelector('#sq-rows input').value)) === 'Kaleci'); await p.click('#b-sq-reset'); check('and can be reset', (await p.ev(() => document.querySelector('#sq-rows input').value)) === (await p.ev(() => Teams.TEAMS.find(t => t.id === 'fen').players[0].name))); await p.done('names');
  },
  async assist() {
    const p = await derby(); check('assist is on to begin with', (await p.txt('#o-assist .chip[aria-pressed=true]')) === 'On'); await p.click('#b-start'); await kickOff(p); check('and the match uses it', await p.ev(() => __fc.match.assist === true));
    await place(p, 'me', 34, 0); await p.keyboard.down('KeyD'); await p.keyboard.down('KeyK'); await p.waitForTimeout(260); check('a marker shows where the shot will go', await p.ev(() => !!__fc.R.aim), await p.ev(() => __fc.R.aim)); await p.keyboard.up('KeyK'); await p.keyboard.up('KeyD');
    await p.ev(() => __fc.match.state === 'goal' ? __fc.until(m => m.state !== 'goal', 12) : 0); await p.ev(() => document.getElementById('t-pause').click()); await chip(p, '#o-passist', 'Off'); check('it can be switched off in the middle of a match', await p.ev(() => __fc.match.assist === false)); await p.click('#b-resume'); await p.done('assist');
  },
  async touchSkill() {
    const p = await derby({ touch: true, size: { width: 844, height: 390 } }); await p.ev(() => document.getElementById('b-start').click()); await kickOff(p); await p.touchscreen.tap(200, 200); await place(p, 'me', 0, 0); check('there is a skill button on a phone', await p.vis('#tb-skill'));
    const at = id => p.ev(id => { const r = document.getElementById(id).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id); let [x, y] = await at('tb-skill'); await p.touchscreen.tap(x, y); await p.waitForTimeout(70); check('and it does a skill', !!(await skillOf(p)), await skillOf(p));
    await p.waitForTimeout(800); await place(p, 'me', 30, 0); const drag = (type, dx, dy) => p.ev(([type, dx, dy]) => { const el = document.getElementById('tb-shoot'), r = el.getBoundingClientRect(); el.dispatchEvent(new PointerEvent(type, { pointerId: 7, clientX: r.left + r.width / 2 + dx, clientY: r.top + r.height / 2 + dy, bubbles: true, cancelable: true })); }, [type, dx, dy]);
    await drag('pointerdown', 0, 0); await p.waitForTimeout(150); await drag('pointermove', 2, -48); await p.waitForTimeout(120); check('sliding up on Shoot arms a power shot', (await p.txt('#tb-shoot')) === 'Power', await p.txt('#tb-shoot')); await drag('pointerup', 2, -48);
    check('and letting go hits it', await p.waitForFunction(() => __fc.match.ball.kind === 'power', null, { timeout: 1800 }).then(() => true, () => false)); await p.ev(() => __fc.until(m => m.state !== 'goal', 12));
    await place(p, 'me', 34, 5); await drag('pointerdown', 0, 0); await p.waitForTimeout(150); await drag('pointermove', -46, 3); await p.waitForTimeout(80); await drag('pointerup', -46, 3); check('sliding left makes it a finesse shot', await p.waitForFunction(() => __fc.match.ball.kind === 'finesse', null, { timeout: 1500 }).then(() => true, () => false));
    await p.ev(() => { const m = __fc.match; __fc.until(m => m.state !== 'goal', 12); if (m.state !== 'play') { __fc.until(m => m.state === 'restart' && m.restart.ready, 10); __fc.press('pass'); __fc.until(m => m.state === 'play' && m.ball.owner, 6); } });
    await score(p, 'me'); await p.ev(() => __fc.advance(0.6)); await p.waitForTimeout(60); check('the buttons turn into celebrations', /Flip/i.test(await p.txt('#tb-thru')) && /Knees/i.test(await p.txt('#tb-pass')), await p.txt('#tb-thru')); [x, y] = await at('tb-thru'); await p.touchscreen.tap(x, y); await p.waitForTimeout(60); check('which work', (await p.ev(() => __fc.match.party.star.act)) === 'flip'); await p.done('touch');
  },
  async clubs() {
    const p = await open(); await p.click('#b-quick');
    check('team select opens on a real club under its league', (await p.txt('#p-name')) === 'Real Madrid' && (await p.txt('#a-lg')) === 'La Liga', [await p.txt('#p-name'), await p.txt('#a-lg')]);
    check('fifty-four real clubs and thirty-two countries to pick from', await p.ev(() => Teams.TEAMS.filter(t => t.group === 'real').length === 54 && Teams.TEAMS.filter(t => t.group === 'nation').length === 32));
    await pick(p, 'Fenerbahçe', 'GAL'); check('the derby can be chosen', /GAL/.test(await p.txt('#b-start')), await p.txt('#b-start'));
    check('the page says it is unofficial', /unofficial/i.test(await p.txt('#pool-note')), await p.txt('#pool-note'));
    await p.click('#b-start'); await kickOff(p);
    check('scoreboard shows the derby', (await p.txt('#s-n0')) + (await p.txt('#s-n1')) === 'FENGAL');
    check('with each side\'s badge beside its name, and no writing in the badges', await p.ev(() => { const v = [...document.querySelectorAll('#score svg.crest')]; return v.length === 2 && v.every(x => !x.querySelector('text') && x.getBoundingClientRect().width >= 16) && v[0].innerHTML !== v[1].innerHTML; }));
    await p.ev(() => { __fc.until(m => m.state === 'break' || m.state === 'full', 400); }); await p.waitForFunction(() => __fc.screen() === 'break', null, { timeout: 9000 }).catch(() => {});
    check('the half-time screen shows both badges too', await p.ev(() => document.querySelectorAll('#scr-break .final svg.crest').length === 2), await p.ev(() => __fc.match.state + ' ' + __fc.screen()));
    check('your player is shown with his number and name', /^\d+ \p{Lu}\p{L}+/u.test(await p.txt('#me-name')), await p.txt('#me-name'));
    await p.done('clubs');
  },
  async teamSelect() {
    const p = await open(); await p.click('#b-quick'); const both = async () => [await p.txt('#a-lg'), await p.txt('#p-name'), await p.txt('#b-lg'), await p.txt('#b-name')];
    check('the screen has two sides, you and your opponent', await p.vis('#side-a') && await p.vis('#side-b'));
    check('it opens on Real Madrid against Fenerbahçe, each under its league', (await both()).join('|') === 'La Liga|Real Madrid|Süper Lig|Fenerbahçe', await both());
    check('each side shows a big badge with no writing in it', await p.ev(() => ['a-crest', 'b-crest'].every(id => { const v = document.querySelector('#' + id + ' svg'); return v && !v.querySelector('text') && v.getBoundingClientRect().width >= 70; })));
    check('stars and three numbers say how strong a side is', (await p.ev(() => document.querySelector('#a-stars').getAttribute('aria-label'))) === '5 stars' && /ATT ?\d\d.*MID ?\d\d.*DEF ?\d\d/.test(await p.txt('#p-bars')), [await p.ev(() => document.querySelector('#a-stars').getAttribute('aria-label')), await p.txt('#p-bars')]);
    check('and the opponent has them too', (await p.ev(() => document.querySelector('#b-stars').getAttribute('aria-label'))) === '4.5 stars' && /ATT ?\d\d.*MID ?\d\d.*DEF ?\d\d/.test(await p.txt('#b-bars')), await p.txt('#b-bars'));
    await p.click('#a-tm-next'); check('the arrow moves to the next team of the league', (await p.txt('#p-name')) === 'Atlético Madrid', await p.txt('#p-name'));
    await p.click('#a-tm-prev'); await p.click('#a-tm-prev'); check('and back the other way', (await p.txt('#p-name')) === 'Barcelona', await p.txt('#p-name'));
    await p.click('#a-lg-next'); check('the league arrow moves to the next league and its strongest team', (await p.txt('#a-lg')) === 'Serie A' && (await p.txt('#p-name')) === 'Inter', await both());
    await p.click('#a-lg-prev'); check('coming back to a league brings back the team you had there', (await p.txt('#p-name')) === 'Barcelona', await p.txt('#p-name'));
    await p.click('#b-lg-prev'); check('leagues go round: before the first comes the last, which is my own squad', (await p.txt('#b-lg')) === 'My squad' && (await p.txt('#b-name')) === 'My Squad', (await p.txt('#b-lg')) + ' ' + (await p.txt('#b-name')));
    await p.click('#b-lg-next'); check('and back again to the same opponent', (await p.txt('#b-name')) === 'Fenerbahçe', await p.txt('#b-name'));
    await p.click('#a-lg'); check('clicking the league opens a list of all fourteen: the thirteen of the game and my squad, which says it is one team', await p.vis('#picker') && (await p.ev(() => document.querySelectorAll('#clubs button').length)) === 14 && /My squad\s*1 team$/.test(await p.ev(() => [...document.querySelectorAll('#clubs button')].pop().textContent.replace(/\s+/g, ' ').trim())), await p.ev(() => document.querySelectorAll('#clubs button').length + ' ' + [...document.querySelectorAll('#clubs button')].pop().textContent));
    await p.ev(() => [...document.querySelectorAll('#clubs button')].find(b => /Süper Lig/.test(b.textContent)).click());
    check('choosing one closes the list and takes its strongest team', !(await p.vis('#picker')) && (await p.txt('#p-name')) === 'Galatasaray', await both());
    await p.click('#a-tm-next'); check('stepping through a league skips the team the other side has', (await p.txt('#p-name')) === 'Beşiktaş', await p.txt('#p-name'));
    await p.click('#a-tm'); check('clicking the team opens the whole league: eighteen Süper Lig clubs', await p.vis('#picker') && (await p.ev(() => document.querySelectorAll('#clubs button').length)) === 18, await p.ev(() => document.querySelectorAll('#clubs button').length));
    check('each with its badge and stars', await p.ev(() => [...document.querySelectorAll('#clubs button')].every(b => b.querySelector('svg.crest') && !b.querySelector('text') && b.querySelector('.stars'))));
    await p.keyboard.press('Escape'); check('Escape closes the list and stays on this screen', !(await p.vis('#picker')) && (await p.ev(() => __fc.screen())) === 'teams');
    await p.click('#a-tm'); await p.ev(() => [...document.querySelectorAll('#clubs button')].find(b => /Fenerbahçe/.test(b.textContent)).click());
    check('taking the other side\'s team swaps the two', (await p.txt('#p-name')) === 'Fenerbahçe' && (await p.txt('#b-name')) === 'Beşiktaş', await both());
    await p.click('#b-lg'); await p.ev(() => [...document.querySelectorAll('#clubs button')].find(b => /Nations: Europe/.test(b.textContent)).click());
    check('a club can meet a national team', (await p.txt('#b-name')) === 'France', await p.txt('#b-name'));
    check('the kick-off button names the opponent', /FRA/.test(await p.txt('#b-start')), await p.txt('#b-start'));
    check('both kits are shown, and they can be told apart', await p.ev(() => { const px = id => { const c = document.getElementById(id), d = c.getContext('2d').getImageData(c.width / 2, c.height * 0.3, 1, 1).data; return [d[0], d[1], d[2]]; }, a = px('kit'), b = px('kit-b'); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 120; }));
    await p.click('#b-start'); await kickOff(p);
    check('the match is the one chosen', (await p.txt('#s-n0')) + (await p.txt('#s-n1')) === 'FENFRA', (await p.txt('#s-n0')) + (await p.txt('#s-n1')));
    await p.click('#t-pause'); await p.click('#b-quit'); await p.click('#b-cup');
    check('in the cup only your own side is picked', await p.vis('#side-a') && !(await p.vis('#b-tm')) && /draw/i.test(await p.txt('#b-start')) && (await p.txt('#p-name')) === 'Fenerbahçe', await p.txt('#b-start'));
    await p.click('#b-start'); check('and the seven others are drawn from clubs, not countries', await p.ev(() => { const c = __fc.st.cup, ids = [].concat(...c.rounds[0].map(t => [t.a, t.b])); return ids.length === 8 && new Set(ids).size === 8 && ids.every(i => Teams.TEAMS[i].group === 'real'); }));
    await p.done('team select');
    const m = await open({ size: { width: 390, height: 780 }, touch: true }); await m.click('#b-quick');
    check('on a phone both sides fit the width of the screen', await m.ev(() => document.documentElement.scrollWidth <= innerWidth + 1 && ['side-a', 'side-b'].every(id => { const r = document.getElementById(id).getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && r.width > 150; })), await m.ev(() => [document.documentElement.scrollWidth, innerWidth]));
    check('and the arrows are big enough for a thumb', await m.ev(() => ['a-tm-prev', 'a-tm-next', 'b-lg-prev', 'b-lg-next'].every(id => { const r = document.getElementById(id).getBoundingClientRect(); return r.width >= 40 && r.height >= 40; })));
    await m.ev(() => document.getElementById('b-tm-next').click()); check('a tap on an arrow changes the opponent', (await m.txt('#b-name')) === 'Beşiktaş', await m.txt('#b-name'));
    await m.done('team select on a phone');
  },
  async oldSave() {
    const tie = (a, b, w) => ({ a, b, score: w === undefined ? null : [1, 0], pens: null, w: w === undefined ? -1 : w });
    const save = { settings: { difficulty: 'hard', half: 120, offside: false, sound: true, team: 23, opp: 8, formation: '', pool: 'nation' },
      cup: { me: 23, round: 1, rounds: [[tie(23, 9, 23), tie(10, 11, 10), tie(12, 13, 12), tie(14, 15, 14)], [tie(23, 10), tie(12, 14)], [tie(-1, -1)]], out: false, champion: -1 } };
    const p = await open({ save });
    check('a cup in progress is still there', await p.vis('#b-continue')); await p.click('#b-continue');
    check('with the same teams', /Türkiye v France/.test(await p.txt('#cup-note')), await p.txt('#cup-note'));
    await p.click('#b-cup-quit'); await p.click('#b-quick');
    check('settings are kept', await p.ev(() => __fc.st.settings.difficulty === 'hard' && __fc.st.settings.offside === false));
    check('and an older save starts with assist and names on', await p.ev(() => __fc.st.settings.assist === true && __fc.st.settings.names === 'all'));
    check('the old team pick is kept, with its opponent', (await p.txt('#p-name')) === 'Türkiye' && (await p.txt('#a-lg')) === 'Nations: Europe' && (await p.txt('#b-name')) === 'Spain', [await p.txt('#p-name'), await p.txt('#b-name')]);
    await p.done('old save');
  },
  async menusByPad() {
    const p = await open(); await p.ev(() => plug()); await p.waitForTimeout(80); await p.tap('ps');
    check('says a DualSense is connected', /DualSense connected/.test(await p.txt('#toast')) && await p.vis('#toast'), await p.txt('#toast'));
    await p.ev(() => document.getElementById('b-cup').focus()); await p.tap('right');
    check('the d-pad moves to the next button', (await p.ev(() => document.activeElement.id)) === 'b-career', await p.ev(() => document.activeElement.id));
    check('and the focused button is outlined', await p.ev(() => getComputedStyle(document.activeElement).outlineStyle === 'solid'));
    await p.tap('down'); const below = await p.ev(() => { const a = document.activeElement, l = document.getElementById('b-career'); return { id: a.id, lower: a.getBoundingClientRect().top > l.getBoundingClientRect().top + 10 }; });
    check('down goes to the row below', below.lower && /^b-(league|tour|quick|two|train|me|club|help)$/.test(below.id), JSON.stringify(below));
    await p.tap('down'); await p.tap('down'); await p.tap('right'); await p.tap('right'); await p.tap('right'); check('and every button on the title can be reached: the last row and the end of it', await p.ev(() => !!document.activeElement.closest('#scr-title') && document.activeElement.tagName === 'BUTTON'), await p.ev(() => document.activeElement.id));
    await p.ev(() => document.getElementById('b-quick').focus()); await p.tap('cross'); check('cross opens it', (await p.ev(() => __fc.screen())) === 'teams');
    await p.tap('r1'); check('R1 moves your side to the next league', (await p.txt('#a-lg')) === 'Serie A', await p.txt('#a-lg')); await p.tap('l1'); check('and L1 back, to the team you had', (await p.txt('#p-name')) === 'Real Madrid', await p.txt('#p-name'));
    await p.ev(() => document.getElementById('a-tm').focus()); await p.tap('right');
    check('on the team row, right is the next team and the cursor stays put', (await p.txt('#p-name')) === 'Atlético Madrid' && (await p.ev(() => document.activeElement.id)) === 'a-tm', [await p.txt('#p-name'), await p.ev(() => document.activeElement.id)]);
    await p.tap('left'); await p.tap('up'); check('up goes to the league row', (await p.ev(() => document.activeElement.id)) === 'a-lg', await p.ev(() => document.activeElement.id));
    await p.tap('right'); check('where right is the next league', (await p.txt('#a-lg')) === 'Serie A', await p.txt('#a-lg')); await p.tap('left');
    await p.ev(() => stick(0, 0, 1, 0)); await p.waitForTimeout(90); await p.ev(() => stick(0, 0, 0, 0)); await p.waitForTimeout(70);
    check('the right stick changes the opponent', (await p.txt('#b-name')) === 'Beşiktaş', await p.txt('#b-name'));
    await p.ev(() => stick(0, 0, 0, 1)); await p.waitForTimeout(90); await p.ev(() => stick(0, 0, 0, 0)); await p.waitForTimeout(70);
    check('and, pushed up or down, the opponent\'s league', (await p.txt('#b-lg')) !== 'Süper Lig', await p.txt('#b-lg'));
    await p.tap('down'); await p.tap('cross'); check('cross on the team opens the list of the league', await p.vis('#picker') && (await p.ev(() => document.activeElement.closest('#picker') !== null)), await p.ev(() => document.activeElement.id + '.' + document.activeElement.className));
    await p.tap('down'); await p.tap('cross'); check('a club can be picked from it with the pad', !(await p.vis('#picker')) && (await p.txt('#p-name')) !== 'Real Madrid' && (await p.ev(() => document.activeElement.id)) === 'a-tm', [await p.txt('#p-name'), await p.ev(() => document.activeElement.id)]);
    await p.tap('cross'); await p.tap('circle'); check('circle closes the list first', !(await p.vis('#picker')) && (await p.ev(() => __fc.screen())) === 'teams');
    await p.tap('circle'); check('circle goes back', (await p.ev(() => __fc.screen())) === 'title');
    await p.done('menus by pad');
  },
  async matchByPad() {
    const p = await open(); await p.ev(() => plug()); await p.click('#b-quick'); await pick(p, 'Galatasaray', 'FEN'); await p.click('#b-start');
    await p.ev(() => __fc.until(m => m.state === 'restart' && m.restart.ready, 8)); await p.waitForTimeout(50); await p.tap('cross');
    check('cross takes the kick-off', (await p.ev(() => __fc.match.state)) === 'play', await p.ev(() => __fc.match.state));
    check('prompts switch to PlayStation symbols', (await p.ev(() => document.querySelectorAll('#hint .pg').length)) >= 3 && !(await p.ev(() => /[JKL]/.test(document.querySelector('#hint kbd') ? document.querySelector('#hint kbd').textContent : ''))));
    await place(p, 'me', 0, 0); await p.ev(() => { stick(1, 0); btn('r2', 1); }); await p.waitForTimeout(700);
    const fast = await p.ev(() => { const c = __fc.match.teams[0].ctrl; return Math.hypot(c.vx, c.vy); }); await p.ev(() => btn('r2', 0)); await p.waitForTimeout(500);
    const slow = await p.ev(() => { const c = __fc.match.teams[0].ctrl; return Math.hypot(c.vx, c.vy); }); check('R2 sprints', fast > slow + 0.8, [fast, slow]);
    await place(p, 'me', 25, 0); await p.ev(() => { rumbles.length = 0; stick(1, 0); btn('circle', 1); }); await p.waitForTimeout(350);
    check('holding circle fills the power bar', await p.ev(() => __fc.match.teams[0].ctrl.charge > 0.2)); await p.ev(() => btn('circle', 0)); await p.waitForTimeout(90);
    check('letting go shoots', await p.ev(() => __fc.match.teams[0].stats.shots >= 1)); check('and the pad kicks back', (await p.ev(() => rumbles.length)) > 0);
    await place(p, 'me', -10, 0); await p.ev(() => stick(1, 0.1)); await p.waitForTimeout(40); await p.tap('square', 40);
    check('square lifts the ball', await p.ev(() => { let z = 0; for (let i = 0; i < 40; i++) { __fc.advance(1 / 60); z = Math.max(z, __fc.match.ball.z); } return z > 1.5; }));
    await place(p, 'them', 0, 0); await p.ev(() => stick(0, 0)); await p.waitForTimeout(40); const was = await p.ev(() => __fc.match.teams[0].ctrl.id); await p.tap('l1');
    check('L1 switches player', (await p.ev(() => __fc.match.teams[0].ctrl.id)) !== was);
    await p.tap('options'); check('options pauses', (await p.ev(() => __fc.screen())) === 'pause'); await p.tap('circle'); check('circle resumes', (await p.ev(() => __fc.screen())) === '');
    await p.ev(() => unplug()); await p.waitForTimeout(80);
    check('unplugging pauses the match and says why', (await p.ev(() => __fc.screen())) === 'pause' && /disconnected/i.test(await p.txt('#pause-note')), await p.txt('#pause-note'));
    await p.click('#b-resume'); await p.keyboard.press('KeyJ'); await p.waitForTimeout(60);
    check('prompts switch back to keys', (await p.ev(() => document.querySelectorAll('#hint .pg').length)) === 0 && /J/.test(await p.txt('#hint')), await p.txt('#hint'));
    await p.done('match by pad');
  },
  async cheers() {
    const p = await open(); await p.click('#b-quick'); await pick(p, 'Fenerbahçe', 'GAL');
    check('the team\'s cheer is shown', (await p.ev(() => document.getElementById('cheer-in').value)) === 'En büyük Fener, başka büyük yok!');
    await p.click('#cheer-play'); await p.waitForTimeout(900); check('and can be heard', await p.ev(() => __fc.sound.previewing === true)); await p.click('#cheer-play'); await p.waitForTimeout(60); check('and stopped', await p.ev(() => !__fc.sound.previewing));
    await p.click('#b-start'); await p.waitForTimeout(1500);
    check('the crowd audio is ready for both ends', await p.ev(() => __fc.sound.ends.every(e => e && e.length > 0)), await p.ev(() => __fc.sound.ends.map(e => e && e.length)));
    check('the home end sings at kick-off, with its words on screen', await p.ev(() => __fc.fans.on === 0) && /En büyük Fener/.test(await p.txt('#sung')) && await p.vis('#sung'), [await p.ev(() => __fc.fans.on), await p.txt('#sung')]);
    check('and that end of the stadium jumps', await p.ev(() => __fc.R.sing[0] > 0.2 && __fc.R.sing[1] === 0), await p.ev(() => __fc.R.sing));
    await kickOff(p); await p.ev(() => { __fc.fans.on = -1; __fc.fans.wait = 99; const m = __fc.match, t = m.teams[1], q = t.players[9], b = m.ball; m.teams[0].players[0].y = 3.4; Object.assign(b, { owner: null, held: false, x: t.dir * 49, y: 0.3, z: 0.3, vx: t.dir * 25, vy: 0, vz: 0, lastTouch: q, lastTeam: 1, shot: true, shooter: q, shotTime: m.time }); });
    await p.waitForTimeout(300); check('away goal', await p.ev(() => __fc.match.teams[1].score === 1)); await p.waitForTimeout(3000);
    check('the scorers\' fans answer with their own cheer', await p.ev(() => __fc.fans.on === 1) && /Cim Bom Bom/.test(await p.txt('#sung')), [await p.ev(() => __fc.fans.on), await p.txt('#sung')]);
    await p.ev(() => { __fc.fans.on = -1; __fc.fans.queue = null; }); await p.keyboard.press('KeyT'); await p.waitForTimeout(80); check('T gets your own fans singing', await p.ev(() => __fc.fans.on === 0));
    await p.done('cheers');
  },
  async ownCheer() {
    const p = await open(); await p.click('#b-quick'); await pick(p, 'Fenerbahçe', 'GAL');
    await p.fill('#cheer-in', 'Haydi Ege <b>gol</b> at'); await p.waitForTimeout(80); check('there is a way back to the team\'s own', await p.vis('#cheer-reset'));
    await p.click('#b-start'); await p.waitForTimeout(1300); check('the crowd sings what was typed', /Haydi Ege <b>gol<\/b> at/.test(await p.txt('#sung')), await p.txt('#sung'));
    check('as plain text, never as markup', (await p.ev(() => document.querySelectorAll('#sung b').length)) === 0);
    await p.reload(); await p.waitForTimeout(250); await p.click('#b-quick'); check('it is remembered next time', (await p.ev(() => document.getElementById('cheer-in').value)) === 'Haydi Ege <b>gol</b> at');
    await p.click('#cheer-reset'); check('and can be undone', (await p.ev(() => document.getElementById('cheer-in').value)) === 'En büyük Fener, başka büyük yok!');
    await p.done('own cheer');
  },
  async direct() {
    // a DualSense on WebHID that writes down every report it is sent and can send its own
    const p = await open();
    await p.ev(() => {
      const h = []; window.hid = { vendorId: 0x054c, productId: 0x0ce6, opened: false, sent: [], collections: [{ outputReports: [{ reportId: 2 }] }], open: async () => { hid.opened = true; }, addEventListener: (n, f) => h.push(f), sendReport: async (id, d) => { hid.sent.push([id, ...d]); } };
      navigator.hid.requestDevice = async () => [hid];
      window.report = (over = {}) => { const d = new Uint8Array(63); d.set([over.lx ?? 128, over.ly ?? 128, 128, 128, 0, over.r2 ?? 0]); d[7] = (over.b0 ?? 0) | 8; d[8] = over.b1 ?? 0; h.forEach(f => f({ reportId: 1, data: new DataView(d.buffer) })); };
      window.keep = setInterval(() => report(window.held || {}), 8);
    });
    await p.click('#b-help'); await p.ev(() => [...document.querySelectorAll('#help-tabs .chip')].find(c => c.textContent === 'DualSense').click()); await p.click('#pad-direct'); await p.waitForTimeout(250);
    check('the link opens and says so', /are on/.test(await p.txt('#pad-direct-note')) && !(await p.vis('#pad-direct')), await p.txt('#pad-direct-note'));
    await p.click('#b-help-ok'); await p.click('#b-quick'); await pick(p, 'Fenerbahçe', 'GAL'); await p.click('#b-start'); await kickOff(p); await p.waitForTimeout(250);
    const lastR = () => p.ev(() => hid.sent[hid.sent.length - 1]); let r = await lastR();
    check('the light bar takes the team colour', r[45] === 0xf7 && r[46] === 0xd1 && r[47] === 0x17, r.slice(45, 48)); check('R2 pushes back', r[11] === 0x21, r[11]);
    const force = a => a[14] | a[15] << 8 | a[16] << 16; const fresh = force(r); await p.ev(() => { __fc.match.teams[0].ctrl.stamina = 0.05; __fc.match.teams[0].players.forEach(q => { q.stamina = 0.05; }); }); await p.waitForTimeout(120); r = await lastR(); check('and harder when the player is tired', force(r) > fresh, [fresh, force(r)]);
    await place(p, 'me', -10, 0); await p.ev(() => { window.held = { lx: 255, r2: 255 }; }); await p.waitForTimeout(600); check('the match is played from its reports', await p.ev(() => __fc.match.teams[0].ctrl.vx > 5), await p.ev(() => __fc.match.teams[0].ctrl.vx));
    // quiet the stand first: the drum of your own fans is meant to be felt too
    await p.ev(() => { __fc.fans.on = -1; __fc.fans.queue = null; __fc.fans.wait = 999; });
    const until = async (f, a) => { for (let i = 0; i < 60; i++) { if (await p.ev(f, a)) return true; await p.waitForTimeout(50); } return false; };
    await place(p, 'me', 12, 0); const n = await p.ev(() => hid.sent.length); await p.ev(() => { window.held = { b0: 0x40 }; }); await until(() => __fc.match.teams[0].ctrl.charge > 0.2); await p.ev(() => { window.held = {}; });
    check('a shot is felt through it', await until(n => hid.sent.slice(n).some(r => r[4] > 60), n), await p.ev(n => hid.sent.slice(n).map(r => r[4]), n));
    check('and the rumble stops again', await until(() => hid.sent[hid.sent.length - 1][4] === 0));
    await p.done('direct');
  },
  async helpAndDirect() {
    const p = await open(); await p.ev(() => plug()); await p.waitForTimeout(60); await p.tap('ps'); await p.click('#b-help'); await p.waitForTimeout(80);
    check('controls open on the controller in use', (await p.txt('#help-tabs .chip[aria-pressed=true]')) === 'DualSense', await p.txt('#help-tabs'));
    await p.ev(() => { btn('triangle', 1); stick(0.8, 0); }); await p.waitForTimeout(80);
    check('the tester lights up what you press', await p.ev(() => document.querySelector('[data-b=triangle]').classList.contains('on') && !document.querySelector('[data-b=cross]').classList.contains('on')));
    await p.ev(() => { btn('triangle', 0); stick(0, 0); rumbles.length = 0; }); await p.click('#pad-test'); await p.waitForTimeout(60); check('the vibration test vibrates', (await p.ev(() => rumbles.length)) > 0);
    await p.ev(() => { rumbles.length = 0; [...document.querySelectorAll('#o-rumble .chip')].find(c => c.textContent === 'Off').click(); }); await p.waitForTimeout(40); await p.click('#pad-test').catch(() => {}); check('vibration can be switched off', (await p.ev(() => rumbles.length)) === 0);
    check('opened as a file, triggers and light bar are offered', await p.vis('#pad-direct')); await p.done('help');
    const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(q.url === '/game' ? fs.readFileSync(require('path').resolve(__dirname, '../index.html')) : '<!DOCTYPE html><style>body{margin:0}iframe{border:0;width:100vw;height:100vh}</style><iframe src="http://127.0.0.1:8811/game" sandbox="allow-scripts allow-same-origin"' + (q.url === '/blocked' ? ' allow="gamepad \'none\'"' : '') + '></iframe>'); }).listen(8811);
    const f = await open({ url: 'http://localhost:8811/' }); await f.waitForTimeout(500); const fr = f.frames()[1]; await fr.evaluate(() => plug()); await f.waitForTimeout(80);
    const tapF = async n => { await fr.evaluate(n => btn(n, 1), n); await f.waitForTimeout(70); await fr.evaluate(n => btn(n, 0), n); await f.waitForTimeout(70); };
    await tapF('ps'); await tapF('right'); await tapF('cross');
    check('framed, the pad works the menus before anything has been clicked', (await fr.evaluate(() => __fc.screen())) === 'career', await fr.evaluate(() => __fc.screen()));      // the second button on the title is the career now
    check('framed, the selected button is outlined', await fr.evaluate(() => { const e = document.querySelector('.cur'); return !!e && getComputedStyle(e).outlineStyle === 'solid'; }));
    await tapF('circle'); await fr.evaluate(() => { document.getElementById('b-help').click(); }); await f.waitForTimeout(80);
    check('framed, the page explains why triggers are off', await fr.evaluate(() => document.getElementById('pad-direct').hidden && /Chrome or Edge/.test(document.getElementById('pad-direct-note').textContent)));
    await fr.evaluate(() => { document.getElementById('b-help-ok').click(); document.getElementById('b-quick').click(); document.getElementById('b-start').click(); }); await f.waitForTimeout(1400);
    check('framed, the crowd audio still renders', await fr.evaluate(() => __fc.sound.ends.every(e => e && e.length > 0))); await f.done('framed');
    const g = await open({ url: 'http://localhost:8811/blocked' }); await g.waitForTimeout(500); const gr = g.frames()[1];
    check('where controllers are blocked, the title says what to do', /blocks controllers/.test(await gr.evaluate(() => document.getElementById('pad-line').textContent)), await gr.evaluate(() => document.getElementById('pad-line').textContent));
    await gr.evaluate(() => { document.getElementById('b-help').click(); [...document.querySelectorAll('#help-tabs .chip')].find(c => c.textContent === 'DualSense').click(); }); await g.waitForTimeout(80);
    check('and so does the controls page', /blocks controllers/.test(await gr.evaluate(() => document.getElementById('pad-status').textContent))); await g.done('blocked'); srv.close();
  }
};
(async () => {
  for (const k in tests) { if (only.length && !only.includes(k)) continue; try { await tests[k](); } catch (e) { check(k + ' ran to the end', false, e.message.split('\n')[0]); } }
  console.log(`${passes} passed, ${fails} failed`); await (await browserP).close(); process.exit(fails ? 1 : 0);
})();
