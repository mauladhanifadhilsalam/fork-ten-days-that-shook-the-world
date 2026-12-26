// The city's look for the Ten Days map: its walls and windows, roofs, paved ground, streets, lamps and
// landmarks, drawn in code over the outlines in build/map.json. Nothing here says where a building stands or
// how many storeys it has (OpenStreetMap does); this is how it is dressed, which is the map's own work.
//
// What is Reed's: the light. "The street-lights were few and far between; in private dwellings and
// apartment-houses the electricity was turned on from six o'clock until midnight" (Ch. II), and the buildings
// he saw lit or dark on a given night (LIT and DARK in app.html, each with his words). The cobbles, the mud
// and the wet are his too ("cobbled, muddy streets").
// What is not: the window grids, cornices, roofs, the lamp-posts' places and shape, the colours of the stucco.
// The landmarks' heights are from reference works, listed with their sources in docs/schema.md.
// Bundled into the page by tools/bundle.py, which inlines this file where app.html says so.
var CITY = (function (THREE, Model) {
  'use strict';
  // what every city material shares: how dark it is (0 day, 1 night), how much of the housing is lit, the snow,
  // the wet, and the sky's colour, which the wet ground gives back at a low angle
  var U = { uNight: { value: 0 }, uLit: { value: 0 }, uSnow: { value: 0 }, uWet: { value: 0.5 }, uSky: { value: new THREE.Color('#cfcabc') } };
  var NOISE = [
    'float cHash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }',
    'uniform sampler2D uNoise; float cNoise(vec2 p){ return texture2D(uNoise, p / 64.0).r; }'   // one look-up: see noiseTexture
  ].join('\n');
  // smooth noise, one lump to a unit, repeating every 64: worked out once, so that the ground need not do it for every pixel
  function noiseTexture() {
    var n = 64, k = 4, N = n * k, v = [], out = new Uint8Array(N * N * 4), seed = 7;
    for (var i = 0; i < n * n; i++) { seed = (seed * 16807) % 2147483647; v.push(seed / 2147483647); }
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var ix = Math.floor(x / k), iy = Math.floor(y / k), fx = x / k - ix, fy = y / k - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      var a = v[iy * n + ix], b = v[iy * n + (ix + 1) % n], c = v[((iy + 1) % n) * n + ix], d = v[((iy + 1) % n) * n + (ix + 1) % n], q = (y * N + x) * 4;
      out[q] = out[q + 1] = out[q + 2] = Math.round(255 * ((a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy)); out[q + 3] = 255;
    }
    var t = new THREE.DataTexture(out, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  }
  U.uNoise = { value: noiseTexture() };
  function lambert(opts, vert, vertMain, fragHead, fragColour, fragOut, uniforms) {
    var mat = new THREE.MeshLambertMaterial(opts || {});
    mat.extensions = { derivatives: true };
    // three.js shares one program between materials whose hook reads the same; these differ in what the hook writes
    mat.customProgramCacheKey = function () { return 'city' + [vert, vertMain, fragHead, fragColour, fragOut].join('').length + fragColour.slice(0, 400) + (fragOut || '').slice(0, 200) + vertMain; };
    mat.onBeforeCompile = function (sh) {
      Object.keys(U).forEach(function (k) { sh.uniforms[k] = U[k]; });
      Object.keys(uniforms || {}).forEach(function (k) { sh.uniforms[k] = uniforms[k]; });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + vert).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vertMain);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight, uLit, uSnow, uWet; uniform vec3 uSky;\n' + NOISE + '\n' + fragHead)
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + fragColour)
        .replace('#include <output_fragment>', (fragOut || '') + '\n#include <output_fragment>');
    };
    return mat;
  }

  // ---------- walls ----------
  // aWall: metres along the wall, the wall's height, its length, the building's seed. The windows are drawn by
  // the shader, a bay about every three metres on every storey, and dissolve into the wall's mean colour where
  // a bay is only a pixel or two wide. style 0: a town house; 1: a palace or an institute, pilasters between
  // the windows; 2: a colonnade.
  function wallMaterial(opts) {
    opts = opts || {};
    var un = { uOwn: { value: -1 }, uStyle: { value: opts.style || 0 } };   // uOwn: this building's own share of lit windows; -1, the city's
    var mat = lambert({ vertexColors: true, color: opts.color || 0xffffff }, 'attribute vec4 aWall; varying vec4 vWall; varying float vY;', 'vWall = aWall; vY = position.y;',
      'varying vec4 vWall; varying float vY; uniform float uOwn, uStyle;',
      [
        'float H = vWall.y, L = vWall.z, sd = vWall.w, fw = max(fwidth(vWall.x), 1e-4), fhy = max(fwidth(vY), 1e-4);',
        'float cornH = uStyle > 0.5 ? 1.7 : 0.95;',
        'float nf = max(1.0, floor((H - 1.6) / 3.7 + 0.3)), fh = (H - 0.9 - cornH) / nf;',
        'if (uStyle > 0.5) { nf = max(1.0, floor((H - 1.6) / 4.6 + 0.2)); fh = (H - 0.9 - cornH) / nf; }',
        'float nb = max(1.0, floor(L / (uStyle > 0.5 ? 3.9 : 3.1) + 0.5)), bw = L / nb;',
        'vec2 wc = vec2(vWall.x / bw, (vY - 0.9) / fh), wi = floor(wc), wf = fract(wc), px = vec2(fw / bw, fhy / fh);',
        'float lod = 1.0 - smoothstep(0.20, 0.55, max(px.x, px.y));',
        'float inside = step(0.0, wc.y) * step(wc.y, nf) * step(2.3, L);',
        'float hw = (uStyle > 0.5 ? 0.17 : 0.185 + 0.05 * fract(sd * 7.31)), y0 = uStyle > 0.5 ? 0.14 : 0.22, y1 = (wi.y > nf - 1.5 && nf > 2.5) ? 0.70 : uStyle > 0.5 ? 0.80 : 0.79;',
        'if (wi.y < 0.5) { y0 = 0.14; y1 = 0.74; }',
        'float dx = abs(wf.x - 0.5);',
        'float win = inside * (1.0 - smoothstep(hw - px.x, hw + px.x, dx)) * smoothstep(y0 - px.y, y0 + px.y, wf.y) * (1.0 - smoothstep(y1 - px.y, y1 + px.y, wf.y));',
        'float frm = inside * (1.0 - smoothstep(hw + 0.055 - px.x, hw + 0.055 + px.x, dx)) * smoothstep(y0 - 0.05 - px.y, y0 - 0.05 + px.y, wf.y) * (1.0 - smoothstep(y1 + 0.05 - px.y, y1 + 0.05 + px.y, wf.y)) * (1.0 - win);',
        'float bar = max(1.0 - smoothstep(0.012, 0.012 + px.x * 1.4, dx), 1.0 - smoothstep(0.012, 0.012 + px.y * 1.4, abs(wf.y - mix(y0, y1, 0.66))));',
        'vec3 wall = diffuseColor.rgb;',
        'wall *= 0.94 + 0.12 * cNoise(vec2(vWall.x * 0.35 + sd * 9.0, vY * 0.5)) ;',                              // stucco, a little stained
        'wall *= mix(0.70, 1.0, smoothstep(0.0, 5.5, vY));',                                                         // the grime of the street, and the dark at its foot
        'if (vY < 0.9) wall = mix(wall, vec3(0.20, 0.175, 0.16), 0.75);',                                             // the granite plinth
        'else if (vY < 0.9 + fh) { float g = abs(fract((vY - 0.9) / 0.62) - 0.5); wall *= 1.0 - 0.16 * lod * smoothstep(0.42, 0.5, g); }',   // the ground floor's courses
        'float belt = smoothstep(fhy, 0.0, abs(vY - (0.9 + fh)) - 0.13); wall = mix(wall, wall * 1.28, belt * 0.8);',
        'float yc = H - vY; if (yc < cornH) wall *= yc < cornH * 0.62 ? 1.22 : 0.66;',                              // the cornice, and its shadow
        'if (uStyle > 0.5 && uStyle < 1.5) { float pl = inside * smoothstep(0.375 - px.x, 0.375 + px.x, dx) * step(0.9 + fh, vY); wall = mix(wall, vec3(0.80, 0.77, 0.69), pl * 0.8 * max(lod, 0.35)); }',
        'if (uStyle > 1.5) { float c = abs(fract(vWall.x / 3.0) - 0.5), cp = fw / 3.0, col = 1.0 - smoothstep(0.24 - cp, 0.24 + cp, c); float zone = step(1.2, vY) * step(vY, H - 4.2);',
        '  float rnd = sqrt(max(0.0, 1.0 - c * c / 0.0576)); wall = mix(wall, mix(vec3(0.045, 0.042, 0.04), wall * (0.62 + 0.45 * rnd), mix(col, 0.48, 1.0 - lod)), zone); win = 0.0; frm = 0.0; }',
        'wall = mix(wall, wall * 1.22 + 0.02, frm * lod * 0.75);',
        'float r = cHash(wi + floor(sd * 977.0)), share = uOwn < 0.0 ? uLit : uOwn;',
        'if (uOwn < 0.0 && wi.y < 0.5) share *= 0.75;',
        'float on = step(r, share) * uNight, tone = cHash(wi * 1.7 + 3.1);',
        'vec3 glass = mix(vec3(0.030, 0.038, 0.050), vec3(0.10, 0.125, 0.15), tone * (1.0 - uNight));',
        'glass = mix(glass, uSky * 0.34, (1.0 - uNight) * 0.45 * smoothstep(0.2, 1.0, wf.y));',
        'glass = mix(glass, wall * 0.55, bar * 0.8 * lod);',
        'float cover = win * lod + inside * (1.0 - lod) * (uStyle > 1.5 ? 0.0 : 2.0 * hw * (y1 - y0)) * 0.9;',
        'diffuseColor.rgb = mix(wall, glass, clamp(cover, 0.0, 1.0));',
        'if (uSnow > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.87, 0.88), uSnow * step(yc, 0.4) * 0.8);',
        // a lit window: lamplight, brighter low in the pane; far off, the share of the wall that is lit
        'vec3 lamp = mix(vec3(1.0, 0.46, 0.13), vec3(1.0, 0.66, 0.30), tone);',
        'totalEmissiveRadiance += lamp * (on * win * lod * (1.0 - bar * 0.75) * (0.62 + 0.5 * (1.0 - wf.y)) + (1.0 - lod) * inside * share * uNight * 2.0 * hw * (y1 - y0) * 0.75) * (uOwn > 0.5 ? 1.25 : 0.9);'
      ].join('\n'), '', un);
    mat.userData.own = un.uOwn;
    return mat;
  }

  // ---------- roofs ----------
  // sheet iron, in standing seams down the slope; each building's a little lighter or darker than its neighbour's
  function roofMaterial(color) {
    return lambert({ color: color }, 'attribute vec3 aRoof; varying vec3 vRoof; varying vec3 vRP;', 'vRoof = aRoof; vRP = position;',
      'varying vec3 vRoof; varying vec3 vRP;',
      [
        'float rv = fract(vRoof.z * 13.7); diffuseColor.rgb *= mix(vec3(0.74, 0.76, 0.80), vec3(1.16, 1.08, 0.98), rv);',
        'float sc = dot(vRP.xz, vRoof.xy) / 0.62, sw = fwidth(sc), sl = 1.0 - smoothstep(0.18, 0.5, sw);',
        'float seam = 1.0 - smoothstep(0.05, 0.05 + sw * 1.2, abs(fract(sc) - 0.5));',
        'diffuseColor.rgb *= 1.0 - 0.13 * seam * sl * (1.0 - uSnow * 0.8);',
        'diffuseColor.rgb *= 0.90 + 0.20 * cNoise(vRP.xz * 0.21);',
        'diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (0.86 + 0.2 * cNoise(vRP.xz * 0.6)), uSnow);'
      ].join('\n'), '');
  }

  function area2(r) { var s = 0, n = r.length / 2; for (var i = 0; i < n; i++) { var j = (i + 1) % n; s += r[2 * i] * r[2 * j + 1] - r[2 * j] * r[2 * i + 1]; } return s / 2; }
  function flip(r) { var o = []; for (var i = r.length - 2; i >= 0; i -= 2) o.push(r[i], r[i + 1]); return o; }
  // the ring moved d metres inward (its left, for an outline run anticlockwise and its courts clockwise), each
  // corner on its mitre; null where an edge would turn over: too narrow a wing for a roof that wide
  function inset(r, d) {
    var n = r.length / 2, out = [];
    for (var i = 0; i < n; i++) {
      var a = (i + n - 1) % n, b = (i + 1) % n, ux = r[2 * i] - r[2 * a], uy = r[2 * i + 1] - r[2 * a + 1], vx = r[2 * b] - r[2 * i], vy = r[2 * b + 1] - r[2 * i + 1];
      var ul = Math.hypot(ux, uy) || 1, vl = Math.hypot(vx, vy) || 1; ux /= ul; uy /= ul; vx /= vl; vy /= vl;
      var mx = -uy - vy, my = ux + vx, ml = Math.hypot(mx, my); if (ml < 0.35) return null;
      mx /= ml; my /= ml; var k = d / Math.max(0.3, mx * -uy + my * ux); if (k > 3.2 * d) return null;
      out.push(r[2 * i] + mx * k, r[2 * i + 1] + my * k);
    }
    for (var e = 0; e < n; e++) {
      var f = (e + 1) % n;
      if ((out[2 * f] - out[2 * e]) * (r[2 * f] - r[2 * e]) + (out[2 * f + 1] - out[2 * e + 1]) * (r[2 * f + 1] - r[2 * e + 1]) <= 0) return null;
    }
    return out;
  }
  function V2(r) { var o = []; for (var i = 0; i < r.length; i += 2) o.push(new THREE.Vector2(r[i], r[i + 1])); return o; }
  // list: {o: ring, h: [rings]} in map metres. Returns the walls (with what the façade shader needs) and the
  // roofs: a slope up from the eaves all round, and a flat deck inside it
  function raise(list, colourOf, heightOf, seedOf) {
    var W = { P: [], N: [], C: [], W: [] }, R = { P: [], N: [], A: [] }, stacks = [];
    list.forEach(function (b, bi) {
      var outer = b.o; if (outer.length < 6) return;
      if (area2(outer) < 0) outer = flip(outer);
      var rings = [outer];
      b.h.forEach(function (h) { if (h.length >= 6) rings.push(area2(h) > 0 ? flip(h) : h); });
      var H = heightOf(b, bi), c = colourOf(b, bi), sd = seedOf(b, bi), long = 0, dir = [1, 0];
      if (H <= 0) return;
      rings.forEach(function (r) {
        var n = r.length / 2;
        for (var i = 0; i < n; i++) {
          var j = (i + 1) % n, ax = r[2 * i], ay = -r[2 * i + 1], bx = r[2 * j], by = -r[2 * j + 1], L = Math.hypot(bx - ax, by - ay) || 1;
          var nx = (r[2 * j + 1] - r[2 * i + 1]) / L, nz = (r[2 * j] - r[2 * i]) / L;
          if (L > long) { long = L; dir = [(bx - ax) / L, (by - ay) / L]; }
          W.P.push(ax, 0, ay, bx, 0, by, bx, H, by, ax, 0, ay, bx, H, by, ax, H, ay);
          for (var q = 0; q < 6; q++) { W.N.push(nx, 0, nz); W.C.push(c.r, c.g, c.b); }
          W.W.push(0, H, L, sd, L, H, L, sd, L, H, L, sd, 0, H, L, sd, L, H, L, sd, 0, H, L, sd);
        }
      });
      // the roof: as wide a slope as its narrowest wing allows
      var A = Math.abs(area2(outer)), top = null, d = 0, rise = 0;
      if (A > 70 && !b.flat) [3.2, 2.2, 1.3].some(function (dd) { var t = rings.map(function (r) { return inset(r, dd); }); if (t.some(function (q) { return !q; }) || Math.abs(area2(t[0])) < A * 0.08) return false; top = t; d = dd; rise = dd * 0.52; return true; });
      var deck = top || rings, yt = H + rise;
      if (top) rings.forEach(function (r, ri) {
        var t = top[ri], n = r.length / 2;
        for (var i = 0; i < n; i++) {
          var j = (i + 1) % n, L = Math.hypot(r[2 * j] - r[2 * i], r[2 * j + 1] - r[2 * i + 1]) || 1, ex = (r[2 * j] - r[2 * i]) / L, ey = (r[2 * j + 1] - r[2 * i + 1]) / L;
          var ax = r[2 * i], az = -r[2 * i + 1], bx = r[2 * j], bz = -r[2 * j + 1], cx = t[2 * j], cz = -t[2 * j + 1], dx = t[2 * i], dz = -t[2 * i + 1];
          var k = 1 / Math.hypot(rise, d), nx = ey * rise * k, ny = d * k, nz = ex * rise * k;
          R.P.push(ax, H, az, bx, H, bz, cx, yt, cz, ax, H, az, cx, yt, cz, dx, yt, dz);
          for (var q = 0; q < 6; q++) { R.N.push(nx, ny, nz); R.A.push(ex, -ey, sd); }
        }
      });
      var contour = V2(deck[0]), hv = deck.slice(1).map(V2), all = contour.concat.apply(contour, hv);
      THREE.ShapeUtils.triangulateShape(contour, hv).forEach(function (t) {
        var a = all[t[0]], p = all[t[1]], q = all[t[2]];
        if ((p.x - a.x) * (q.y - a.y) - (p.y - a.y) * (q.x - a.x) < 0) { var s = p; p = q; q = s; }
        R.P.push(a.x, yt, -a.y, p.x, yt, -p.y, q.x, yt, -q.y);
        for (var k = 0; k < 3; k++) { R.N.push(0, 1, 0); R.A.push(dir[0], dir[1], sd); }
      });
      // chimneys, set in from the longer walls
      if (top && d > 2 && !b.plain) for (var i = 0, n = outer.length / 2; i < n; i++) {
        var j = (i + 1) % n, L = Math.hypot(outer[2 * j] - outer[2 * i], outer[2 * j + 1] - outer[2 * i + 1]); if (L < 15) continue;
        var m = Math.floor(L / 17);
        for (var s = 0; s < m; s++) {
          var f = (s + 0.35 + 0.4 * ((sd * (7 + s * 3 + i)) % 1)) / m, ex = (outer[2 * j] - outer[2 * i]) / L, ey = (outer[2 * j + 1] - outer[2 * i + 1]) / L;
          stacks.push(outer[2 * i] + ex * L * f - ey * (d + 0.8), outer[2 * i + 1] + ey * L * f + ex * (d + 0.8), yt, Math.atan2(ey, ex), 0.8 + ((sd * (5 + s)) % 1) * 0.7);
        }
      }
    });
    function geo(o, extra, name, size) {
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(o.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.N, 3));
      if (o.C) g.setAttribute('color', new THREE.Float32BufferAttribute(o.C, 3));
      g.setAttribute(name, new THREE.Float32BufferAttribute(extra, size)); return g;
    }
    return { walls: geo(W, W.W, 'aWall', 4), roofs: geo(R, R.A, 'aRoof', 3), stacks: stacks };
  }
  function chimneys(list, mat) {
    var n = list.length / 5, g = new THREE.BoxGeometry(1.5, 2.2, 0.8); g.translate(0, 0.9, 0);
    var im = new THREE.InstancedMesh(g, mat, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
    for (var i = 0; i < n; i++) { q.setFromAxisAngle(up, list[5 * i + 3]); m.compose(p.set(list[5 * i], list[5 * i + 2], -list[5 * i + 1]), q, s.set(1, list[5 * i + 4], 1)); im.setMatrixAt(i, m); }
    im.frustumCulled = false; return im;
  }

  // ---------- ground ----------
  // paved, in setts that show close to, worn and patched further off, and wet: at a low angle it gives back the sky
  var GROUND_HEAD = 'varying vec3 vGP;';
  function groundMaterial(color, kind, wide) {   // kind 0: the open ground and the pavements; 1: a carriageway; 2: grass and gardens; 3: a kerb, `wide` metres of it; 4: water
    return lambert({ color: color }, 'attribute vec2 aOut; varying vec3 vGP; uniform float uWide;', (kind === 1 || kind === 3 ? 'transformed.x += aOut.x * uWide; transformed.z += aOut.y * uWide; ' : '') + 'vGP = (modelMatrix * vec4(transformed, 1.0)).xyz;', GROUND_HEAD,
      [
        'float gn = cNoise(vGP.xz * 0.045) * 0.6 + cNoise(vGP.xz * 0.23) * 0.4;',
        kind === 2 ? 'diffuseColor.rgb *= 0.78 + 0.42 * gn;' : 'diffuseColor.rgb *= 0.86 + 0.26 * gn;',
        kind === 0 || kind === 1 ? [
          'vec2 sp = mat2(0.80, 0.60, -0.60, 0.80) * vGP.xz / ' + (kind ? '0.30' : '0.42') + '; sp.x += 0.5 * mod(floor(sp.y), 2.0); vec2 sw = fwidth(sp); float sl = 1.0 - smoothstep(0.16, 0.45, max(sw.x, sw.y));',
          'vec2 sf = abs(fract(sp) - 0.5); float jt = smoothstep(0.40, 0.49, max(sf.x, sf.y)); float st = cHash(floor(sp));',
          'diffuseColor.rgb *= 1.0 + sl * ((st - 0.5) * 0.22 - jt * ' + (kind ? '0.34' : '0.20') + ');'
        ].join('\n') : '',
        kind === 1 ? 'float mud = smoothstep(0.36, 0.92, cNoise(vGP.xz * 0.12 + 7.0) * 0.6 + cNoise(mat2(0.8, 0.6, -0.6, 0.8) * vGP.xz * 0.47 + 2.0) * 0.4) * mix(1.0, 0.45, smoothstep(90.0, 420.0, length(vViewPosition))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.115, 0.088, 0.062), mud * 0.45 * (1.0 - uSnow * 0.5));' : '',
        'float sn = smoothstep(0.10, 0.75, cNoise(vGP.xz * 0.09 + 3.0) * 0.6 + cNoise(vGP.xz * 0.4) * 0.4 + ' + (kind === 1 ? '-0.10' : '0.25') + ');',
        'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.81, 0.83), uSnow * sn * ' + (kind === 1 ? '0.62' : '0.92') + ');'
      ].join('\n'),
      kind === 2 ? '' : kind === 4 ? [
        'float wv = cNoise(vGP.xz * vec2(0.16, 0.05)) * 0.6 + cNoise(vGP.xz * vec2(0.5, 0.17) + 9.0) * 0.4;',
        'float fw4 = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.2);',
        'outgoingLight = mix(outgoingLight * (0.82 + 0.3 * wv), uSky, clamp(fw4 * (0.45 + 0.5 * wv), 0.0, 0.85));'
      ].join('\n') : [
        'float fr = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 4.0);',
        'float pud = smoothstep(0.54, 0.68, cNoise(vGP.xz * 0.16 + 21.0) * 0.55 + cNoise(vGP.xz * 0.7) * 0.45);',
        'outgoingLight = mix(outgoingLight, uSky, clamp(fr * uWet * (0.22 + 0.75 * pud) * (1.0 - 0.7 * uSnow), 0.0, 0.75));'
      ].join('\n'), { uWide: { value: wide || 0 } });
  }
  // every street as a ribbon of its width, its corners rounded: one geometry, whose edge a uniform moves out for
  // the kerb. streets: [{w: metres wide, p: ring}]
  function streetGeometry(streets) {
    var P = [], O = [], N = [], I = [];
    streets.forEach(function (s) {
      var r = s.p, n = r.length / 2, h = s.w / 2, i, k, b;
      for (i = 0; i + 1 < n; i++) {
        var ax = r[2 * i], ay = r[2 * i + 1], bx = r[2 * i + 2], by = r[2 * i + 3], L = Math.hypot(bx - ax, by - ay); if (L < 0.01) continue;
        var nx = -(by - ay) / L, ny = (bx - ax) / L; b = P.length / 3;
        [[ax, ay, 1], [ax, ay, -1], [bx, by, 1], [bx, by, -1]].forEach(function (q) { P.push(q[0] + nx * h * q[2], 0, -(q[1] + ny * h * q[2])); O.push(nx * q[2], -ny * q[2]); N.push(0, 1, 0); });
        I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
      for (i = 0; i < n; i++) {
        b = P.length / 3; P.push(r[2 * i], 0, -r[2 * i + 1]); O.push(0, 0); N.push(0, 1, 0);
        for (k = 0; k < 8; k++) { var a = k * Math.PI / 4; P.push(r[2 * i] + Math.cos(a) * h, 0, -r[2 * i + 1] + Math.sin(a) * h); O.push(Math.cos(a), Math.sin(a)); N.push(0, 1, 0); I.push(b, b + 1 + (k + 1) % 8, b + 1 + k); }
      }
    });
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aOut', new THREE.Float32BufferAttribute(O, 2));
    g.setIndex(I); return g;
  }

  // ---------- lamps ----------
  function lampModel() {   // an iron post with a bracket and a globe
    var m = new Model(), ir = '#1d201f';
    m.cyl(ir, 0, 0.35, 0, 0.42, 0.7, 8); m.cyl(ir, 0, 3.6, 0, 0.15, 7.0, 6); m.box(ir, 0, 7.05, 0.45, 0.07, 0.07, 1.0); m.cyl(ir, 0, 6.95, 0.9, 0.34, 0.12, 8);
    m.ball('#e9dfc4', 0, 6.62, 0.9, 0.5);
    return m;
  }

  // ---------- landmarks ----------
  // Built at their published heights (docs/schema.md gives the sources, and the two that have none) over the footprints the map has, so that
  // the skyline Reed knew is there to steer by. Each model's origin is on the ground.
  var GOLD = '#c79a34', STONE = '#8d8a82', WHITE = '#e2dccb';
  function dome(m, col, x, y, z, d, h, seg) {   // a dome from its rim up, in rings
    var n = 6, prev = d; for (var i = 1; i <= n; i++) { var a = i / n * Math.PI / 2, nd = d * Math.cos(a) + 0.04; m.frustum(col, x, y + h * Math.sin((i - 1) / n * Math.PI / 2), z, prev, nd, h * (Math.sin(a) - Math.sin((i - 1) / n * Math.PI / 2)), seg || 18); prev = nd; }
  }
  function onion(m, col, x, y, z, d, h, cross) {   // a cupola: swelling, then drawn to a point, and its cross
    var pr = [[0, 0.62], [0.14, 0.92], [0.30, 1.0], [0.46, 0.86], [0.62, 0.52], [0.78, 0.22], [1, 0.05]];
    for (var i = 0; i + 1 < pr.length; i++) m.frustum(col, x, y + pr[i][0] * h, z, pr[i][1] * d, pr[i + 1][1] * d, (pr[i + 1][0] - pr[i][0]) * h, 14);
    if (cross !== 0) { var c = cross || h * 0.4; m.box(GOLD, x, y + h + c / 2, z, 0.16 + c * 0.03, c, 0.16 + c * 0.03); m.box(GOLD, x, y + h + c * 0.62, z, c * 0.5, 0.14 + c * 0.03, 0.14 + c * 0.03); }
  }
  function columnsRound(m, col, x, y, z, r, n, d, h) { for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2; m.cyl(col, x + Math.cos(a) * r, y + h / 2, z + Math.sin(a) * r, d, h, 8); } }
  // a round-headed panel, `t` thick, its foot at (x, y), and its back at z
  function arched(m, col, x, y, z, w, h, t, lit) {
    var sh = new THREE.Shape(), s = Math.max(0, h - w / 2); sh.moveTo(-w / 2, 0); sh.lineTo(-w / 2, s); sh.absarc(0, s, w / 2, Math.PI, 0, true); sh.lineTo(w / 2, 0); sh.lineTo(-w / 2, 0);
    var g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false, curveSegments: 14 }); g.translate(x, y, z); m.geo(g, col, lit);
  }
  // the paint of a front that is part of a mapped building; its window glass (part 1) is lit from within after dark
  function frontMaterial() {
    var mt = new THREE.MeshLambertMaterial({ vertexColors: true }), here = mt.userData.here = { value: 0 };   // here: how far it shows in the shade, as the scene's own place
    mt.onBeforeCompile = function (sh) {
      sh.uniforms.uNight = U.uNight; sh.uniforms.uHere = here;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPart;\nvarying float vLit;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = aPart;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight, uHere;\nvarying float vLit;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uHere + vLit * uNight * vec3(0.62, 0.36, 0.13);');
    };
    return mt;
  }
  // a clock's face `d` across, turned by a about the upright, and its hands
  function dial(m, x, y, z, d, a) {
    a = a || 0; var s = Math.sin(a), c = Math.cos(a);
    m.cyl('#4b3f34', x, y, z, d * 1.16, 0.14, 20, Math.PI / 2, a, 0); m.cyl('#e4dcc6', x + s * 0.1, y, z + c * 0.1, d, 0.14, 20, Math.PI / 2, a, 0);
    m.box('#1c1b1a', x + s * 0.2 + c * d * 0.08, y + d * 0.13, z + c * 0.2 - s * d * 0.08, 0.16, d * 0.3, 0.05, 0, a, -0.55); m.box('#1c1b1a', x + s * 0.2 - c * d * 0.17, y + d * 0.07, z + c * 0.2 + s * d * 0.17, 0.12, d * 0.4, 0.05, 0, a, 1.2);
  }
  var LAND = {
    // 47.5 m to the head of the angel's cross; the shaft 25.5 m, 3.66 m across at its foot and 3.19 at its head
    'alexander-column': function () {
      var m = new Model(), g = '#7d4a3f', br = '#4a4436';
      m.box(STONE, 0, 0.25, 0, 13, 0.5, 13); m.box(STONE, 0, 0.75, 0, 10.5, 0.5, 10.5); m.box(STONE, 0, 1.3, 0, 8.4, 0.6, 8.4);
      m.box('#7f5147', 0, 4.6, 0, 6.3, 6.0, 6.3); m.box(br, 0, 4.7, 3.17, 5.2, 4.4, 0.06); m.box(br, 0, 4.7, -3.17, 5.2, 4.4, 0.06); m.box(br, 3.17, 4.7, 0, 0.06, 4.4, 5.2); m.box(br, -3.17, 4.7, 0, 0.06, 4.4, 5.2);
      m.box(br, 0, 7.8, 0, 7.0, 0.5, 7.0); m.frustum(br, 0, 8.05, 0, 5.2, 4.0, 0.9, 20);
      m.frustum(g, 0, 8.95, 0, 3.66, 3.19, 25.5, 20);
      m.frustum(br, 0, 34.45, 0, 3.3, 4.6, 1.6, 20); m.box(br, 0, 36.35, 0, 4.7, 0.6, 4.7); m.frustum(br, 0, 36.65, 0, 2.9, 2.7, 1.2, 14); dome(m, br, 0, 37.85, 0, 2.7, 1.3, 14);
      // the angel, a hand to heaven, treading down a serpent, and the cross
      m.frustum(br, 0, 39.1, 0, 1.7, 0.9, 2.6, 8); m.ball(br, 0, 42.2, 0.05, 0.62); m.box(br, 0, 41.3, 0, 1.2, 0.8, 0.6); m.box(br, -0.75, 42.3, 0, 0.24, 1.6, 0.24, 0, 0, 0.3); m.box(br, 0.55, 41.0, 0.5, 0.22, 0.22, 1.0);
      m.box(br, -0.65, 41.7, -0.5, 0.14, 2.2, 0.9, 0.3, 0.4, 0.25); m.box(br, 0.65, 41.7, -0.5, 0.14, 2.2, 0.9, 0.3, -0.4, -0.25);
      m.box(br, 0.5, 43.3, 1.05, 0.26, 8.4, 0.26); m.box(br, 0.5, 45.7, 1.05, 2.3, 0.26, 0.26);
      return m;
    },
    // 122.5 m to the top of the angel's cross on "the slender golden spire"; the model faces west (+z), its bell-tower first
    'peter-paul-cathedral': function () {
      var m = new Model(), w = '#d8c48c';
      m.box(w, 0, 23, 24, 15, 14, 14); m.box(WHITE, 0, 30.4, 24, 16.4, 0.9, 15.4);
      m.box(w, 0, 35.8, 24, 11, 10, 11); m.box(WHITE, 0, 41.2, 24, 12.4, 0.8, 12.4);
      m.box(w, 0, 46, 24, 8, 9, 8); m.box(WHITE, 0, 50.7, 24, 9, 0.7, 9); m.cyl('#1c1b1a', 0, 46.5, 28.1, 3.4, 0.1, 18, Math.PI / 2);
      dome(m, GOLD, 0, 51, 24, 8, 5.4, 12); m.cyl(w, 0, 58.5, 24, 3.4, 5.4, 8); dome(m, GOLD, 0, 61.2, 24, 4.0, 2.4, 10);
      m.frustum(GOLD, 0, 63.2, 24, 2.7, 0.24, 50.8, 8);
      m.ball(GOLD, 0, 114.6, 24, 1.6); m.box(GOLD, 0, 118.6, 24, 0.3, 7.8, 0.3); m.box(GOLD, 0, 119.6, 24, 3.2, 0.35, 0.35); m.box(GOLD, 0.9, 116.6, 24, 2.6, 1.6, 0.25, 0, 0, 0.4);   // the angel at the cross
      m.cyl(w, 0, 27, -20, 9, 12, 12); m.cyl(WHITE, 0, 33.3, -20, 10, 0.7, 12); dome(m, '#4b5250', 0, 33.6, -20, 9.2, 5, 14); onion(m, GOLD, 0, 38.4, -20, 2.6, 3.4, 2.4);
      return m;
    },
    // 72.5 m: the gilt spire over the Admiralty's gate, a ship at its head; the model faces the Neva side (+z)
    'admiralty-spire': function () {
      var m = new Model(), w = '#d6b455';
      m.box(w, 0, 11, 0, 25, 22, 20); m.box(WHITE, 0, 22.4, 0, 26, 0.9, 21); m.box(w, 0, 24.4, 0, 21, 3.2, 17);
      m.box('#a59a7c', 0, 31, 0, 11, 9, 11);
      for (var i = 0; i < 6; i++) { var a = -7 + i * 2.8; m.cyl(WHITE, a, 30.6, 7.4, 0.95, 9.2, 8); m.cyl(WHITE, a, 30.6, -7.4, 0.95, 9.2, 8); m.cyl(WHITE, 7.4, 30.6, a, 0.95, 9.2, 8); m.cyl(WHITE, -7.4, 30.6, a, 0.95, 9.2, 8); }
      m.box(WHITE, 0, 35.8, 0, 17, 1.2, 17); m.box(w, 0, 39, 0, 9.5, 5.2, 9.5); dome(m, GOLD, 0, 41.6, 0, 10, 4.6, 12); m.cyl(w, 0, 47.4, 0, 3.4, 3.2, 8); m.cyl(WHITE, 0, 49.2, 0, 4.2, 0.4, 8);
      m.frustum(GOLD, 0, 49.4, 0, 2.7, 0.22, 21.4, 8); m.ball(GOLD, 0, 66.2, 0, 1.2); m.box(GOLD, 0, 71.4, 0, 1.9, 0.35, 0.3); m.box(GOLD, 0, 72, 0, 0.7, 1.0, 0.1);
      return m;
    },
    // 101.5 m: the gilt dome of St Isaac's on its drum of columns, and the four belfries
    'st-isaacs-cathedral': function () {
      var m = new Model(), s = '#9b9389', r = '#7d4a3f';
      m.box(s, 0, 21, 0, 58, 16, 52); m.box(WHITE, 0, 29.6, 0, 60, 1.2, 54); m.box(s, 0, 32.4, 0, 46, 5, 40);
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {   // the four porticoes, red granite monoliths
        var fx = d[0], fz = d[1], n = fx ? 6 : 8; for (var i = 0; i < n; i++) { var t = (i - (n - 1) / 2) * 5.0; m.cyl(r, fx ? fx * 46 : t, 8.5, fz ? fz * 44 : t, 1.85, 17, 10); }
        m.box(s, fx * 38, 18.4, fz * 36, fx ? 20 : 42, 2.8, fz ? 20 : 32); m.taper('#5d6a62', fx * 38, 22.2, fz * 36, fx ? 20 : 1, fz ? 20 : 1, fx ? 20 : 42, fz ? 20 : 32, 4.8);
      });
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { var x = q[0] * 22, z = q[1] * 19; m.box(s, x, 33, z, 8.4, 6, 8.4); for (var i = 0; i < 4; i++) m.cyl(r, x + (i % 2 ? 3 : -3), 39, z + (i > 1 ? 3 : -3), 1, 6, 6); m.box(s, x, 42.4, z, 8.2, 1, 8.2); onion(m, GOLD, x, 42.9, z, 6.4, 6.4, 3.4); });
      m.cyl(s, 0, 39, 0, 27, 9, 24); m.cyl(s, 0, 51, 0, 21, 16, 24); columnsRound(m, r, 0, 43.5, 0, 13, 24, 1.3, 13.6); m.cyl(WHITE, 0, 57.9, 0, 28.4, 1.6, 24); m.cyl(s, 0, 62.4, 0, 23, 7.4, 24); m.cyl(WHITE, 0, 66.4, 0, 24.6, 0.8, 24);
      dome(m, GOLD, 0, 66.8, 0, 24, 14.4, 24); m.cyl(s, 0, 84.6, 0, 6, 8.4, 12); columnsRound(m, WHITE, 0, 81, 0, 3.6, 8, 0.6, 7); m.cyl(WHITE, 0, 88.4, 0, 8, 0.6, 12); onion(m, GOLD, 0, 88.7, 0, 6, 6.2, 6.4);
      return m;
    },
    // 71.5 m: the Kazan Cathedral's dome, over its colonnade on the Nevsky
    'kazan-dome': function () {
      var m = new Model(), s = '#a89f8d';
      m.box(s, 0, 24, 0, 24, 4, 24); m.cyl(s, 0, 32, 0, 18.4, 14, 20); columnsRound(m, WHITE, 0, 28, 0, 9.4, 16, 0.9, 11); m.cyl(WHITE, 0, 39.4, 0, 20.6, 1.2, 20); m.cyl(s, 0, 42, 0, 18.6, 4.2, 20);
      dome(m, '#59615c', 0, 44.1, 0, 19, 14.6, 20); m.cyl(s, 0, 60.4, 0, 3.6, 3.6, 10); onion(m, '#59615c', 0, 62.1, 0, 3.8, 3.4, 6);
      return m;
    },
    // almost 94 m: "the graceful smoke-blue cupolas of Smolny Convent outlined in dull gold"
    'smolny-cathedral': function () {
      var m = new Model(), b = '#7f9db0', cup = '#5e7182';
      m.box(b, 0, 13, 0, 44, 26, 36); m.box(WHITE, 0, 26.4, 0, 46, 1, 38); m.box(b, 0, 34, 0, 30, 14, 28); m.box(WHITE, 0, 41.4, 0, 31.4, 0.9, 29.4);
      [[-1, 0], [1, 0], [0, 1], [0, -1]].forEach(function (q) { for (var i = -2; i <= 2; i++) m.cyl(WHITE, q[0] * 22.4 + (q[1] ? i * 6 : 0), 13.5, q[1] * 18.4 + (q[0] ? i * 6 : 0), 1.5, 25, 8); });
      m.cyl(b, 0, 48, 0, 18, 13, 16); columnsRound(m, WHITE, 0, 42, 0, 9.2, 12, 1.0, 11.6); m.cyl(WHITE, 0, 54.6, 0, 20, 1, 16);
      dome(m, cup, 0, 55, 0, 18.6, 13, 18); m.cyl(GOLD, 0, 55.4, 0, 19.2, 0.5, 18); m.cyl(b, 0, 71, 0, 5, 7, 8); m.cyl(GOLD, 0, 74.6, 0, 6.2, 0.5, 10); onion(m, cup, 0, 74.8, 0, 7, 9, 0); m.ball(GOLD, 0, 84.6, 0, 1.7); m.box(GOLD, 0, 89.2, 0, 0.35, 9, 0.35); m.box(GOLD, 0, 90.6, 0, 3.6, 0.35, 0.35);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { var x = q[0] * 12.5, z = q[1] * 11.5; m.box(b, x, 48, z, 7, 13, 7); m.box(WHITE, x, 54.8, z, 8.2, 0.7, 8.2); m.cyl(GOLD, x, 55.4, z, 6.6, 0.4, 12); onion(m, cup, x, 55.4, z, 8, 9.4, 3.8); });
      return m;
    },
    // the Saviour on the Blood: its height, 81 m, was not found in the sources looked at (docs/schema.md)
    'savior-on-blood': function () {
      var m = new Model(), br = '#8e5a40', cols = ['#3f6b58', '#355b86', '#8a7a3a', '#5d7f86'];
      m.box(br, 0, 13, 0, 40, 26, 26); m.box(WHITE, 0, 26.3, 0, 41, 0.8, 27); m.cyl(br, 0, 34, 0, 12, 18, 8); m.frustum(br, 0, 43, 0, 12, 4, 21, 8); m.cyl(WHITE, 0, 43, 0, 13, 0.8, 8); m.cyl(br, 0, 66, 0, 3.6, 4, 8); onion(m, '#4d7d6d', 0, 67.6, 0, 6, 7.2, 6.2);
      [[-10, -8], [10, -8], [-10, 8], [10, 8]].forEach(function (q, i) { m.cyl(br, q[0], 32, q[1], 5.4, 12, 10); m.cyl(WHITE, q[0], 38.2, q[1], 6.2, 0.6, 10); onion(m, cols[i], q[0], 38.4, q[1], 7.4, 8.8, 3.6); });
      m.box(br, 23, 20, 0, 11, 40, 11); m.cyl(WHITE, 23, 40.6, 0, 13, 1.2, 12); m.cyl(br, 23, 45, 0, 9, 8, 12); onion(m, GOLD, 23, 49, 0, 11, 9.4, 4);
      return m;
    },
    // 47.5 m: the Duma's five-sided tower on the Nevsky, once a fire-watch and a telegraph
    'duma-tower': function () {
      var m = new Model(), w = '#b9705a', t = WHITE;
      m.cyl(w, 0, 7, 0, 10.4, 14, 5); m.cyl(t, 0, 14.3, 0, 11.6, 0.9, 5); m.cyl(w, 0, 20.4, 0, 8.8, 11.4, 5); m.cyl(t, 0, 26.4, 0, 10, 0.8, 5); m.cyl(w, 0, 33.4, 0, 7.4, 13.4, 5); m.cyl(t, 0, 40.4, 0, 9.2, 0.8, 5);
      for (var i = 0; i < 5; i++) { var a = (i + 0.5) / 5 * Math.PI * 2, c = Math.sin(a), s = Math.cos(a); m.cyl('#a9a18e', c * 3.04, 36, s * 3.04, 2.3, 0.2, 16, Math.PI / 2, a, 0); m.cyl('#5d4238', c * 3.0, 36, s * 3.0, 2.8, 0.16, 16, Math.PI / 2, a, 0);   // a dial, and its hands
        m.box('#1c1b1a', c * 3.17 + s * 0.18, 36.26, s * 3.17 - c * 0.18, 0.13, 0.75, 0.04, 0, a, 0.6); m.box('#1c1b1a', c * 3.17 - s * 0.3, 36.12, s * 3.17 + c * 0.3, 0.10, 0.95, 0.04, 0, a, -1.2); }
      m.cyl('#3a3f3e', 0, 41.6, 0, 6.4, 1.8, 5); m.cyl('#2b2e2d', 0, 45, 0, 0.35, 5, 6); m.box('#2b2e2d', 0, 45.6, 0, 3, 0.16, 0.16);
      return m;
    },
    // 24 m high and 36 wide: twelve cast-iron columns in two rows, and the road between them
    'moscow-gate': function () {
      var m = new Model(), c = '#46534a', d = '#38443c', l = '#55645a';
      [-1, 1].forEach(function (f) { [3.7, 9.6, 15.4].forEach(function (x) { [-1, 1].forEach(function (s) {
        m.box(d, s * x, 0.45, f * 4.2, 3, 0.9, 3); m.frustum(c, s * x, 0.9, f * 4.2, 2.15, 1.7, 13.2, 16); m.frustum(l, s * x, 14.1, f * 4.2, 1.75, 2.5, 0.7, 16); m.box(l, s * x, 15.05, f * 4.2, 2.7, 0.5, 2.7);
      }); }); });
      m.box(c, 0, 16.2, 0, 34.4, 1.8, 11.4); m.box(l, 0, 17.3, 0, 35.2, 0.4, 12.2); m.box(c, 0, 18.7, 0, 34.0, 2.4, 11.0); m.box(l, 0, 20.2, 0, 36, 0.7, 13);
      for (var i = 0; i < 15; i++) [-1, 1].forEach(function (f) { var x = (i - 7) * 2.25; m.box(l, x, 18.6, f * 5.6, 0.55, 1.9, 0.3); m.ball(l, x, 19.6, f * 5.65, 0.4); m.box(l, x, 18.9, f * 5.6, 1.5, 0.5, 0.16); });   // the genii along the frieze
      m.box(c, 0, 21.6, 0, 19, 2.1, 9.4); m.box(l, 0, 22.8, 0, 19.8, 0.4, 10.2);
      [-1, 1].forEach(function (f) { m.box(d, 0, 21.6, f * 4.75, 15, 1.3, 0.1); [-15.4, -11.6, 11.6, 15.4].forEach(function (x) { m.frustum(d, x, 20.5, f * 4.6, 1.7, 0.7, 2.2, 8); m.ball(d, x, 23.1, f * 4.6, 0.8); m.box(d, x, 21.8, f * 4.6, 2.6, 0.22, 0.22, 0, 0, 0.8); m.box(d, x, 21.8, f * 4.6, 2.6, 0.22, 0.22, 0, 0, -0.8); }); });   // and the trophies of arms
      return m;
    },
    // some 30 m with its chariot; the width and the arch are the map's (docs/schema.md)
    'narva-gate': function () {
      var m = new Model(), c = '#4f665a', d = '#3c4f46', l = '#647b6e', H = 21.5, D = 11, hw = 11.6, a = 4, sp = 11, sh = new THREE.Shape();
      sh.moveTo(-hw, 0); sh.lineTo(-a, 0); sh.lineTo(-a, sp); sh.absarc(0, sp, a, Math.PI, 0, true); sh.lineTo(a, 0); sh.lineTo(hw, 0); sh.lineTo(hw, H); sh.lineTo(-hw, H); sh.lineTo(-hw, 0);
      var g = new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false, curveSegments: 14 }); g.translate(0, 0, -D / 2); m.geo(g, c);
      m.box(l, 0, 16.4, 0, 2 * hw + 3.6, 0.9, D + 4.4); m.box(l, 0, H + 0.2, 0, 2 * hw + 1.2, 0.7, D + 1.4);
      [-1, 1].forEach(function (f) { [5.4, 9.4, 12.6].forEach(function (x, k) { [-1, 1].forEach(function (s) {
        var z = f * (D / 2 + (k === 2 ? -1.6 : 1.1)); m.box(d, s * x, 0.9, z, 2, 1.8, 2); m.frustum(l, s * x, 1.8, z, 1.25, 1.05, 13.2, 12); m.frustum(l, s * x, 15, z, 1.1, 1.8, 1.0, 12);
        if (k < 2) { m.frustum(d, s * x, 16.9, f * (D / 2 + 1), 1.3, 0.8, 2.6, 8); m.ball(d, s * x, 20.0, f * (D / 2 + 1), 0.7); }
      }); }); m.box(d, 0, 19.2, f * (D / 2 + 0.08), 13, 2.2, 0.16); [-1, 1].forEach(function (s) { m.frustum(d, s * 7.4, 1, f * (D / 2 + 0.7), 1.2, 0.8, 2.8, 8); m.ball(d, s * 7.4, 4.1, f * (D / 2 + 0.7), 0.6); }); });
      m.box(d, 0, H + 1.4, 0, 11, 1.9, 6); var y = H + 2.3;   // Victory's chariot and its six horses
      m.box(d, 0, y + 1.4, -1.4, 2.6, 1.8, 2.4);
      for (var i = 0; i < 6; i++) { var x = (i - 2.5) * 1.6; m.box(d, x, y + 2.0, 1.2, 0.75, 1.1, 2.6, -0.25); m.box(d, x, y + 3.3, 2.6, 0.48, 1.6, 0.6, -0.5); m.box(d, x, y + 0.8, 2.0, 0.3, 1.7, 0.3, 0.3); m.box(d, x, y + 0.7, 0.2, 0.3, 1.6, 0.3); }
      m.frustum(d, 0, y + 2.2, -1.4, 1.3, 0.7, 2.6, 8); m.ball(d, 0, y + 5.2, -1.4, 0.7); m.box(d, -1.3, y + 4.2, -2.0, 2.0, 2.2, 0.16, 0.2, 0.5, 0.3); m.box(d, 1.3, y + 4.2, -2.0, 2.0, 2.2, 0.16, 0.2, -0.5, -0.3); m.box(d, 0.9, y + 4.6, -1.0, 0.14, 4.0, 0.14);
      return m;
    },
    // The Baltic Station's front (Krakau, 1857): between its two pavilions, 24 m apart, a gabled glass roof over the
    // tracks, closed by a wall with a great half-round window, Buhre's clock in it, and a turret either side. The
    // heights are the map's. The origin is the middle of the front, at the ground; it faces +z
    'baltic-station': function () {
      var m = new Model(), c = '#d9cfb4', iron = '#3c4642', gl = '#5d707a', hw = 12.4, e = 11.6, r = 20.4, L = 102, sh = new THREE.Shape(), i, k;
      sh.moveTo(-hw, 0); sh.lineTo(-hw, e); sh.lineTo(0, r + 0.6); sh.lineTo(hw, e); sh.lineTo(hw, 0); sh.lineTo(-hw, 0);
      var g = new THREE.ExtrudeGeometry(sh, { depth: 1.6, bevelEnabled: false }); g.translate(0, 0, -1.4); m.geo(g, c);
      arched(m, WHITE, 0, 7.6, 0.2, 18.6, 9.4, 0.25); arched(m, gl, 0, 8.1, 0.4, 17.2, 8.65, 0.12, 1);   // the window, and its bars
      for (i = 1; i < 8; i++) { var a = i * Math.PI / 8; m.box(iron, Math.cos(a) * 5.4, 8.1 + Math.sin(a) * 5.4, 0.58, 6.2, 0.2, 0.14, 0, 0, a); }
      [2.3, 5.4].forEach(function (q) { for (i = 0; i < 10; i++) { var b = (i + 0.5) * Math.PI / 10; m.box(iron, Math.cos(b) * q, 8.1 + Math.sin(b) * q, 0.58, 2 * q * Math.sin(Math.PI / 20) + 0.1, 0.18, 0.14, 0, 0, b + Math.PI / 2); } });
      m.box(WHITE, 0, 7.8, 0.4, 19.4, 0.55, 0.9); dial(m, 0, 10.4, 0.75, 2.7);
      [-6.2, 0, 6.2].forEach(function (x) { arched(m, WHITE, x, 0, 0.2, 4.6, 7.0, 0.2); arched(m, '#3a3630', x, 0, 0.36, 3.5, 6.3, 0.12); m.box(iron, x, 3.1, 0.52, 0.16, 6.0, 0.08); m.box(iron, x, 4.5, 0.52, 3.4, 0.16, 0.08); });
      [-1, 1].forEach(function (s) {
        m.box(WHITE, s * hw / 2, (e + r) / 2 + 0.75, 0.2, Math.hypot(hw, r - e) + 0.6, 0.6, 1.0, 0, 0, -s * Math.atan2(r - e, hw));
        var x = s * (hw + 1.9);   // the turret
        m.box(c, x, 9.6, -0.6, 4.2, 19.2, 4.2); m.box(WHITE, x, 11.4, -0.6, 4.8, 0.5, 4.8); arched(m, '#45413a', x, 13.4, 1.52, 1.4, 3.6, 0.1); m.box(WHITE, x, 19.4, -0.6, 5.0, 0.6, 5.0); m.taper('#59605c', x, 21.0, -0.6, 0.5, 0.5, 4.6, 4.6, 2.6); m.cyl(iron, x, 23.3, -0.6, 0.18, 2.4, 6);
        m.box(gl, s * hw / 2, (e + r) / 2 - 0.2, -1.4 - L / 2, Math.hypot(hw, r - e) + 0.5, 0.25, L, 0, 0, -s * Math.atan2(r - e, hw));   // the roof, and its ribs
        for (k = 0; k <= 16; k++) m.box(iron, s * hw / 2, (e + r) / 2 + 0.02, -1.6 - k * (L - 0.4) / 16, Math.hypot(hw, r - e) + 0.5, 0.3, 0.32, 0, 0, -s * Math.atan2(r - e, hw));
        m.box(c, s * (hw - 0.3), e - 1.2, -1.4 - L / 2, 0.8, 2.6, L);
      });
      m.box(iron, 0, r + 0.3, -1.4 - L / 2, 2.6, 0.9, L - 3);
      return m;
    },
    // The Warsaw Station's front (Salmanovich, 1860), after the postcard on the scene's card: 54.4 m wide, two end
    // pavilions, four arched windows either side of a gabled portal with the great window of stained glass, and on it
    // a slender clock tower with a flagstaff; iron and glass over the platforms behind. The heights are measured off
    // the postcard against the width (docs/schema.md). As above, it faces +z
    'warsaw-station': function () {
      var m = new Model(), c = '#d9cfb4', c2 = '#cabfa2', iron = '#3c4642', gl = '#5d707a', dk = '#4a463e', h = 13.6, D = 17, i, k;
      m.box(c, 0, h / 2, -D / 2, 54, h, D); m.box(WHITE, 0, h + 0.1, -D / 2, 54.6, 0.5, D + 0.8); m.taper('#6b6c66', 0, h + 1.2, -D / 2, 40, 1, 50, D - 1, 1.8);
      [-1, 1].forEach(function (s) {
        m.box(c, s * 22.9, 7.6, -D / 2 + 0.2, 8.8, 15.2, D + 1.4); m.box(WHITE, s * 22.9, 15.3, -D / 2 + 0.2, 9.5, 0.5, D + 2.1); m.box(c, s * 22.9, 15.8, -D / 2 + 0.2, 8.4, 0.7, D + 1);   // an end pavilion, its one window
        arched(m, c2, s * 22.9, 3.6, 0.9, 3.6, 6.2, 0.22); arched(m, gl, s * 22.9, 4.1, 1.08, 2.4, 5.0, 0.12, 1); m.box(iron, s * 22.9, 6.6, 1.24, 0.12, 4.4, 0.05); m.box(iron, s * 22.9, 6.8, 1.24, 2.3, 0.12, 0.05);
        for (i = 0; i < 4; i++) { var x = s * (9.0 + i * 2.95); arched(m, c2, x, 1.5, 0, 2.95, 8.2, 0.24); arched(m, gl, x, 1.9, 0.2, 2.25, 7.4, 0.12, 1); m.box(iron, x, 5.4, 0.36, 0.12, 6.6, 0.05); [3.6, 5.6, 7.6].forEach(function (y) { m.box(iron, x, y, 0.36, 2.2, 0.12, 0.05); }); m.box(c2, x, 11.6, 0.02, 2.4, 1.7, 0.16); }   // the windows, and the blind panels over them
        m.box(WHITE, s * 13.4, 10.2, 0.05, 11.8, 0.3, 0.4);
      });
      var z = 4.4, sh = new THREE.Shape(), g;   // the portal: two piers, a gable, the great window
      sh.moveTo(-7, 0); sh.lineTo(-7, 15.4); sh.lineTo(0, 18.0); sh.lineTo(7, 15.4); sh.lineTo(7, 0); sh.lineTo(-7, 0);
      g = new THREE.ExtrudeGeometry(sh, { depth: z + 7, bevelEnabled: false }); g.translate(0, 0, -7); m.geo(g, c);
      [-1, 1].forEach(function (s) { m.box(c, s * 5.7, 7.6, z + 0.35, 2.6, 15.2, 0.9); m.box(WHITE, s * 5.7, 15.4, z + 0.3, 3.2, 0.5, 1.4); m.box(c2, s * 5.7, 1.0, z + 0.45, 3.0, 2.0, 1.1); m.box(WHITE, s * 3.5, 16.95, z + 0.2, 7.7, 0.55, 0.9, 0, 0, -s * Math.atan2(2.6, 7)); m.ball(c2, s * 6.2, 16.3, z + 0.2, 1.5); });
      arched(m, WHITE, 0, 1.2, z, 8.0, 12.6, 0.3); arched(m, gl, 0, 1.6, z + 0.26, 6.8, 11.7, 0.12, 1);
      [-2, -1, 0, 1, 2].forEach(function (q) { var t = 9.0 + Math.sqrt(Math.max(0, 11.5 - q * q * 1.44)); m.box(iron, q * 1.2, (1.6 + t) / 2, z + 0.44, 0.13, t - 1.6, 0.06); }); for (i = 0; i < 5; i++) m.box(iron, 0, 3.0 + i * 1.7, z + 0.44, 6.7, 0.13, 0.06);
      var tz = 0.2; m.box(c, 0, 17.6, tz, 5.8, 1.6, 5.8); m.taper(c2, 0, 18.9, tz, 4.7, 4.7, 5.8, 5.8, 1.1); m.box(c, 0, 21.9, tz, 4.5, 5.2, 4.5);   // the tower
      for (k = 0; k < 4; k++) { var a = k * Math.PI / 2, u = Math.sin(a), v = Math.cos(a); dial(m, u * 2.3, 22.2, tz + v * 2.3, 2.5, a); [-1, 1].forEach(function (s) { m.box(c2, u * 2.3 + s * v * 1.95, 21.9, tz + v * 2.3 - s * u * 1.95, 0.5, 5.0, 0.2, 0, a); }); }
      m.box(WHITE, 0, 24.6, tz, 5.6, 0.6, 5.6); m.taper(dk, 0, 25.4, tz, 0.5, 0.5, 5.0, 5.0, 1.1); m.cyl('#8a8576', 0, 28.4, tz, 0.16, 5, 6);
      var w = 13.4, e = 10.2, r = 15.4, L = 262;   // the roof over the platforms
      [-1, 1].forEach(function (s) { var a = -s * Math.atan2(r - e, w), q = Math.hypot(w, r - e) + 0.5; m.box(gl, s * w / 2, (e + r) / 2, -D - L / 2, q, 0.25, L, 0, 0, a); for (k = 0; k <= 32; k++) m.box(iron, s * w / 2, (e + r) / 2 + 0.2, -D - 0.3 - k * (L - 0.6) / 32, q, 0.3, 0.34, 0, 0, a); });
      m.box(iron, 0, r + 0.2, -D - L / 2, 2.8, 0.9, L - 4);
      return m;
    },
    // the meeting at Obukhov, as Reed has it: "between the gaunt brick walls of a huge unfinished building", "around a
    // scaffolding draped in red", "piles of lumber and bricks", "shadowy girders", "skeleton windows". Its size and plan
    // are the map's; the end towards +z is left open, to see in by
    'obukhov-hall': function () {
      var m = new Model(), b = ['#8a4d3a', '#7e4636', '#935642'], iron = '#33302d', wood = ['#a98658', '#96764c', '#b7966a'], W = 33, z0 = -46, n = 11, st = 8.4, i, k;
      function bay(x, z, along, h, j) {   // a pier, the sill and the lintel of the bay after it, and the iron of its window
        var bx = function (c, u, y, w, hh, t) { along ? m.box(c, x, y, z + u, t, hh, w) : m.box(c, x + u, y, z, w, hh, t); };
        bx(b[j % 3], 0, h / 2, 2.6, h, 1.5); bx(b[(j + 1) % 3], st / 2, 1.5, st - 2.6, 3, 1.1); if (h > 14) bx(b[(j + 2) % 3], st / 2, h - 1.4, st - 2.6, 2.8, 1.1);
        bx(iron, st / 2, 7.6, 0.16, 9.4, 0.16); [5.4, 8.4].forEach(function (y) { bx(iron, st / 2, y, st - 2.6, 0.14, 0.14); });
      }
      [-1, 1].forEach(function (s) { for (i = 0; i < n; i++) bay(s * W, z0 + i * st, true, i < 6 ? 16.5 : [13.2, 15.6, 11.8, 9.0, 6.4][i - 6], i + (s > 0 ? 1 : 0)); });
      for (i = 0; i < 7; i++) bay(-W + 2.6 + i * 8.9, z0 - 1, false, [16.5, 16.5, 17.8, 18.6, 17.8, 16.5, 16.5][i], i);
      for (i = 0; i < 5; i++) { var z = z0 + 6 + i * st * 1.5; m.box(iron, 0, 13.0, z, 2 * W, 0.14, 0.5); m.box(iron, 0, 12.4, z, 2 * W, 1.1, 0.14); m.box(iron, 0, 11.8, z, 2 * W, 0.14, 0.5); }   // the girders
      m.box(iron, -14, 13.3, z0 + 30, 0.4, 0.5, 56); m.box(iron, 14, 13.3, z0 + 30, 0.4, 0.5, 56);
      for (i = 0; i < 3; i++) for (k = 0; k < 2; k++) { m.box(wood[1], -5 + i * 5, 3.6, -31 + k * 5, 0.34, 7.2, 0.34); }   // the scaffolding, draped in red
      for (i = 0; i < 6; i++) m.box(wood[i % 3], 0, 3.6, -30.6 + i * 0.95, 12, 0.18, 0.86);
      m.box('#a3221b', 0, 2.6, -25.5, 12.2, 2.0, 0.12); m.box('#b32a21', 0, 5.1, -25.6, 12.2, 0.9, 0.1); [-1, 1].forEach(function (s) { m.box('#a3221b', s * 6.1, 2.6, -28.4, 0.12, 2.0, 5.6); }); m.box('#b32a21', 0, 6.6, -31.1, 11, 1.4, 0.1);
      [[-26, -20, 0.1], [27, -8, -0.06], [-27, 8, 0.05], [26, 16, 0.12]].forEach(function (q, j) { for (i = 0; i < 4; i++) for (k = 0; k < 4 - (i > 2 ? 2 : 0); k++) m.box(wood[(i + k + j) % 3], q[0] + (k - 1.5) * 0.95, 0.24 + i * 0.44, q[1], 0.86, 0.38, 9 - i * 0.5, 0, q[2]); });   // lumber
      [[26, -24], [-26.5, -5], [28, 5], [-25.5, 21]].forEach(function (q, j) { m.box(b[j % 3], q[0], 0.8, q[1], 3.2, 1.6, 2.2); m.box(b[(j + 1) % 3], q[0] + 0.3, 1.9, q[1], 2.2, 0.6, 1.6, 0, 0.2); m.box(b[(j + 2) % 3], q[0] - 2.6, 0.4, q[1] + 1.4, 1.6, 0.8, 1.2, 0, 0.5); });   // bricks
      return m;
    },
    // the Cirque Moderne, as Reed has it: "bare, gloomy amphitheatre", "the ring", "the steep sweep of grimy benches to
    // the very roof", "five tiny lights hanging from a thin wire". Its size, its plan and where it stands are the map's (src/app.html, CIRQUE,
    // which has the same rows); a third of the round is left open, towards +z, to see in by
    'cirque-moderne': function (Q) {
      var m = new Model(), wood = ['#5d4f3d', '#67573f', '#54483a'], wall = '#6b665b', wall2 = '#5c574d', iron = '#33302d', a0 = Math.PI / 2 - Q.open + Math.PI * 2, a1 = Math.PI / 2 + Q.open, n = 44, i, k;
      function at(r, a) { return [Math.cos(a) * r, Math.sin(a) * r]; }
      function ring(c, r0, y0, r1, y1, up) {   // a band of the round, from one edge to the other, in flat pieces facing up or in
        var P = [], N = [];
        for (var q = 0; q < n; q++) {
          var b0 = a1 + (a0 - a1) * q / n, b1 = a1 + (a0 - a1) * (q + 1) / n, p = [at(r0, b0), at(r0, b1), at(r1, b1), at(r1, b0)], mid = (b0 + b1) / 2, nx = up ? 0 : -Math.cos(mid), nz = up ? 0 : -Math.sin(mid), V = [[p[0][0], y0, p[0][1]], [p[1][0], y0, p[1][1]], [p[2][0], y1, p[2][1]], [p[3][0], y1, p[3][1]]];
          var e1 = [V[1][0] - V[0][0], V[1][1] - V[0][1], V[1][2] - V[0][2]], e2 = [V[2][0] - V[0][0], V[2][1] - V[0][1], V[2][2] - V[0][2]], cx = e1[1] * e2[2] - e1[2] * e2[1], cy = e1[2] * e2[0] - e1[0] * e2[2], cz = e1[0] * e2[1] - e1[1] * e2[0];
          (cx * nx + cy * (up ? 1 : 0) + cz * nz > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).forEach(function (o) { P.push(V[o][0], V[o][1], V[o][2]); N.push(nx, up ? 1 : 0, nz); });
        }
        var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); m.geo(g, c);
      }
      m.frustum('#7a6a4e', 0, 0, 0, Q.ring * 2, Q.ring * 2, 0.06, 40);   // the ring, sanded
      var R = Q.r0 + Q.rows * Q.step - Q.step * 0.5, top = Q.up0 + Q.rows * Q.rise;
      ring(wood[0], Q.ring, 0, Q.ring, 0.75, false); ring(wood[1], Q.ring, 0.75, Q.ring + 0.35, 0.75, true); ring('#4c4438', Q.ring + 0.35, 0.1, Q.r0 - Q.step / 2, 0.1, true);
      for (i = 0; i < Q.rows; i++) {   // each row: its riser, its floor, and the plank they sit on
        var r = Q.r0 + (i - 0.5) * Q.step, y = Q.up0 + i * Q.rise;
        ring(wood[i % 3], r, y - Q.rise, r, y, false); ring('#4a4236', r, y, r + Q.step, y, true);
        ring(wood[(i + 1) % 3], r + Q.step * 0.40, y + 0.72, r + Q.step * 0.40, y + 0.86, false); ring(wood[(i + 1) % 3], r + Q.step * 0.40, y + 0.86, r + Q.step * 0.82, y + 0.86, true);
      }
      ring(wall, R, top - Q.rise, R, top + 4.4, false); ring(wall2, R, top + 4.4, R + 0.5, top + 4.4, true);
      [a1, a0].forEach(function (a) {   // the cut ends: the steps seen from the side, and the wall
        for (i = 0; i < Q.rows; i++) { var h = Q.up0 + i * Q.rise, c = at(Q.r0 + i * Q.step, a); m.box(wall2, c[0], h / 2, c[1], Q.step, h, 0.25, 0, -a); }
        var w = at(R + 0.25, a); m.box(wall2, w[0], (top + 4.4) / 2, w[1], 0.5, top + 4.4, 0.5, 0, -a);
      });
      for (k = 0; k <= 8; k++) {   // the posts and the ribs of the roof, going up out of the light
        var t = a1 + (a0 - a1) * k / 8, u = at(R - 0.2, t), v = at(R * 0.42, t); m.box(iron, u[0], (top + 4.4) / 2, u[1], 0.3, top + 4.4, 0.3, 0, -t);
        m.rod(iron, [u[0], top + 4.4, u[1]], [v[0], top + 8.6, v[1]], 0.22, 5);
      }
      for (i = 0; i < Q.lights.length - 1; i++) m.rod(iron, Q.lights[i].map(function (q, j) { return j === 1 ? q + 0.45 : q; }), Q.lights[i + 1].map(function (q, j) { return j === 1 ? q + 0.45 : q; }), 0.05, 4);   // the wire, and the five lights
      Q.lights.forEach(function (q, j) { if (j && j < Q.lights.length - 1) { m.box(iron, q[0], q[1] + 0.32, q[2], 0.05, 0.3, 0.05); m.ball('#ffe9b8', q[0], q[1], q[2], 0.32); } });
      return m;
    }
  };
  // Where the map has no houses: a patch of bare ground round a place, thinning out to the plain, and, where one ran
  // there, a road through it. r: metres of ground; road: the way it runs (radians), or null
  function patch(r, road) {
    var P = [], A = [], I = [], n = 48, i, k, R = [0, 0.4, 0.62, 0.82, 1], al = [1, 1, 0.72, 0.3, 0];
    R.forEach(function (q, j) { for (i = 0; i < n; i++) { var a = i / n * Math.PI * 2, w = j < 2 ? 1 : 1 + 0.10 * Math.sin(3 * a + 1) + 0.07 * Math.sin(7 * a + j); P.push(Math.cos(a) * r * q * w, 0, Math.sin(a) * r * q * w); A.push(1, 1, 1, al[j]); if (j) { k = (i + 1) % n; var b = j * n; I.push(b - n + i, b - n + k, b + i, b + i, b - n + k, b + k); } } });
    function geo(p, a, ix) { var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map(function (q, j) { return j % 3 === 1 ? 1 : 0; }), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(a, 4)); g.setAttribute('aOut', new THREE.Float32BufferAttribute(new Array(p.length / 3 * 2).fill(0), 2)); g.setIndex(ix); return g; }
    var out = { ground: geo(P, A, I), road: null };
    if (road != null) {
      var p = [], c = [], x = [], s = Math.sin(road), t = Math.cos(road); [-1, -0.7, 0, 0.7, 1].forEach(function (q, j) { [-7.5, 7.5].forEach(function (h) { p.push(s * q * r * 0.95 + t * h, 0, t * q * r * 0.95 - s * h); c.push(1, 1, 1, [0, 0.8, 1, 0.8, 0][j]); }); if (j) { var b = j * 2; x.push(b - 2, b, b - 1, b, b + 1, b - 1); } });
      out.road = geo(p, c, x);
    }
    return out;
  }
  // the arch of the General Staff, "the Red Arch": a vault through the building, and the chariot over it. w: the
  // gap it spans; its height is not from a source found (docs/schema.md)
  function staffArch(w) {
    var H = 27, D = 9, sh = new THREE.Shape(), hw = w / 2 + 2.5, a = Math.min(8.2, w / 2 - 1.2), sp = 11.5;
    sh.moveTo(-hw, 0); sh.lineTo(-a, 0); sh.lineTo(-a, sp); sh.absarc(0, sp, a, Math.PI, 0, true); sh.lineTo(a, 0); sh.lineTo(hw, 0); sh.lineTo(hw, H); sh.lineTo(-hw, H); sh.lineTo(-hw, 0);
    var g = new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false, curveSegments: 14 }); g.translate(0, 0, -D / 2);
    var m = new Model(); m.geo(g, '#c9a878');
    m.box(WHITE, 0, H - 5.2, 0, 2 * hw + 1, 0.9, D + 1.2); m.box(WHITE, 0, H + 0.3, 0, 2 * hw + 1.4, 0.8, D + 1.6);
    [-1, 1].forEach(function (s) { [0, 1].forEach(function (k) { [-1, 1].forEach(function (f) { m.cyl(WHITE, s * (a + 1.6 + k * 2.6), 10.5, f * (D / 2 + 0.5), 1.1, 20, 10); }); }); });
    var br = '#4b4a3c';   // Glory's chariot, six horses abreast
    m.box(br, 0, H + 1.6, 0, 9, 1.6, 4); m.box(br, 0, H + 3.4, -1.0, 2.6, 2.0, 2.4);
    for (var i = 0; i < 6; i++) { var x = (i - 2.5) * 1.5; m.box(br, x, H + 4.0, 1.4, 0.7, 1.1, 2.4, -0.25); m.box(br, x, H + 5.2, 2.7, 0.45, 1.5, 0.6, -0.5); m.box(br, x, H + 2.9, 2.2, 0.3, 1.6, 0.3, 0.3); }
    m.frustum(br, 0, H + 4.2, -1.0, 1.3, 0.7, 2.6, 8); m.ball(br, 0, H + 7.2, -1.0, 0.7); m.box(br, -1.3, H + 6.2, -1.6, 2.0, 2.4, 0.16, 0.2, 0.5, 0.3); m.box(br, 1.3, H + 6.2, -1.6, 2.0, 2.4, 0.16, 0.2, -0.5, -0.3); m.box(br, 0.9, H + 7.4, -0.6, 0.14, 4.6, 0.14);
    return m;
  }

  return { U: U, NOISE: NOISE, wallMaterial: wallMaterial, roofMaterial: roofMaterial, raise: raise, chimneys: chimneys, groundMaterial: groundMaterial, streetGeometry: streetGeometry, lamp: lampModel, LAND: LAND, frontMaterial: frontMaterial, staffArch: staffArch, patch: patch };
})(THREE, PEOPLE.Model);
