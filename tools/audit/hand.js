#!/usr/bin/env node
// node tools/audit/hand.js [--phone] — the reader's hand on the map while a scene plays: a click and the wheel leave the
// camera with the scene (the wheel closer or further off), a drag takes it and nothing moves it after that, "Follow the
// scene" gives it back, "Watch again" plays the scene over once it has ended, another scene starts afresh, and the
// speed button does not lose anybody on the way. On the audit's own clock (page.js, `clock`). Exits 1 if any of it fails.
'use strict';
const { open } = require('./page');
const phone = process.argv.includes('--phone');
(async () => {
  const { page, errors, close } = await open({ hash: 'council-dispersed', norender: true, clock: true, viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 } });
  const fails = [], ok = (what, yes, note) => { console.log(`${yes ? 'ok  ' : 'FAIL'} ${what}${note ? ' (' + note + ')' : ''}`); if (!yes) fails.push(what); };
  const run = (s) => page.evaluate(s => window.__clock.run(s, 1 / 30), s);
  const at = () => page.evaluate(() => { const td = window.__td, c = td.camera.position, t = td.controls.target, b = document.getElementById('t-cam'); return { x: t.x, y: t.z, d: c.distanceTo(t), follow: !!td.follow(), plan: !!td.bcam(), btn: b.hidden ? '' : b.textContent, id: location.hash.slice(1), dur: td.sceneDur() / 1000 }; });
  const pick = (id) => page.evaluate(i => window.__td.select(i), id);
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), X = phone ? 150 : 400, Y = phone ? 260 : 330;

  await pick('council-dispersed'); await run(3); let a = await at();
  ok('the camera goes with Reed as the scene opens', a.follow);
  await page.mouse.click(X, Y); await run(0.5); let b = await at();
  ok('a click leaves it with him', b.follow && !b.btn);
  await run(9); a = await at(); await page.mouse.move(X, Y); for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -120); await run(0.2); b = await at();
  ok('the wheel comes closer', b.d < a.d * 0.85, `${a.d.toFixed(0)} to ${b.d.toFixed(0)} m`); ok('and the camera is still the scene’s', b.plan && !b.btn);
  a = b; await run(16); b = await at(); ok('which goes on to the next place', far(a, b) > 15, `${far(a, b).toFixed(0)} m`);

  await page.mouse.move(X, Y); await page.mouse.down(); await page.mouse.move(X + 60, Y + 20, { steps: 5 }); await page.mouse.up(); await run(2); a = await at();
  ok('a drag takes the camera, and the button offers it back', !a.plan && !a.follow && a.btn === 'Follow the scene', a.btn);
  await run(14); b = await at(); ok('and nothing moves it then', far(a, b) < 1 && Math.abs(a.d - b.d) < 1, `${far(a, b).toFixed(1)} m`);
  await page.click('#t-cam'); await run(3); b = await at(); ok('“Follow the scene” gives it back', (b.plan || b.follow) && b.btn !== 'Follow the scene');

  await pick('hotel-agency-recaptured'); await run(2); await page.mouse.move(X, Y); await page.mouse.down(); await page.mouse.move(X + 60, Y, { steps: 5 }); await page.mouse.up(); await run(25);
  const fought = await page.evaluate(() => window.__td.groups().filter(g => g.eng).every(g => g.eng.t0 !== Infinity));
  ok('what happens in a scene happens though the reader has the camera', fought);
  await pick('yunker-panic'); await run(1); b = await at(); ok('another scene has its own camera again', !b.btn && (b.follow || b.plan || await page.evaluate(() => !!window.__td.flying())));

  await run(b.dur + 3); b = await at(); ok('once it is over the button offers it again', b.btn === 'Watch again', b.btn);
  await page.click('#t-cam'); await run(2); const f = await page.evaluate(() => Math.max(...window.__td.movers().map(m => m.f || 0)));
  ok('“Watch again” plays it over', f > 0 && f < 1, `${(100 * f).toFixed(0)}% of the way`);

  for (const id of ['williams-red-cross-car', 'truck-ride']) {
    await pick(id); await run(6); await page.click('#b-speed'); await run(0.5);
    const s = await page.evaluate(() => { let off = 0, n = 0, d = 0; const td = window.__td; window.__clock.run(8, 1 / 30, () => { const f = td.follow(); if (!f || f.mv.lx == null) return; n++; const e = Math.hypot(f.mv.lx - td.controls.target.x, f.mv.ly + td.controls.target.z); d = Math.max(d, e); if (e > 0.45 * td.camera.position.distanceTo(td.controls.target)) off++; }); return { n, off, d }; });
    ok(`at another speed the camera keeps up (${id})`, s.off <= 0.05 * s.n, `${s.off} of ${s.n} frames off, ${s.d.toFixed(0)} m at most`);
  }
  await close();
  if (errors.length) { fails.push('page errors'); console.log('page errors:\n  ' + errors.slice(0, 10).join('\n  ')); }
  console.log(fails.length ? `FAIL: ${fails.length}` : 'ok'); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
