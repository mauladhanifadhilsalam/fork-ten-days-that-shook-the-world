#!/usr/bin/env node
// node tools/audit/camera.js [--step N] [--only ID,ID] [--phone] — the camera as the scenes play:
// every scene (every Nth with --step), from the scene before, whole, sampled once a second.
//   end        how far the camera is from what it looks at when the scene's time is up (it should have come in close)
//   close      the share of the time it is within 220 m (320 m on a phone)
//   on screen  in each close shot, once it has settled (2 s after it starts), the share of the shot's people (of those still
//              coming, in a shot that goes with them)
//              inside the clear part of the screen (left of the card, or above the sheet on a phone)
//   hidden     in those samples and on the way from one such shot to the next, more than half its people behind a house (a place
//              that is itself indoors left out, and the moments when they would not be in the picture anyway)
//   cut        the scene's time is up before its last planned shot, or less than 3 s after it starts (Play moves on, cutting it)
// Exits 1 if fewer than 90% of the scenes end within 250 m (360 m on a phone), more than 5% of the settled
// close-shot samples have less than 70% of their people on screen,
// more than 1% have most of them hidden, or any scene cuts its close shots.
'use strict';
const { open, watch, sceneIds } = require('./page');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const phone = args.includes('--phone'), NEAR = phone ? 320 : 220, END = phone ? 360 : 250;
(async () => {
  const step = +opt('--step', 1), all = sceneIds();
  const { page, errors, close } = await open({ hash: all[0], norender: true, clock: true, viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 } });
  const ids = opt('--only') ? opt('--only').split(',') : all.filter((id, i) => i > 0 && (i - 1) % step === 0);
  const rows = [];
  let shots = 0, shotsOff = 0, looks = 0, hid = 0;
  for (const id of ids) {
    const v = await watch(page, id, all, { ds: [], shots: 0, off: 0, looks: 0, hid: 0, on: null, at: 0, last: 0 }, (V, t, over) => {
      const td = window.__td, c = td.camera, tg = td.controls.target, b = td.bcam && td.bcam();
      if (over) return false;
      V.ds.push(c.position.distanceTo(tg)); c.updateMatrixWorld();
      if (!b || !b.i) return;
      if (b.on !== window.__on || b.i !== V.i) { window.__on = b.on; V.i = b.i; V.at = t; if (b.i <= b.steps.length && !V.done) V.last = t; V.done = b.i >= b.steps.length; }
      V.left = b.steps.length - b.i;
      const st = b.on; if (!st || !st.pts) return;
      const v = new c.position.constructor(), open = (st.live ? st.live(true) || [] : st.pts).filter(q => !td.wallAt(q[0], q[1]));
      const there = open.filter(q => { v.set(q[0], 1.5, -q[1]).project(c); return v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1; });   // in the picture, if no house stood there
      if (there.length > open.length / 2 && !td.hall() && (b.i > 1 || t - V.at >= 2.2)) { V.looks++; if (there.filter(q => !td.sees(q[0], q[1], 1.5)).length > there.length / 2) V.hid++; }
      if (t - V.at < 2.2) return;
      const W = innerWidth, H = innerHeight, pr = document.getElementById('panel').getBoundingClientRect();
      const box = W <= 760 ? [0, W, 0, pr.height ? pr.top : H] : [0, W - pr.width, 0, H], pts = st.live ? st.live(true) || [] : st.pts;
      let on = 0; pts.forEach(q => { v.set(q[0], 0, -q[1]).project(c); const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H; if (v.z < 1 && x >= box[0] && x <= box[1] && y >= box[2] && y <= box[3]) on++; });
      if (pts.length) { V.shots++; if (on / pts.length < 0.7) V.off++; }
    }, { hz: 1, after: 1 });
    const dur = await page.evaluate(() => window.__td.sceneDur() / 1000), ds = v.ds;
    shots += v.shots; shotsOff += v.off; looks += v.looks; hid += v.hid;
    rows.push({ id, end: Math.round(ds[ds.length - 1]), near: ds.filter(d => d <= NEAR).length / ds.length, cut: v.left > 0 || (v.i > 1 && v.last > dur - 3), off: v.off, of: v.shots, hid: v.hid, looks: v.looks });
  }
  await close();
  const med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)] || 0;
  const ended = rows.filter(r => r.end <= END).length;
  console.log(`${rows.length} scenes (${phone ? 'phone' : 'desktop'}): the camera ends a median ${med(rows.map(r => r.end))} m off, ${ended} within ${END} m; within ${NEAR} m ${Math.round(100 * rows.reduce((a, r) => a + r.near, 0) / Math.max(1, rows.length))}% of the time; close shots with under 70% of their people on screen: ${shotsOff} of ${shots} samples; most of them hidden by a house: ${hid} of ${looks}`);
  rows.filter(r => r.hid > 0).forEach(r => console.log(`  ${r.id}: hidden by a house in ${r.hid} of ${r.looks} samples`));
  rows.filter(r => r.end > END).forEach(r => console.log(`  ${r.id}: ends ${r.end} m off`));
  rows.filter(r => r.off > 1 && r.off > 0.3 * r.of).forEach(r => console.log(`  ${r.id}: people off the screen in ${r.off} of ${r.of} samples`));
  rows.filter(r => r.cut).forEach(r => console.log(`  ${r.id}: its last close shot starts less than 3 s before the scene's time is up (cut short when playing)`));
  const fails = [];
  if (rows.some(r => r.cut)) fails.push(`${rows.filter(r => r.cut).length} scenes cut their close shots short`);
  if (ended < 0.9 * rows.length) fails.push(`only ${ended} of ${rows.length} scenes end within ${END} m`);
  if (shots && shotsOff > 0.05 * shots) fails.push(`${shotsOff} of ${shots} close-shot samples leave people off screen`);
  if (looks && hid > 0.01 * looks) fails.push(`${hid} of ${looks} close-shot samples have most of their people behind a house`);
  if (errors.length) { fails.push(`${errors.length} page errors`); console.log('page errors:\n  ' + errors.slice(0, 10).join('\n  ')); }
  console.log(fails.length ? 'FAIL: ' + fails.join('; ') : 'ok');
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
