#!/usr/bin/env node
// node tools/audit/lively.js [--phone] [--only ID,ID] — do the people in a meeting, a fight or a crowd do anything? Every
// scene with a hall, with shooting, or with a crowd Reed has doing something (AIR, FLAT in src/app.html), from the scene
// before, for 24 s, sampled four times a second from the fourth second, by when the camera is there. Of the people on the
// screen for six seconds or more (no movement lasts under four) who stand, sit, kneel or lie, the walking and the dead left out:
//   still     the share of them who make one movement and no other, all that time
//   at once   how many different movements are on the screen at one time (the median)
//   in all    how many in the 20 s
//   longest   the longest anyone keeps to one, in seconds (the median of them)
// Exits 1 if more than 10% over all the scenes, or half of any one scene's people, never do anything else.
'use strict';
const { open, sceneIds } = require('./page');
const LIMITS = { still: 0.10, scene: 0.50 };
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; }, phone = args.includes('--phone');
(async () => {
  const all = sceneIds(), { page, errors, close } = await open({ hash: all[0], norender: true, clock: true, viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 } });
  await page.evaluate(() => { window.__clock.start(); let s = 7; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; });   // the same run every time
  await page.waitForTimeout(400);
  const only = opt('--only') ? opt('--only').split(',') : null, rows = [], T = { still: 0, n: 0 };
  for (const id of only || all) {
    const prev = all[Math.max(0, all.indexOf(id) - 1)];
    const r = await page.evaluate(({ id, prev, only }) => {
      const td = window.__td, C = window.__clock, clips = td.people.clips, cam = td.camera, V = cam.position.constructor;
      td.select(prev, { instant: true }); td.finish(); C.run(1, 1 / 15); td.select(id);
      if (!only && !td.groups().some(g => g.hall || g.fire || g.assault || (g.members || []).some(m => m.flat || (m.mood && m.mood !== 'watch')))) return null;
      const seen = new Map(), at = [];
      C.run(4, 1 / 15);
      for (let s = 0; s < 80; s++) {
        C.run(0.25, 1 / 15); cam.updateMatrixWorld(); const now = new Set();
        td.groups().forEach(g => { if (!g.inside || g.hall) (g.members || []).forEach(m => {
          if (!m.an || m.gone || m.away) return;
          const v = new V(m.dx != null ? m.dx : m.an.x, (m.up || (g.hall ? m.hy || 0 : 0)) + 1.5, m.dy != null ? -m.dy : m.an.z).project(cam); if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return;
          const c = m.an.c; let q = seen.get(m); now.add(c);
          if (!q) seen.set(m, q = { n: 0, walk: 0, run: 0, max: 0, c, set: new Set(), dead: m.pose === 'fallen' });
          q.run = c === q.c ? q.run + 1 : 1; q.c = c; q.max = Math.max(q.max, q.run); q.set.add(c); q.n++; if (clips[c].gait) q.walk++;
        }); });
        at.push(now.size);
      }
      const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1] || 0, L = [...seen.values()].filter(q => q.n >= 24 && !q.dead && q.walk < q.n / 2);
      return { n: L.length, still: L.filter(q => q.set.size === 1).length, once: med(at), all: new Set([].concat(...[...seen.values()].map(q => [...q.set]))).size, max: med(L.map(q => q.max / 4)) };
    }, { id, prev, only: !!only });
    if (r && r.n) { rows.push([id, r]); T.still += r.still; T.n += r.n; }
  }
  await close();
  const med = k => rows.map(r => r[1][k]).sort((a, b) => a - b)[rows.length >> 1] || 0, share = T.n ? T.still / T.n : 0;
  console.log(`${rows.length} scenes (${phone ? 'phone' : 'desktop'}), ${T.n} people: ${(100 * share).toFixed(1)}% make one movement and no other; a median ${med('once')} movements at once, ${med('all')} in all, ${med('max')} s the longest kept to`);
  const dull = rows.filter(([, r]) => r.n >= 4 && r.still / r.n > LIMITS.scene), bad = [];
  rows.filter(([, r]) => r.n >= 4 && r.still / r.n > 0.2).forEach(([id, r]) => console.log(`  ${id}: ${r.still} of ${r.n} still, ${r.once} movements at once, ${r.all} in all, ${r.max} s`));
  if (share > LIMITS.still) bad.push(`${(100 * share).toFixed(1)}% > ${LIMITS.still * 100}% still`);
  if (dull.length) bad.push(`over half still: ${dull.map(d => d[0]).join(', ')}`);
  if (errors.length) bad.push('page errors: ' + errors.slice(0, 3).join(' | '));
  console.log(bad.length ? 'FAIL: ' + bad.join('; ') : 'ok');
  process.exit(bad.length ? 1 : 0);
})();
