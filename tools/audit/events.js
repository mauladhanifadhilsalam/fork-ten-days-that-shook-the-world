#!/usr/bin/env node
// node tools/audit/events.js [--only ID,ID] [--phone] [--json FILE] [--list] — what happens in each scene, and whether the
// camera shows it: every scene played whole, from the scene before, on a clock of the audit's own (page.js, `clock`).
// Ten times a second each thing going on is noted with the people doing it: a body coming up or running off, a sortie,
// envoys at a door, a storm, people falling, a march or a ride, those walking in a hall, a fight.
//   seen     half of those doing it are in the clear part of the screen, no house before them, from near enough
//            (260 m, 380 m on a phone); of a fight, a storm or a marching column, which go on for as long as the scene,
//            half of them or eight men
//   missed   a thing that begins and ends in the scene (not the fire that goes on) seen less than 40% of its time,
//            and less than 4 s of it
//   goes on  the time some fight, storm or marching column is under way in a scene, and how much of it one is seen
//   stuck    the longest time the camera stays on one spot (its aim within 12 m, its distance within a sixth) while
//            something it does not show is going on
//   held     the longest time the camera stays on one spot at all, in the scene's time and the 20 s after it (a reader who
//            does not press Play)
// Exits 1 if more than 5% of the things that happen are missed, if over the tour (two minutes of it or more) a fight or a
// march is seen for less than 60% of the time one goes on, in any scene the camera is stuck 8 s or more, or
// more than 5% of the scenes hold one spot longer than 16 s.
'use strict';
const fs = require('fs'), { open, sceneIds } = require('./page');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const phone = args.includes('--phone'), CLOSE = phone ? 380 : 260;
(async () => {
  const all = sceneIds(), { page, errors, close } = await open({ hash: all[0], norender: true, clock: true, viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 } });
  const ids = opt('--only') ? opt('--only').split(',') : all.slice(1), rows = [];
  for (const id of ids) {
    const prev = all[all.indexOf(id) - 1];
    rows.push(await page.evaluate(({ id, prev, CLOSE }) => {
      const td = window.__td, C = window.__clock, c = td.camera, tg = td.controls.target, v = new c.position.constructor();
      if (prev) { td.select(prev, { instant: true }); td.finish(); C.run(1, 1 / 15); }
      const fallen = new Set(); td.select(id); td.groups().forEach(g => (g.members || []).forEach(m => { if (m.pose === 'fallen' || m.dead) fallen.add(m); }));
      const t0 = C.t / 1000, E = {}, cam = []; let k = 0, goes = 0, goesSeen = 0, held = 0, heldAt = 0, spot = null, stuck = 0, stuckAt = 0, stuckOn = '', hold = null;
      const W = innerWidth, H = innerHeight;
      C.run(150, 1 / 15, () => {
        const t = C.t / 1000 - t0, over = t > td.sceneDur() / 1000; if (t > td.sceneDur() / 1000 + 20) return false;
        if (k++ % 2) return;   // every other frame: 7.5 times a second
        const d = c.position.distanceTo(tg);
        if (!spot || Math.hypot(spot.x - tg.x, spot.z - tg.z) > 12 || Math.abs(d / spot.d - 1) > 1 / 6 || Math.abs(Math.atan2(Math.sin(spot.a - Math.atan2(c.position.x - tg.x, c.position.z - tg.z)), Math.cos(spot.a - Math.atan2(c.position.x - tg.x, c.position.z - tg.z)))) > 0.5) spot = { x: tg.x, z: tg.z, d, t, a: Math.atan2(c.position.x - tg.x, c.position.z - tg.z) };
        if (t - spot.t > held) { held = t - spot.t; heldAt = spot.t; }
        if (over) return;   // the scene's own time is up
        c.updateMatrixWorld(); const box = td.clearBox(), now = {};
        const add = (key, x, y, one) => { const e = now[key] = now[key] || { n: 0, on: 0, x: 0, y: 0, one }; e.n++; e.x += x; e.y += y; v.set(x, 0, -y).project(c); const sx = (v.x + 1) / 2 * W, sy = (1 - v.y) / 2 * H; if (v.z < 1 && sx >= box[0] - 30 && sx <= box[1] + 30 && sy >= box[2] - 60 && sy <= box[3] + 30 && td.sees(x, y, 2.6)) e.on++; };
        td.groups().forEach(g => {
          if (!g.members) return;
          if (g.hall) { g.members.forEach(m => { if (m.walk && !m.gone) add('hall:' + g.who + '@' + g.place, m.x, m.y); }); return; }
          const up = !(g.arrival && g.arrival.f < 1);
          g.members.forEach(m => {
            if ((m.pose === 'fallen' || m.dead) && !fallen.has(m) && !m.gone) { fallen.add(m); m.__fell = t; }
            if (m.__fell != null && t - m.__fell < 1.5) add('fall:' + g.who + '@' + g.place, m.x, m.y);
            if (m.gone || m.away || !up) return;
            if (m.ein) { if (m.walk || m.pose === 'kneel') add('up:' + g.who + '@' + g.place, m.x, m.y); }
            else if (m.eout) { if (m.walk) add('off:' + g.who + '@' + g.place, m.x, m.y); }
            else if (m.esort) add('sortie:' + g.who + '@' + g.place, m.x, m.y);
            else if (m.env) { if (Math.hypot(m.x - m.ax, m.y - m.ay) > 1) add('envoys:' + g.who + '@' + g.place, m.x, m.y); }
            else if (m.run) add('storm:' + g.who + '@' + g.place, m.x, m.y, 'on');
            else if (g.carRush && m.walk) add('rush:' + g.who + '@' + g.place, m.x, m.y);
            else if (g.speed && m.s0 != null && (g.walking == null || g.walking === 1)) add('column:' + g.who + '@' + g.place, m.x, m.y, 'on');
          });
          (g.props || []).forEach(pr => { if (pr.ein && Math.hypot(pr.x - pr.ein.sx, pr.y - pr.ein.sy) > 0.5) add('up:' + g.who + '@' + g.place, pr.x, pr.y); });
          if (g.fire && up && !g.inside) g.members.forEach(m => { if (m.shotAt && C.t / 1000 - m.shotAt < 3) add('fire:' + g.who + '@' + g.place, m.x, m.y, 'on'); });
        });
        td.movers().forEach(mv => { if (mv.lx == null || !(mv.f > 0 && mv.f < 1) || mv.o.total < 30) return; add((mv.arc ? 'arc:' : 'march:') + mv.m.who, mv.lx, mv.ly, mv.arc ? 'on' : undefined); });
        const missedNow = []; let on = false, onSeen = false;
        Object.keys(now).forEach(key => {
          const q = now[key], e = E[key] = E[key] || { t0: t, n: 0, seen: 0, on: q.one === 'on' }, half = q.on >= 0.5 * q.n && d <= CLOSE, ok = half || (q.one === 'on' && q.on >= 8 && d <= CLOSE);
          e.t1 = t; e.n++; if (half) e.half = (e.half || 0) + 1; e.most = Math.max(e.most || 0, q.n); if (ok) { e.seen++; if (e.first == null) e.first = +(t).toFixed(1); } e.x = Math.round(q.x / q.n); e.y = Math.round(q.y / q.n);
          if (!ok && q.one !== 'on') missedNow.push(key);
          if (q.one === 'on' && !/^arc/.test(key)) { on = true; if (ok) onSeen = true; }
        });
        if (on) { goes++; if (onSeen) goesSeen++; }
        if (!hold || Math.hypot(hold.x - tg.x, hold.z - tg.z) > 12 || Math.abs(d / hold.d - 1) > 1 / 6) hold = { x: tg.x, z: tg.z, d, t, miss: 0 };
        if (missedNow.length) { hold.miss += 2 / 15; if (hold.miss > stuck) { stuck = hold.miss; stuckAt = hold.t; stuckOn = missedNow.join(' '); } }
        if (k % 15 === 1) cam.push([+t.toFixed(1), Math.round(tg.x), Math.round(-tg.z), Math.round(d)]);
      });
      return { id, goes: +(goes * 2 / 15).toFixed(1), goesSeen: +(goesSeen * 2 / 15).toFixed(1), held: +held.toFixed(1), heldAt: +heldAt.toFixed(1), dur: +(td.sceneDur() / 1000).toFixed(1), stuck: +stuck.toFixed(1), stuckAt: +stuckAt.toFixed(1), stuckOn, ev: Object.entries(E).map(([key, e]) => ({ key, on: e.on, most: e.most, t0: +e.t0.toFixed(1), t1: +e.t1.toFixed(1), secs: +(e.n * 2 / 15).toFixed(1), seen: +(e.seen * 2 / 15).toFixed(1), half: +((e.half || 0) * 2 / 15).toFixed(1), first: e.first, x: e.x, y: e.y })), cam };
    }, { id, prev, CLOSE }));
  }
  await close();
  if (opt('--json')) fs.writeFileSync(opt('--json'), JSON.stringify(rows));
  const ev = rows.reduce((a, r) => a.concat(r.ev.filter(e => !e.on).map(e => Object.assign({ id: r.id }, e))), []), miss = ev.filter(e => e.seen < 0.4 * e.secs && e.seen < 4);
  const ongoing = rows.reduce((a, r) => a.concat(r.ev.filter(e => e.on && !/^arc/.test(e.key)).map(e => Object.assign({ id: r.id }, e))), []);
  const S = (a, f) => a.reduce((n, e) => n + f(e), 0), stuck = rows.filter(r => r.stuck >= 8), held = rows.filter(r => r.held > 16);
  console.log(`${rows.length} scenes (${phone ? 'phone' : 'desktop'}): ${ev.length} things happen in ${new Set(ev.map(e => e.id)).size} of them; ${miss.length} missed; seen ${Math.round(100 * S(ev, e => e.seen) / Math.max(1, S(ev, e => e.secs)))}% of their time; a fight or a march on the screen ${Math.round(100 * S(rows, r => r.goesSeen) / Math.max(1, S(rows, r => r.goes)))}% of the ${Math.round(S(rows, r => r.goes))} s that one goes on, each of them ${Math.round(100 * S(ongoing, e => e.seen) / Math.max(1, S(ongoing, e => e.secs)))}% of theirs, ${ongoing.filter(e => !e.seen).length} of ${ongoing.length} never; the camera stuck 8 s or more in ${stuck.length} scenes, held on one spot over 16 s in ${held.length}, a median ${rows.map(r => r.held).sort((a, b) => a - b)[rows.length >> 1]} s at the longest`);
  if (args.includes('--list')) rows.forEach(r => { console.log(`${r.id} (${r.dur} s) held ${r.held} s from ${r.heldAt}, stuck ${r.stuck} s from ${r.stuckAt} ${r.stuckOn}`); r.ev.forEach(e => console.log(`    ${e.key} n${e.most} ${e.t0}-${e.t1} s, seen ${e.seen} of ${e.secs} s${e.on ? ' (goes on)' : ''}`)); });
  else { miss.forEach(e => console.log(`  missed  ${e.id}: ${e.key} (${e.most}), ${e.t0}-${e.t1} s, seen ${e.seen} of ${e.secs} s`)); stuck.forEach(r => console.log(`  stuck   ${r.id}: ${r.stuck} s from ${r.stuckAt} s, not showing ${r.stuckOn}`)); held.forEach(r => console.log(`  held    ${r.id}: ${r.held} s from ${r.heldAt} s (the scene ${r.dur} s)`)); }
  const fails = [];
  if (miss.length > 0.05 * ev.length) fails.push(`${miss.length} of ${ev.length} things that happen are missed`);
  if (S(rows, r => r.goes) >= 120 && S(rows, r => r.goesSeen) < 0.6 * S(rows, r => r.goes)) fails.push('a fight or a march goes on unseen over 40% of the time');
  if (stuck.length) fails.push(`the camera is stuck in ${stuck.length} scenes`);
  if (held.length > 0.05 * rows.length) fails.push(`one spot is held over 16 s in ${held.length} scenes`);
  if (errors.length) { fails.push(`${errors.length} page errors`); console.log('page errors:\n  ' + errors.slice(0, 10).join('\n  ')); }
  console.log(fails.length ? 'FAIL: ' + fails.join('; ') : 'ok');
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
