// Low-poly people, vehicles, kit and ships for the Ten Days map, built from boxes in code (no model
// files). Each model is one geometry with vertex colours and a per-vertex part id, so the page can
// draw a whole crowd of one kind with a single instanced mesh and swing legs, arms and flags in the
// vertex shader. Units: metres, y up, the model faces +z.
//
// Shapes follow photographs of Petrograd in 1917, and colours Reed's words or the few colour sources
// there are; docs/uniforms.md has the file behind each and says which colours are assumed. The
// soldier's long belted greatcoat, the rolled coat worn as a bandolier, a papakha light or dark or a
// peaked cap; the yunkers' "red shoulder-straps of the yunker-schools" (Reed); the Women's Battalion
// in light lambswool hats; Baltic sailors in black pea coats and peakless caps, some with machine-gun
// belts crossed on the chest (a period image, not one the photographs checked show on a sailor); Red
// Guards in workmen's clothes, with a red arm band that is the map's marker, not a documented one;
// the Don Cossack's red stripe on dark-blue trousers; peasants' foot-cloths and bast shoes; Reed's
// "elephant-coloured" armoured cars.
// Bundled into the page by tools/bundle.py, which inlines this file where app.html says so.
var PEOPLE = (function (THREE) {
  'use strict';
  var V3 = THREE.Vector3;
  var BOX = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  var ICO = new THREE.IcosahedronGeometry(0.5, 1);   // already non-indexed
  var CYL = {}, TAPER = {};
  function cylGeo(seg) { return CYL[seg] || (CYL[seg] = new THREE.CylinderGeometry(0.5, 0.5, 1, seg, 1).toNonIndexed()); }
  // a box whose top and bottom differ: coat skirts, skirts, hulls
  function taperGeo(tx, tz, bx, bz) {
    var k = [tx, tz, bx, bz].join(',');
    if (TAPER[k]) return TAPER[k];
    var v = [[-bx, -0.5, -bz], [bx, -0.5, -bz], [bx, -0.5, bz], [-bx, -0.5, bz], [-tx, 0.5, -tz], [tx, 0.5, -tz], [tx, 0.5, tz], [-tx, 0.5, tz]];
    var f = [[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6], [0, 4, 5], [0, 5, 1], [1, 5, 6], [1, 6, 2], [2, 6, 7], [2, 7, 3], [3, 7, 4], [3, 4, 0]];
    var P = [], N = [], a = new V3(), b = new V3(), c = new V3(), n = new V3(), m = new V3();
    f.forEach(function (t) {
      a.fromArray(v[t[0]]); b.fromArray(v[t[1]]); c.fromArray(v[t[2]]);
      n.subVectors(b, a).cross(m.subVectors(c, a)).normalize();
      if (n.dot(m.copy(a).add(b).add(c)) < 0) { var s = b.clone(); b.copy(c); c.copy(s); n.negate(); }
      P.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); N.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);
    });
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    return (TAPER[k] = g);
  }

  var tm = new THREE.Matrix4(), tq = new THREE.Quaternion(), te = new THREE.Euler(), ts = new V3(), tp = new V3(), nm = new THREE.Matrix3();
  var cv = new V3(), cn = new V3();
  var PLAIN = false;   // drawing the body for a figure seen from far off: fewer sides, and nothing that would not show
  function Model() { this.p = []; this.n = []; this.c = []; this.a = []; }
  Model.prototype.put = function (geo, col, x, y, z, sx, sy, sz, rx, ry, rz, part) {
    tm.compose(tp.set(x, y, z), tq.setFromEuler(te.set(rx || 0, ry || 0, rz || 0, 'YXZ')), ts.set(sx, sy, sz));
    nm.getNormalMatrix(tm);
    // colours are written as seen (sRGB) and stored linear, so a navy coat renders navy, not slate
    var P = geo.attributes.position.array, N = geo.attributes.normal.array, c = (col instanceof THREE.Color ? col.clone() : new THREE.Color(col)).convertSRGBToLinear();
    for (var i = 0; i < P.length; i += 3) {
      cv.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(tm); cn.set(N[i], N[i + 1], N[i + 2]).applyMatrix3(nm).normalize();
      this.p.push(cv.x, cv.y, cv.z); this.n.push(cn.x, cn.y, cn.z); this.c.push(c.r, c.g, c.b); this.a.push(part || 0);
    }
    return this;
  };
  // box: centre and size; cyl: centre, diameter, height (along y before rotation)
  Model.prototype.box = function (col, x, y, z, sx, sy, sz, rx, ry, rz, part) { if (PLAIN && Math.max(sx, sy, sz) < 0.15) return this; return this.put(BOX, col, x, y, z, sx, sy, sz, rx, ry, rz, part); };
  Model.prototype.cyl = function (col, x, y, z, d, h, seg, rx, ry, rz, part, d2) { if (PLAIN) { if (h < 0.15) return this; seg = 3; } return this.put(cylGeo(seg || 8), col, x, y, z, d, h, d2 || d, rx, ry, rz, part); };
  Model.prototype.taper = function (col, x, y, z, tw, td, bw, bd, h, rx, ry, rz, part) { return this.put(taperGeo(tw / 2, td / 2, bw / 2, bd / 2), col, x, y, z, 1, h, 1, rx, ry, rz, part); };
  Model.prototype.ball = function (col, x, y, z, d, part, sy, sz) { return this.put(ICO, col, x, y, z, d, d * (sy || 1), d * (sz || 1), 0, 0, 0, part); };
  // frustum: a round drum or cone from its foot at y up, the diameters below and above
  Model.prototype.frustum = function (col, x, y, z, d0, d1, h, seg, part) {
    var k = 'f' + [d0, d1, seg || 12].join(','), g = CYL[k] || (CYL[k] = new THREE.CylinderGeometry(d1 / 2, d0 / 2, 1, seg || 12, 1).toNonIndexed());
    return this.put(g, col, x, y + h / 2, z, 1, h, 1, 0, 0, 0, part);
  };
  Model.prototype.geo = function (g, col, part) { return this.put(g.index ? g.toNonIndexed() : g, col, 0, 0, 0, 1, 1, 1, 0, 0, 0, part); };
  // the finished geometry, its equal corners shared, so that the vertex shader works each out once
  Model.prototype.geometry = function (scale) {
    if (this.fill) this.fill(); var V = [], vv = this.v || [], turns = vv.some(function (q) { return q; }), s = scale || 1, seen = {}, ix = [], P = [], N = [], C = [], A = [], self = this;
    for (var i = 0; i < this.a.length; i++) {
      var j = i * 3, k = [this.p[j], this.p[j + 1], this.p[j + 2], this.n[j], this.n[j + 1], this.n[j + 2]].map(function (v) { return Math.round(v * 2000); }).join(',') + '|' + this.c[j].toFixed(3) + this.c[j + 1].toFixed(3) + this.c[j + 2].toFixed(3) + '|' + this.a[i];
      if (seen[k] == null) { seen[k] = A.length; for (var q = 0; q < 3; q++) { P.push(self.p[j + q] * s); N.push(self.n[j + q]); C.push(self.c[j + q]); } A.push(this.a[i]); if (turns) V.push(vv[i * 4], vv[i * 4 + 1], vv[i * 4 + 2], vv[i * 4 + 3]); }
      ix.push(seen[k]);
    }
    var g = new THREE.BufferGeometry();
    g.setIndex(ix);
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(A, 1));
    if (turns) g.setAttribute('aPiv', new THREE.Float32BufferAttribute(V, 4));
    g.computeBoundingSphere();
    return g;
  };

  // ---------- palette ----------
  var C = {
    skin: '#d8ae88', skin2: '#c99b74', boots: '#1d1a17', leather: '#4a3424', wood: '#4b3526', steel: '#9da3a8', brass: '#b08c3c',
    shinel: '#6f6a58', khaki: '#6b6848', yunker: '#66655f', officer: '#7a776d', navy: '#1b1f2b', red: '#a8261f', gold: '#c4a24a',
    black: '#161514', fur: '#2a2522', furGrey: '#5d5852', white: '#e6e1d4'
  };

  // ---------- people ----------
  // One body per kind of person, in nineteen rigid parts (BONE), standing straight in the model's own space; and
  // one table of poses for all of them (CLIPS), solved once at load and kept in a texture. The vertex shader looks
  // up each part's place in the pose, between two frames of a clip and between two clips, so a man walks, kneels,
  // works his bolt and falls, and goes from one to the next, at no cost to the page but eight numbers a figure.
  // The figure faces +z with y up, so its right hand is at -x.
  //
  // o: coat, len ('long' | 'mid' | 'short'), legs, hat, hatCol, band, rifle, skatka, belts, armband, boards, lampas,
  //    skirt, scarf, beard, moustache, notebook, cane, sabre
  var BONE = { pel: 0, tor: 1, head: 2, uaL: 3, uaR: 4, faL: 5, faR: 6, thL: 7, thR: 8, shL: 9, shR: 10, skF: 11, skB: 12, gun: 13, kitR: 14, kitL: 15, card: 16, loF: 17, loB: 18 }, NB = 19;
  var SHO = [0.2, 1.385, -0.005], ELB = 0.285, WRI = 0.265, HIP = [0.098, 0.91, 0], THI = 0.415, SHI = 0.41, ANK = 0.085, WAIST = 0.97, NECK = 1.465;
  // a rounded, tapering tube through elliptical rings [y, half-width, half-depth, centre z, centre x], from the
  // bottom up; arc: only this part of the way round, [from, to] in radians from +z
  Model.prototype.loft = function (col, rows, seg, part, arc) {
    if (PLAIN && rows.length > 3) rows = rows.filter(function (r, i) { return i === 0 || i === rows.length - 1 || i % 2 === (rows.length > 5 ? 0 : 1); });
    var n = PLAIN ? arc ? 3 : 5 : seg || 8, a0 = arc ? arc[0] : 0, a1 = arc ? arc[1] : Math.PI * 2, c = new THREE.Color(col).convertSRGBToLinear(), self = this;
    function pt(r, k) { var a = a0 + (a1 - a0) * k / n; return [(r[4] || 0) + Math.sin(a) * r[1], r[0], (r[3] || 0) + Math.cos(a) * r[2], a]; }
    function nrm(i, k) {   // the ring's outward normal, tilted by how fast the tube widens there
      var r = rows[i], u = rows[Math.min(rows.length - 1, i + 1)], d = rows[Math.max(0, i - 1)], p = pt(r, k), dy = (u[0] - d[0]) || 1e-4, a = p[3];
      var sx = Math.sin(a) / Math.max(0.01, r[1]), sz = Math.cos(a) / Math.max(0.01, r[2]), l = Math.hypot(sx, sz) || 1; sx /= l; sz /= l;
      var g = -((u[1] - d[1]) * Math.abs(Math.sin(a)) + (u[2] - d[2]) * Math.abs(Math.cos(a)) + ((u[3] || 0) - (d[3] || 0)) * Math.cos(a)) / dy, q = Math.hypot(sx, sz, g) || 1;
      return [sx / q, g / q, sz / q];
    }
    function v(i, k) { var p = pt(rows[i], k), m = nrm(i, k); self.p.push(p[0], p[1], p[2]); self.n.push(m[0], m[1], m[2]); self.c.push(c.r, c.g, c.b); self.a.push(part || 0); }
    for (var i = 0; i + 1 < rows.length; i++) for (var k = 0; k < n; k++) { v(i, k); v(i, k + 1); v(i + 1, k + 1); v(i, k); v(i + 1, k + 1); v(i + 1, k); }
    if (!arc) [[0, -1], [rows.length - 1, 1]].forEach(function (e) {   // closed at the ends
      var r = rows[e[0]]; if (r[1] < 0.012) return;
      for (var k = 0; k < n; k++) { var A = pt(r, k), B = pt(r, k + 1); [[r[4] || 0, r[0], r[3] || 0], e[1] > 0 ? A : B, e[1] > 0 ? B : A].forEach(function (q) { self.p.push(q[0], q[1], q[2]); self.n.push(0, e[1], 0); self.c.push(c.r, c.g, c.b); self.a.push(part || 0); }); }
    });
    return this;
  };
  function shade(col, k) { return new THREE.Color(col).multiplyScalar(k); }
  function person(o) {
    var m = new Model(), coat = o.coat, legs = o.legs || shade(coat, 0.82), boots = o.boots || C.boots, skin = o.skin || C.skin, B = BONE, dk = shade(coat, 0.84);
    // the trunk: from the hips to the collar, broader at the chest
    m.loft(coat, [[0.86, 0.15, 0.118], [0.95, 0.148, 0.112], [1.08, 0.168, 0.124, 0.004], [1.24, 0.196, 0.136, 0.008], [1.36, 0.196, 0.118], [1.42, 0.135, 0.09, -0.006], [1.465, 0.066, 0.066]], 10, B.tor);
    // the coat's skirts, a front and a back that open over the stride; a woman's skirt in two lengths, so that she can sit
    var lap = o.skirt ? 0.72 : 0.42, HF = [-Math.PI / 2 - lap, Math.PI / 2 + lap], HB = [Math.PI / 2 - lap, Math.PI * 1.5 + lap];
    if (o.skirt) {
      m.loft(o.skirt, [[0.50, 0.245, 0.205], [0.74, 0.205, 0.165], [0.97, 0.15, 0.115]], 7, B.skF, HF); m.loft(o.skirt, [[0.50, 0.24, 0.20], [0.74, 0.20, 0.16], [0.97, 0.148, 0.113]], 7, B.skB, HB);
      m.loft(o.skirt, [[0.13, 0.29, 0.25], [0.53, 0.24, 0.20]], 7, B.loF, HF); m.loft(o.skirt, [[0.13, 0.285, 0.245], [0.53, 0.235, 0.195]], 7, B.loB, HB);
      if (o.len === 'long') { m.loft(coat, [[0.46, 0.262, 0.222], [0.97, 0.16, 0.125]], 7, B.skF, HF); m.loft(coat, [[0.46, 0.258, 0.218], [0.97, 0.158, 0.123]], 7, B.skB, HB); }
      else { m.loft(coat, [[0.78, 0.212, 0.172], [0.97, 0.16, 0.125]], 7, B.skF, HF); m.loft(coat, [[0.78, 0.208, 0.168], [0.97, 0.158, 0.123]], 7, B.skB, HB); }
    } else {
      var foot = o.len === 'long' ? 0.40 : o.len === 'mid' ? 0.66 : 0.80, fl = o.len === 'long' ? 0.255 : o.len === 'mid' ? 0.212 : 0.178;
      m.loft(coat, [[foot, fl, fl * 0.80], [(foot + 0.97) / 2, (fl + 0.155) / 2 + 0.004, (fl * 0.80 + 0.118) / 2 + 0.004], [0.97, 0.155, 0.118]], 7, B.skF, HF);
      m.loft(dk, [[foot, fl * 0.985, fl * 0.79], [(foot + 0.97) / 2, (fl + 0.153) / 2, (fl * 0.79 + 0.116) / 2], [0.97, 0.153, 0.116]], 7, B.skB, HB);
    }
    if (o.belt !== false) { m.loft(o.beltCol || C.leather, [[0.945, 0.158, 0.122], [0.995, 0.160, 0.124]], 10, B.tor); m.box(C.brass, 0, 0.97, 0.127, 0.05, 0.045, 0.012, 0, 0, 0, B.tor); if (o.rifle) { m.box(shade(o.beltCol || C.leather, 0.9), 0.075, 0.955, 0.128, 0.075, 0.075, 0.045, 0, 0, 0, B.tor); m.box(shade(o.beltCol || C.leather, 0.9), -0.075, 0.955, 0.128, 0.075, 0.075, 0.045, 0, 0, 0, B.tor); } }
    if (o.sash) m.loft(o.sash, [[0.93, 0.160, 0.124], [1.01, 0.162, 0.126]], 10, B.tor);
    if (!o.collar) m.loft(shade(coat, 0.9), [[1.405, 0.105, 0.092, -0.004], [1.475, 0.088, 0.084, -0.004]], 8, B.tor);
    else m.loft(o.collar, [[1.36, 0.150, 0.112, -0.004], [1.43, 0.118, 0.104, -0.004], [1.48, 0.090, 0.088, -0.006]], 10, B.tor);
    if (o.buttons !== false && !o.skatka) for (var bt = 0; bt < 3; bt++) m.box(o.rifle || o.boards ? C.brass : C.black, 0.045, 1.06 + bt * 0.11, 0.137 + bt * 0.002, 0.022, 0.022, 0.012, 0, 0, 0, B.tor);
    // the greatcoat rolled and slung from the left shoulder to the right hip
    if (o.skatka) for (var sk = 0; sk < 14; sk++) { var a1 = sk / 14 * Math.PI * 2, a2 = (sk + 1) / 14 * Math.PI * 2, q1 = roll(a1), q2 = roll(a2); m.rod(o.skatka, q1, q2, 0.072, 6, B.tor); }
    if (o.belts) [1, -1].forEach(function (s) { m.rod(o.belts, [0.13 * s, 1.40, 0.10], [-0.13 * s, 1.0, 0.135], 0.045, 4, B.tor); m.rod(o.belts, [0.13 * s, 1.40, -0.09], [-0.13 * s, 1.0, -0.125], 0.045, 4, B.tor); });
    if (o.boards) [1, -1].forEach(function (s) { m.box(o.boards, 0.148 * s, 1.415, -0.005, 0.10, 0.018, 0.062, 0, 0, -0.42 * s, B.tor); });
    // the limbs, hanging straight; [1, left] [-1, right]
    [1, -1].forEach(function (s) {
      var ua = s > 0 ? B.uaL : B.uaR, fa = s > 0 ? B.faL : B.faR, th = s > 0 ? B.thL : B.thR, sh = s > 0 ? B.shL : B.shR, x = SHO[0] * s, ey = SHO[1] - ELB, wy = ey - WRI, hx = HIP[0] * s, ky = HIP[1] - THI;
      m.loft(coat, [[ey - 0.03, 0.048, 0.052, 0, x], [ey + 0.12, 0.058, 0.062, 0, x], [SHO[1] - 0.03, 0.070, 0.076, 0, x], [SHO[1] + 0.035, 0.058, 0.062, 0, x - 0.012 * s], [SHO[1] + 0.062, 0.02, 0.022, 0, x - 0.02 * s]], 7, ua);
      m.loft(coat, [[wy + 0.055, 0.047, 0.050, 0, x], [ey - 0.06, 0.052, 0.056, 0, x], [ey + 0.02, 0.050, 0.053, 0, x], [ey + 0.05, 0.03, 0.03, 0, x]], 7, fa);
      if (o.cuffs) m.loft(o.cuffs, [[wy + 0.05, 0.052, 0.055, 0, x], [wy + 0.10, 0.053, 0.056, 0, x]], 7, fa);
      m.loft(skin, [[wy - 0.055, 0.022, 0.030, 0.006, x], [wy - 0.01, 0.034, 0.044, 0.004, x], [wy + 0.06, 0.030, 0.034, 0, x]], 6, fa); m.box(skin, x - 0.028 * s, wy + 0.004, 0.036, 0.022, 0.056, 0.026, 0.35, 0, 0, fa);
      if (s > 0 && o.armband) m.loft(o.armband, [[ey + 0.095, 0.063, 0.067, 0, x], [ey + 0.175, 0.066, 0.071, 0, x]], 7, ua);
      m.loft(legs, [[ky - 0.03, 0.058, 0.064, 0, hx], [ky + 0.16, 0.074, 0.082, 0, hx], [HIP[1] + 0.02, 0.088, 0.098, 0, hx]], 7, th);
      if (o.lampas) m.box(o.lampas, hx + 0.074 * s, ky + 0.20, 0, 0.014, 0.34, 0.034, 0, 0, 0.05 * s, th);
      m.loft(boots, [[0.03, 0.044, 0.052, -0.01, hx], [0.16, 0.048, 0.054, -0.006, hx], [ky - 0.10, 0.062, 0.070, -0.004, hx], [ky + 0.0, 0.060, 0.064, 0, hx]], 7, sh); m.loft(legs, [[ky - 0.02, 0.060, 0.066, 0, hx], [ky + 0.045, 0.045, 0.05, 0, hx]], 7, sh);
      m.box(boots, hx, 0.045, 0.045, 0.090, 0.09, 0.20, 0, 0, 0, sh); m.box(boots, hx, 0.034, 0.158, 0.082, 0.068, 0.07, 0.12, 0, 0, sh); m.box(shade(boots, 0.6), hx, 0.008, 0.045, 0.094, 0.018, 0.26, 0, 0, 0, sh);
    });
    // head and face
    m.loft(skin, [[1.42, 0.05, 0.052, -0.006], [1.505, 0.050, 0.054, 0.0]], 7, B.head);
    m.loft(skin, [[1.495, 0.034, 0.045, 0.030], [1.525, 0.062, 0.076, 0.020], [1.575, 0.080, 0.096, 0.010], [1.63, 0.086, 0.103, 0.004], [1.685, 0.080, 0.098, 0.0], [1.725, 0.055, 0.068, 0.0], [1.742, 0.015, 0.02, 0.0]], 10, B.head);
    m.box(shade(skin, 0.93), 0, 1.602, 0.110, 0.026, 0.048, 0.030, -0.32, 0, 0, B.head);
    [1, -1].forEach(function (s) { m.box('#2a211b', 0.034 * s, 1.632, 0.098, 0.024, 0.013, 0.012, 0, 0.22 * s, 0, B.head); m.box(o.hair || '#4a3727', 0.034 * s, 1.652, 0.100, 0.036, 0.010, 0.012, 0, 0.22 * s, 0, B.head); m.box(shade(skin, 0.92), 0.088 * s, 1.612, -0.004, 0.016, 0.052, 0.032, 0, 0, 0, B.head); });
    m.box('#8a4f3d', 0, 1.553, 0.090, 0.044, 0.010, 0.014, 0, 0, 0, B.head);
    if (o.hat !== 'scarf') m.loft(o.hair || '#4a3727', [[1.53, 0.062, 0.05, -0.052], [1.60, 0.089, 0.080, -0.030], [1.68, 0.088, 0.100, -0.012], [1.735, 0.052, 0.066, -0.004]], 8, B.head);
    if (o.moustache) m.box(o.moustache, 0, 1.572, 0.098, 0.078, 0.018, 0.024, 0.1, 0, 0, B.head);
    if (o.beard) m.loft(o.beard, [[1.44, 0.022, 0.024, 0.075], [1.49, 0.056, 0.050, 0.052], [1.545, 0.076, 0.080, 0.026], [1.58, 0.084, 0.080, 0.012]], 9, B.head, [-1.9, 1.9]);
    if (o.spectacles) [1, -1].forEach(function (s) { m.cyl('#20201f', 0.035 * s, 1.632, 0.106, 0.040, 0.006, 8, Math.PI / 2, 0, 0, B.head); });
    hat(m, o, coat);
    if (o.scarfNeck) { m.loft(o.scarfNeck, [[1.41, 0.100, 0.098, 0], [1.48, 0.088, 0.090, 0.002]], 9, B.tor); m.box(o.scarfNeck, 0.045, 1.32, 0.137, 0.07, 0.20, 0.022, 0, 0, 0.1, B.tor); }
    // what is in the hands: the rifle along its own +y, its origin at the small of the stock; the rest hangs from the hands
    if (o.rifle) rifle(m, B.gun);
    if (o.sabre) { m.rod(C.steel, [0.17, 0.92, 0.02], [0.21, 0.16, -0.24], 0.026, 5, B.pel); m.box(C.brass, 0.165, 0.95, 0.03, 0.05, 0.07, 0.09, 0, 0, 0, B.pel); }
    var hy = SHO[1] - ELB - WRI;
    if (o.cane) m.rod(C.black, [-SHO[0], hy, 0.03], [-SHO[0], hy - 0.80, 0.10], 0.022, 5, B.kitR);
    if (o.notebook) { m.box('#efe9da', SHO[0], hy - 0.03, 0.075, 0.115, 0.015, 0.165, 0, 0, 0, B.kitL); m.box('#3b2a20', SHO[0], hy - 0.042, 0.075, 0.125, 0.010, 0.175, 0, 0, 0, B.kitL); m.rod('#c9a24a', [-SHO[0], hy - 0.02, 0.0], [-SHO[0] + 0.02, hy - 0.10, 0.05], 0.010, 4, B.kitR); }
    m.box(C.white, -SHO[0], hy - 0.10, 0.02, 0.11, 0.15, 0.010, 0, 0, 0, B.card);
    return m;
  }
  function roll(a) {   // the rolled coat's loop round the trunk
    var c = Math.cos(a), s = Math.sin(a); return [0.155 * c, 1.17 + 0.235 * c, 0.158 * s * (1 - 0.12 * Math.abs(c)) + 0.004];
  }
  Model.prototype.rod = function (col, a, b, d, seg, part) {   // a round bar from a to b
    var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 1e-4, q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), new V3(dx / L, dy / L, dz / L)), e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
    return this.cyl(col, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, d, L * 1.02, seg || 6, e.x, e.y, e.z, part);
  };
  function rifle(m, part) {   // the three-line rifle, bayonet fixed: 1.3 m of stock and barrel, 0.43 m of bayonet
    m.box(C.wood, 0, -0.24, -0.028, 0.042, 0.30, 0.105, -0.16, 0, 0, part); m.box(C.wood, 0, -0.04, -0.004, 0.036, 0.14, 0.050, 0, 0, 0, part); m.box(C.wood, 0, 0.36, 0.006, 0.040, 0.72, 0.046, 0, 0, 0, part);
    m.cyl('#2d3032', 0, 0.46, 0.036, 0.022, 0.92, 6, 0, 0, 0, part); m.box('#2d3032', 0, 0.06, 0.036, 0.034, 0.18, 0.036, 0, 0, 0, part); m.box('#2d3032', -0.032, 0.03, 0.036, 0.055, 0.016, 0.016, 0, 0, 0, part); m.box('#23211e', 0, 0.06, -0.04, 0.026, 0.10, 0.05, 0, 0, 0, part);
    m.cyl(C.steel, 0.014, 1.11, 0.036, 0.014, 0.43, 4, 0, 0, 0, part); m.box('#5a4632', 0, 0.22, -0.045, 0.008, 0.68, 0.012, 0.03, 0, 0, part);
  }
  function hat(m, o, coat) {
    var hc = o.hatCol || coat, B = BONE.head;
    switch (o.hat) {
      case 'furazhka':   // peaked cap
        m.loft(o.band || hc, [[1.672, 0.092, 0.108], [1.708, 0.093, 0.110]], 11, B); m.loft(hc, [[1.706, 0.094, 0.111], [1.742, 0.120, 0.138, 0.004], [1.762, 0.112, 0.130, 0.004], [1.768, 0.05, 0.06]], 11, B);
        m.box(C.black, 0, 1.672, 0.122, 0.125, 0.012, 0.070, 0.42, 0, 0, B); if (o.rifle || o.boards) m.box(C.brass, 0, 1.692, 0.112, 0.022, 0.026, 0.010, 0, 0, 0, B); break;
      case 'papakha':    // tall fur hat
        m.loft(hc, [[1.655, 0.108, 0.124], [1.70, 0.116, 0.132], [1.80, 0.112, 0.128], [1.845, 0.092, 0.106], [1.855, 0.04, 0.05]], 11, B); m.box(C.red, 0, 1.745, 0.131, 0.032, 0.032, 0.012, 0, 0, 0, B); break;
      case 'sailor':     // peakless cap with ribbons
        m.loft('#121214', [[1.672, 0.092, 0.108], [1.712, 0.094, 0.110]], 11, B); m.loft(hc, [[1.710, 0.096, 0.112], [1.738, 0.128, 0.142], [1.758, 0.122, 0.136], [1.764, 0.05, 0.06]], 11, B);
        m.box('#c9a24a', 0, 1.692, 0.110, 0.09, 0.012, 0.006, 0, 0, 0, B); [1, -1].forEach(function (s) { m.box('#121214', 0.024 * s, 1.60, -0.124, 0.026, 0.20, 0.006, 0.14, 0, 0.06 * s, B); }); break;
      case 'cap':        // workman's cap
        m.loft(hc, [[1.678, 0.094, 0.110], [1.716, 0.110, 0.126, 0.006], [1.748, 0.088, 0.104, 0.002], [1.756, 0.04, 0.05]], 10, B); m.box(shade(hc, 0.85), 0, 1.682, 0.122, 0.130, 0.014, 0.075, 0.32, 0, 0, B); break;
      case 'bowler':
        m.loft(hc, [[1.682, 0.135, 0.152], [1.692, 0.137, 0.154]], 14, B); m.loft(hc, [[1.690, 0.094, 0.110], [1.755, 0.094, 0.110], [1.795, 0.074, 0.088], [1.812, 0.03, 0.036]], 12, B); break;
      case 'fedora':
        m.loft(hc, [[1.680, 0.148, 0.166], [1.690, 0.150, 0.168]], 14, B); m.loft(o.band || C.black, [[1.688, 0.095, 0.111], [1.718, 0.094, 0.110]], 11, B); m.loft(hc, [[1.716, 0.095, 0.111], [1.785, 0.080, 0.098], [1.795, 0.05, 0.07]], 11, B); break;
      case 'scarf':      // headscarf, knotted under the chin
        m.loft(hc, [[1.47, 0.070, 0.072, -0.022], [1.54, 0.094, 0.094, -0.020], [1.64, 0.102, 0.114, -0.012], [1.72, 0.080, 0.092, -0.006], [1.752, 0.03, 0.036, -0.004]], 11, B, [0.72, Math.PI * 2 - 0.72]); m.loft(hc, [[1.665, 0.100, 0.112, -0.004], [1.72, 0.080, 0.092, -0.004], [1.752, 0.03, 0.036, -0.004]], 11, B); m.box(hc, 0, 1.488, 0.066, 0.05, 0.04, 0.035, 0, 0, 0, B); m.loft(hc, [[1.33, 0.02, 0.012, -0.128], [1.48, 0.085, 0.03, -0.09]], 6, B); break;
      case 'ladyhat':
        m.loft(hc, [[1.690, 0.200, 0.215], [1.702, 0.203, 0.218]], 14, B); m.loft(hc, [[1.700, 0.105, 0.120], [1.775, 0.092, 0.106], [1.785, 0.05, 0.06]], 11, B); m.box(o.band || C.white, 0.095, 1.79, -0.02, 0.022, 0.13, 0.10, 0, 0, -0.42, B); break;
      case 'fur':        // peasant's fur hat
        m.loft(hc, [[1.645, 0.112, 0.128], [1.70, 0.124, 0.140], [1.765, 0.106, 0.122], [1.785, 0.05, 0.06]], 10, B); break;
      case 'kerchief':   // a nursing sister's white kerchief
        m.loft(hc, [[1.44, 0.10, 0.075, -0.045], [1.56, 0.105, 0.105, -0.02], [1.66, 0.100, 0.115, -0.006], [1.74, 0.06, 0.075, -0.004]], 11, B, [0.75, Math.PI * 2 - 0.75]); m.loft(hc, [[1.665, 0.099, 0.113, -0.002], [1.725, 0.076, 0.09, -0.004], [1.752, 0.03, 0.036, -0.004]], 11, B); break;
    }
  }

  // ---------- the poses ----------
  // A pose says where the trunk is and where the hands and feet go; two-bone inverse kinematics bends the elbows and
  // knees to reach them. Lengths in metres; angles in radians, about x (forward is +), y (to the left is +) and z.
  //   pel [x, y, z, rx, ry, rz]: the hips, from where they are standing; tor, hd [rx, ry, rz]
  //   hL, hR: the hands, in the trunk's space ('t') or the ground's ('r'); eL, eR: which way the elbows point
  //   fL, fR: the ankles, from the ground ('r') or the hips ('p'); kL, kR: which way the knees point; toe: turned out
  //   gun {p, d, u, on}: the rifle's grip, where its muzzle points, and its top; or none. card, kit: seen or not
  function P0() {
    return { pel: [0, 0, 0, 0, 0, 0], tor: [0, 0, 0], hd: [0, 0, 0], hL: [0.255, 0.845, 0.035, 't'], hR: [-0.255, 0.845, 0.035, 't'], eL: [0.35, -0.1, -1], eR: [-0.35, -0.1, -1],
      fL: [0.105, ANK, 0.0, 'r'], fR: [-0.105, ANK, 0.0, 'r'], kL: [0.1, 0, 1], kR: [-0.1, 0, 1], toe: 0.16, gun: null, card: false, kit: true, sk: 1 };
  }
  var TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos;
  function sm(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function mix(a, b, k) { return typeof a === 'number' ? a + (b - a) * k : a.map(function (v, i) { return typeof v === 'number' ? v + (b[i] - v) * k : v; }); }
  function tween(A, B, k) {   // between two whole poses
    var o = {}; Object.keys(A).forEach(function (n) {
      if (n === 'gun') { o.gun = A.gun && B.gun && A.gun.on === B.gun.on ? { p: mix(A.gun.p, B.gun.p, k), d: mix(A.gun.d, B.gun.d, k), u: mix(A.gun.u, B.gun.u, k), on: A.gun.on } : k < 0.5 ? A.gun : B.gun; }
      else if (Array.isArray(A[n])) o[n] = A[n][3] === B[n][3] || typeof A[n][3] !== 'string' ? mix(A[n], B[n], k) : k < 0.5 ? A[n] : B[n];
      else o[n] = typeof A[n] === 'number' ? mix(A[n], B[n], k) : k < 0.5 ? A[n] : B[n];
    }); return o;
  }
  function hold(f, a, b, c, d) { return sm(a, b, f) * (1 - sm(c, d, f)); }   // up from a to b, held, down from c to d
  function flip(p) {   // the same movement, left for right (of one with no rifle)
    function x(v) { var o = v.slice(); o[0] = -o[0]; return o; }
    function r(v) { return [v[0], -v[1], -v[2]]; }
    return { pel: [-p.pel[0], p.pel[1], p.pel[2], p.pel[3], -p.pel[4], -p.pel[5]], tor: r(p.tor), hd: r(p.hd), hL: x(p.hR), hR: x(p.hL), eL: x(p.eR), eR: x(p.eL), fL: x(p.fR), fR: x(p.fL), kL: x(p.kR), kR: x(p.kL), toe: p.toe, gun: null, card: false, kit: false, sk: p.sk };
  }
  function keyed(keys, f) {   // [[time, pose]...]
    for (var i = 1; i < keys.length; i++) if (f <= keys[i][0]) return tween(keys[i - 1][1], keys[i][1], sm(keys[i - 1][0], keys[i][0], f));
    return keys[keys.length - 1][1];
  }
  function pose(fn) { var p = P0(); fn(p); return p; }
  // carrying the rifle
  var SLUNG = { p: [-0.165, 1.02, -0.165], d: [0.05, 1, -0.10], u: [0.2, 0, -1], on: 't' }, ORDER = { p: [-0.29, 0.40, 0.12], d: [0.02, 1, 0.03], u: [0, 0, 1], on: 'r' },
    SLOPE = { p: [0.150, 1.28, 0.105], d: [-0.03, 0.80, -0.60], u: [0, 0.6, 0.8], on: 't' }, TRAIL = { p: [-0.29, 0.86, 0.10], d: [0.0, 0.16, 1], u: [0, 1, 0], on: 't' },
    HELD = { p: [-0.45, 1.14, 0.44], d: [1, 0.0, 0.0], u: [0, 1, 0], on: 't' };   // held out across both hands
  function slung(p) { p.gun = SLUNG; p.hR = [-0.150, 1.20, 0.150, 't']; p.eR = [-0.8, -0.8, -0.2]; }
  function order(p) { p.gun = ORDER; p.hR = [-0.285, 0.98, 0.135, 'r']; p.eR = [-0.6, -0.2, -0.9]; }
  function breathe(p, f, k) { p.tor[0] += 0.018 * sin(f * TAU * 2) * (k || 1); p.pel[1] += 0.004 * sin(f * TAU * 2); }
  function shift(p, f, a) { var s = sin(f * TAU); p.pel[0] += a * s; p.pel[5] += -a * 0.9 * s; p.tor[2] += a * 0.8 * s; p.pel[1] -= Math.abs(a * s) * 0.25; }   // the weight from one foot to the other
  function look(p, f, a, off) { p.hd[1] += a * (0.65 * sin(f * TAU + (off || 0)) + 0.35 * sin(f * TAU * 2 + 1.3)); p.hd[0] += 0.05 * sin(f * TAU + 2); }
  // a stride: st, the share of the cycle a foot is on the ground; s, its length on the ground; lift, how high it swings
  function stride(p, f, st, s, lift, drop) {
    function foot(q) {
      q = q - Math.floor(q);
      if (q < st) { var k = q / st; return [s * (0.5 - k), ANK + 0.055 * sm(0.72, 1, k) + 0.02 * (1 - sm(0, 0.15, k))]; }
      var j = (q - st) / (1 - st); return [s * (-0.5 + sm(0, 1, j)), ANK + 0.055 * (1 - j) + 0.02 * j + lift * sin(Math.PI * Math.pow(j, 0.8))];
    }
    var L = foot(f), R = foot(f + 0.5); p.fL = [0.085, L[1], L[0], 'r']; p.fR = [-0.085, R[1], R[0], 'r'];
    p.pel[1] -= drop - 0.018 * cos((f - st * 0.5) * 2 * TAU); p.pel[0] += 0.018 * sin((f + 0.02) * TAU); p.pel[4] += -0.10 * s * cos(f * TAU); p.tor[1] += 0.17 * s * cos(f * TAU);
  }
  function swing(p, f, a, only) {   // the arms against the legs
    var c = cos(f * TAU); if (only !== 'R') p.hL = [0.262, 0.855 + 0.03 * Math.abs(c), 0.045 - a * c, 't']; if (only !== 'L') p.hR = [-0.262, 0.855 + 0.03 * Math.abs(c), 0.045 + a * c, 't'];
  }
  function aimAt(p) {
    p.tor = [0.05, -0.62, 0]; p.hd = [0.10, 0.60, 0.20]; p.gun = { p: [-0.075, 1.405, 0.315], d: [0.0, 0.0, 1], u: [0, 1, 0], on: 'r' }; p.hR = [-0.080, 1.385, 0.300, 'r']; p.hL = [-0.045, 1.375, 0.690, 'r']; p.eR = [-1, -0.45, -0.2]; p.eL = [0.35, -1, 0.1];
    p.fL = [0.10, ANK, 0.20, 'r']; p.fR = [-0.13, ANK, -0.20, 'r']; p.toe = 0.25; p.pel[1] = -0.035;
  }
  function kneelAt(p) {
    aimAt(p); p.pel = [0, -0.415, -0.02, 0, 0, 0]; p.fL = [0.10, ANK, 0.33, 'r']; p.fR = [-0.12, 0.125, -0.42, 'r']; p.kR = [-0.1, -1, 0.35]; p.kL = [0.05, 0.5, 1];
    ['gun', 'hL', 'hR'].forEach(function (n) { if (n === 'gun') p.gun = { p: [p.gun.p[0], p.gun.p[1] - 0.415, p.gun.p[2]], d: p.gun.d, u: p.gun.u, on: 'r' }; else p[n] = [p[n][0], p[n][1] - 0.415, p[n][2], 'r']; });
  }
  function shoot(set, f) {   // the kick of the shot, then the bolt: up, back, forward, down
    var p = pose(set), k = Math.exp(-f * 16) * sm(0, 0.02, f + 0.02), g = p.gun, y = g.p[1];
    p.tor[0] -= 0.13 * k; p.gun = { p: [g.p[0], y + 0.02 * k, g.p[2] - 0.075 * k], d: g.d, u: g.u, on: 'r' };
    var w = sm(0.24, 0.34, f) * (1 - sm(0.80, 0.92, f)), back = sm(0.42, 0.52, f) * (1 - sm(0.60, 0.72, f)), up = sm(0.36, 0.42, f) * (1 - sm(0.72, 0.80, f));
    p.gun.d = [0.0, g.d[1] + 0.10 * k - 0.14 * w, g.d[2]]; p.gun.p[1] -= 0.05 * w; p.hL = [p.hL[0], p.hL[1] - 0.12 * w + 0.03 * k, p.hL[2] - 0.05 * k, 'r'];
    p.hR = [p.hR[0] - 0.055 * w, p.hR[1] + (0.02 + 0.05 * up) * w - 0.05 * w, p.hR[2] + (0.055 - 0.13 * back) * w - 0.075 * k, 'r']; p.hd = [p.hd[0] + 0.10 * w, p.hd[1], p.hd[2] * (1 - w)];
    return p;
  }
  // other ways to fire: crouched, feet apart; up at a window; lying ("who lay behind barricades of barrels, boxes and tin sheets")
  function crouchAt(p) {
    aimAt(p); p.pel = [0, -0.17, -0.03, 0.06, 0, 0]; p.fL = [0.13, ANK, 0.32, 'r']; p.fR = [-0.16, ANK, -0.30, 'r']; p.kL = [0.25, 0, 1]; p.kR = [-0.35, 0, 1];
    p.gun = { p: [p.gun.p[0], p.gun.p[1] - 0.17, p.gun.p[2] + 0.04], d: p.gun.d, u: p.gun.u, on: 'r' }; p.hL = [p.hL[0], p.hL[1] - 0.17, p.hL[2] + 0.04, 'r']; p.hR = [p.hR[0], p.hR[1] - 0.17, p.hR[2] + 0.04, 'r'];
  }
  function raised(set, a) {   // the same, aimed a radians higher: rifle, hands and head turned up about the shoulder
    return function (p) {
      set(p); var y0 = p.gun.p[1], c = cos(a), n = sin(a); function up(v) { return [v[0], y0 + (v[1] - y0) * c + v[2] * n, v[2] * c - (v[1] - y0) * n].concat(v.slice(3)); }
      p.gun = { p: up(p.gun.p), d: [0, n, c], u: [0, c, -n], on: 'r' }; p.hL = up(p.hL); p.hR = up(p.hR); p.tor[0] -= a * 0.45; p.hd[0] -= a * 0.45;
    };
  }
  function lieAt(p) {
    p.pel = [0, -0.80, -0.62, 1.40, 0.10, 0]; p.tor = [-0.24, 0, 0]; p.hd = [-0.92, 0, 0.12]; p.fL = [0.26, 0.12, 0, 'p']; p.fR = [-0.22, 0.10, 0, 'p']; p.kL = [0.6, 0, 1]; p.kR = [-0.6, 0, 1]; p.toe = 0.9; p.kit = false; p.sk = 0.15;
    p.gun = { p: [-0.075, 0.30, 0.42], d: [0, 0.02, 1], u: [0, 1, 0], on: 'r' }; p.hR = [-0.085, 0.275, 0.40, 'r']; p.hL = [0.0, 0.255, 0.72, 'r']; p.eR = [-1, -0.7, 0]; p.eL = [0.9, -0.8, 0];
  }
  function atWaist(p) { p.gun = { p: [-0.10, 1.07, 0.23], d: [0.38, 0.42, 0.82], u: [-0.2, 0.85, -0.45], on: 't' }; p.hL = [0.075, 1.225, 0.465, 't']; p.hR = [-0.11, 1.06, 0.215, 't']; p.eR = [-0.9, -0.5, -0.5]; p.eL = [0.9, -0.8, 0]; }
  function loads(set, f) {   // a clip of cartridges from the pouch, pressed in, the bolt home: the rifle down from the shoulder, and up again
    var A = pose(set), low = f < 0.0001 ? A : pose(function (p) {
      set(p); var lying = p.pel[3] > 1, q = hold(f, 0.20, 0.30, 0.38, 0.48), r = hold(f, 0.50, 0.58, 0.62, 0.70);
      if (lying) { p.gun = { p: [-0.10, 0.17, 0.34], d: [0.20, 0.10, 1], u: [0, 1, 0], on: 'r' }; p.hd = [-0.55, -0.1, 0.1]; p.hR = mix([-0.12, 0.17, 0.33, 'r'], [-0.24, 0.10, 0.02, 'r'], q); p.hR = mix(p.hR, [-0.13, 0.26, 0.38, 'r'], r); return; }
      atWaist(p); p.tor = [0.16, -0.25, 0]; p.hd = [0.40, 0.10, 0]; p.hR = mix(p.hR, [-0.13, 0.96, 0.150, 't'], q); p.hR = mix(p.hR, [-0.07, 1.20, 0.30, 't'], r);
    }), w = hold(f, 0, 0.16, 0.80, 1), o = tween(A, low, w);
    if (A.gun.on !== low.gun.on) {   // from the ground's space to the trunk's: carried over half-way
      o.gun = w < 0.5 ? { p: mix(A.gun.p, [A.gun.p[0] - 0.02, A.gun.p[1] - 0.20, A.gun.p[2] - 0.03], w * 2), d: mix(A.gun.d, [0.25, 0.30, 0.9], w * 2), u: A.gun.u, on: 'r' } : low.gun;
      if (w < 0.5) { o.hL = mix(A.hL, [A.hL[0] + 0.06, A.hL[1] - 0.10, A.hL[2] - 0.10, 'r'], w * 2); o.hR = mix(A.hR, [A.hR[0] - 0.02, A.hR[1] - 0.20, A.hR[2] - 0.03, 'r'], w * 2); } else { o.hL = low.hL; o.hR = low.hR; }
    }
    return o;
  }
  function ducks(set, f) {   // down behind what there is, the head between the shoulders, and up again
    var A = pose(set), w = hold(f, 0, 0.16, 0.62, 1), D = pose(function (p) {
      set(p); if (p.pel[3] > 1) { p.hd = [-0.15, 0.5, 0]; p.tor = [0.02, 0, 0]; p.gun = { p: [-0.12, 0.14, 0.36], d: [0.15, 0.03, 1], u: [0, 1, 0], on: 'r' }; p.hR = [-0.13, 0.13, 0.34, 'r']; p.hL = [0.06, 0.13, 0.62, 'r']; return; }
      p.pel = [0, -0.50, -0.10, 0.25, 0, 0]; p.tor = [0.62, -0.15, 0]; p.hd = [0.35, 0.1, 0]; p.gun = { p: [-0.13, 0.62, 0.34], d: [0.30, 0.55, 0.78], u: [0, 0.8, -0.6], on: 'r' }; p.hR = [-0.14, 0.61, 0.32, 'r']; p.hL = [0.04, 0.80, 0.52, 'r']; p.eR = [-1, -0.3, -0.4]; p.eL = [1, -0.4, 0];
    }); return tween(A, D, w);
  }
  function charging(p, f) {
    stride(p, f, 0.36, 0.92, 0.30, 0.055); p.pel[3] = 0.10; p.tor[0] = 0.30; p.hd = [-0.22, -p.tor[1] * 0.7, 0]; p.pel[1] += 0.045 * Math.abs(sin((f + 0.1) * TAU));
    var b = 0.02 * sin(f * 2 * TAU); p.gun = { p: [-0.155, 1.06 + b, 0.20], d: [0.16, 0.30, 0.94], u: [0, 0.94, -0.30], on: 't' }; p.hR = [-0.160, 1.045 + b, 0.185, 't']; p.hL = [-0.055, 1.185 + b, 0.555, 't']; p.eR = [-0.8, -0.2, -1]; p.eL = [0.8, -0.8, 0];
  }
  function lying(p) {   // on the back, the head away from the feet's side
    p.pel = [0, -0.775, -0.30, -1.50, 0, 0]; p.tor = [-0.03, 0, 0]; p.hd = [-0.12, 0.5, 0]; p.fL = [0.17, 0.115, 0.03, 'p']; p.fR = [-0.14, 0.33, 0.20, 'p']; p.kR = [-0.35, 0, 1]; p.kL = [0.7, 0, 0.7]; p.toe = 0.7;
    p.hL = [0.62, 1.30, -0.05, 't']; p.hR = [-0.50, 1.02, -0.06, 't']; p.eL = [0.3, -1, 0]; p.eR = [-0.3, -1, 0]; p.gun = { p: [-0.72, 0.035, -0.55], d: [0.25, 0, 0.97], u: [1, 0.1, 0], on: 'r' }; p.kit = false; p.sk = 0.25;
  }
  function facedown(p) {
    p.pel = [0, -0.795, 0.42, 1.52, 0, 0.05]; p.tor = [0.05, 0.05, 0]; p.hd = [0.0, 1.0, 0]; p.fL = [0.16, 0.10, 0.0, 'p']; p.fR = [-0.10, 0.13, -0.05, 'p']; p.kL = [0.3, 0, 1]; p.kR = [-0.3, 0, 1]; p.toe = 0.5;
    p.hL = [0.36, 1.62, 0.02, 't']; p.hR = [-0.40, 1.25, 0.04, 't']; p.eL = [1, -0.2, -0.1]; p.eR = [-1, -0.4, -0.1]; p.gun = { p: [-0.55, 0.035, 1.05], d: [-0.35, 0, 0.94], u: [1, 0.1, 0], on: 'r' }; p.kit = false; p.sk = 0.15;
  }
  function curled(p) {   // on the right side, the knees drawn up
    lying(p); p.pel = [0.05, -0.755, 0.02, 0.06, 0.25, 1.50]; p.tor = [0.42, 0.05, 0]; p.hd = [0.38, 0, 0.12]; p.fL = [0.10, 0.52, 0.12, 'p']; p.fR = [-0.09, 0.44, 0.24, 'p']; p.kL = p.kR = [0, 0.3, 1]; p.hL = [0.02, 1.16, 0.30, 't']; p.hR = [-0.14, 1.30, 0.36, 't']; p.eL = [0.8, -0.8, 0.3]; p.eR = [-0.4, -1, 0.4];
    p.gun = { p: [-0.20, 0.035, 0.72], d: [0.96, 0, 0.25], u: [0, 0.1, 1], on: 'r' };
  }
  function sprawled(p) {   // shot running: flat on the face, an arm out ahead, a leg drawn up
    facedown(p); p.pel = [0.04, -0.795, 0.50, 1.55, 0.25, -0.06]; p.hd = [0, -1.0, 0]; p.hR = [-0.24, 1.86, 0.02, 't']; p.hL = [0.42, 1.12, 0.02, 't']; p.eR = [-1, 0.2, 0]; p.eL = [1, -0.6, 0]; p.fL = [0.40, 0.34, 0.02, 'p']; p.fR = [-0.14, 0.09, 0, 'p']; p.kL = [1, 0, 0.3]; p.gun = { p: [-0.35, 0.035, 1.75], d: [-0.8, 0, 0.6], u: [1, 0.1, 0], on: 'r' };
  }
  function onSide(p) {   // on the left side, stretched out, an arm under the head
    curled(p); p.pel = [-0.05, -0.755, 0.05, 0.10, -0.35, -1.50]; p.tor = [0.12, 0, -0.06]; p.hd = [0.10, 0, 0.10]; p.fL = [0.09, 0.13, 0.06, 'p']; p.fR = [-0.10, 0.30, 0.16, 'p']; p.hL = [0.18, 1.88, 0.08, 't']; p.hR = [-0.06, 1.08, 0.27, 't']; p.eL = [0.6, 0.2, 1]; p.eR = [-0.8, -0.8, 0.2]; p.gun = { p: [0.30, 0.035, 0.85], d: [-0.7, 0, 0.7], u: [0.1, 0.1, 1], on: 'r' };
  }
  function spread(p) {   // on the back, the arms flung wide, one leg under the other
    lying(p); p.pel = [0, -0.775, -0.34, -1.52, 0.2, 0.06]; p.hd = [-0.08, -0.6, 0]; p.hL = [0.66, 1.46, -0.06, 't']; p.hR = [-0.64, 1.60, -0.06, 't']; p.fL = [0.24, 0.10, 0.02, 'p']; p.fR = [0.02, 0.16, 0.08, 'p']; p.kR = [-0.6, 0, 1]; p.gun = { p: [0.62, 0.035, -1.10], d: [0.9, 0, 0.3], u: [0, 0.1, 1], on: 'r' };
  }
  function flat(p) { facedown(p); p.hd = [0.05, 0.3, 0]; p.hL = [0.13, 1.66, 0.02, 't']; p.hR = [-0.12, 1.68, 0.03, 't']; p.eL = [1, 0.4, 0]; p.eR = [-1, 0.4, 0]; p.fL = [0.10, 0.11, 0, 'p']; p.fR = [-0.09, 0.12, 0, 'p']; }   // the arms over the head
  function falls(end, fwd) {   // shot: a start, the knees go, and down
    var hit = pose(function (p) { order(p); p.gun = null; p.tor = [fwd ? 0.35 : -0.30, 0.25, 0.1]; p.hd = [fwd ? 0.4 : -0.35, 0, 0]; p.pel = [0.02, -0.10, fwd ? 0.05 : -0.06, 0, 0.1, 0]; p.hL = [0.42, 1.25, 0.12, 't']; p.hR = [-0.10, 1.18, 0.20, 't']; p.eR = [-1, -0.5, 0]; p.fL = [0.13, ANK, 0.12, 'r']; });
    var knees = pose(function (p) { p.tor = [fwd ? 0.5 : -0.45, 0.1, 0]; p.hd = [fwd ? 0.4 : -0.3, 0.2, 0]; p.pel = [0, -0.52, fwd ? 0.12 : -0.14, fwd ? 0.35 : -0.35, 0, 0]; p.fL = [0.14, ANK, 0.05, 'r']; p.fR = [-0.12, 0.12, fwd ? -0.30 : 0.0, 'r']; p.hL = [0.50, 1.05, 0.2, 't']; p.hR = [-0.35, 1.0, 0.25, 't']; p.sk = 0.5; });
    var up = pose(function (p) { order(p); }), e = pose(end);
    return function (f) { var q = f < 0.18 ? tween(up, hit, sm(0, 0.18, f)) : f < 0.52 ? tween(hit, knees, sm(0.18, 0.52, f)) : tween(knees, e, Math.pow((f - 0.52) / 0.48, 1.6)); q.gun = null; q.kit = false; if (f > 0.30) q.gun = f > 0.85 ? e.gun : { p: mix([-0.4, 0.75, 0.2], e.gun.p, sm(0.30, 0.85, f)), d: mix([0, 1, 0.1], e.gun.d, sm(0.30, 0.85, f)), u: e.gun.u, on: 'r' }; return q; };
  }
  function sitting(p, f) {
    p.pel = [0, -0.44, -0.02, 0, 0, 0]; p.tor[0] += -0.04; p.fL = [0.13, ANK, 0.40, 'r']; p.fR = [-0.13, ANK, 0.40, 'r']; p.kL = [0.12, 1, 0.6]; p.kR = [-0.12, 1, 0.6]; p.hL = [0.155, 0.985, 0.335, 't']; p.hR = [-0.155, 0.985, 0.335, 't']; p.eL = [0.9, -0.5, -0.5]; p.eR = [-0.9, -0.5, -0.5]; p.kit = false;
    if (f != null) { breathe(p, f, 0.8); }
  }
  function laughs(p, f) { var q = Math.abs(sin(f * TAU * 2)); p.tor[0] = -0.26 - 0.05 * q; p.hd[0] = -0.30 - 0.10 * q; p.hL = [0.06, 1.09, 0.185, 't']; p.hR = [-0.05, 1.06, 0.185, 't']; p.eL = [1, -0.6, -0.1]; p.eR = [-1, -0.6, -0.1]; p.pel[1] -= 0.012 * q; p.kit = false; }
  function staff(p) { p.hR = [-0.30, 1.20, 0.17, 't']; p.eR = [-0.5, -1, -0.2]; p.kit = false; }

  // name: [frames, seconds for one turn (0: one turn a stride), once (it stops on its last frame), the pose at f in 0..1]
  var CLIPS = {
    // standing about, unarmed
    standA: [12, 7, 0, function (f) { return pose(function (p) { breathe(p, f); shift(p, f, 0.030); look(p, f, 0.5); p.fL[2] = 0.05; p.toe = 0.3; }); }],
    standB: [12, 9, 0, function (f) { return pose(function (p) { breathe(p, f); shift(p, f, 0.018); look(p, f, 0.35, 2); p.hL = [0.10, 1.03, 0.205, 't']; p.hR = [-0.08, 1.05, 0.195, 't']; p.eL = [1, -0.7, -0.2]; p.eR = [-1, -0.7, -0.2]; p.kit = false; }); }],   // hands in the sleeves, for the cold
    standC: [12, 8, 0, function (f) { return pose(function (p) { breathe(p, f); shift(p, f, 0.026); look(p, f, 0.45, 4); p.hL = [0.09, 0.93, -0.165, 't']; p.hR = [-0.07, 0.95, -0.165, 't']; p.eL = [1, 0, -0.7]; p.eR = [-1, 0, -0.7]; p.kit = false; }); }],   // behind the back
    // stamping the cold out of the feet, beating the arms
    cold: [16, 5, 0, function (f) { return pose(function (p) { var a = Math.max(0, sin(f * TAU * 3)), b = Math.max(0, -sin(f * TAU * 3)); p.fL = [0.105, ANK + 0.10 * a, 0.02, 'r']; p.fR = [-0.105, ANK + 0.10 * b, 0.02, 'r']; p.pel[1] -= 0.02; p.hL = [0.08, 1.15, 0.20, 't']; p.hR = [-0.08, 1.13, 0.21, 't']; p.eL = [1, -0.7, 0]; p.eR = [-1, -0.7, 0]; look(p, f, 0.35); p.tor[0] = 0.08; p.kit = false; }); }],
    // arguing: "debating, arguing, haranguing"
    talkA: [20, 5.5, 0, function (f) { return pose(function (p) { breathe(p, f); shift(p, f, 0.02); var a = 0.5 + 0.5 * sin(f * TAU * 3), g = sm(0.05, 0.2, f) * (1 - sm(0.75, 0.95, f)); p.tor[0] += 0.08 * g; p.tor[1] = 0.12 * sin(f * TAU); p.hR = mix([-0.255, 0.86, 0.05, 't'], [-0.24 - 0.10 * a, 1.20 + 0.10 * a, 0.40, 't'], g); p.eR = [-0.8, -0.8, -0.3]; p.hd[1] = 0.25 * sin(f * TAU + 1); p.hd[0] = 0.06 * sin(f * TAU * 3); p.kit = false; }); }],
    talkB: [20, 6.5, 0, function (f) { return pose(function (p) { breathe(p, f); shift(p, f, 0.022); var a = sin(f * TAU * 2), g = sm(0.1, 0.25, f) * (1 - sm(0.7, 0.9, f)); p.hR = mix([-0.255, 0.86, 0.05, 't'], [-0.34, 1.10 + 0.05 * a, 0.30, 't'], g); p.hL = mix([0.255, 0.86, 0.05, 't'], [0.34, 1.10 + 0.05 * a, 0.30, 't'], g); p.eL = [0.6, -1, -0.4]; p.eR = [-0.6, -1, -0.4]; p.hd = [0.05, 0.3 * sin(f * TAU + 3), 0.10 * a * g]; p.kit = false; }); }],
    note: [16, 4, 0, function (f) { return pose(function (p) { breathe(p, f); p.hd = [0.34 - 0.36 * sm(0.62, 0.72, f) * (1 - sm(0.92, 1, f)), 0.05, 0]; p.hL = [0.075, 1.105, 0.255, 't']; p.hR = [-0.015 + 0.035 * sin(f * TAU * 4), 1.165, 0.265 - 0.012 * sin(f * TAU * 8), 't']; p.eL = [0.9, -0.9, -0.2]; p.eR = [-0.9, -0.8, -0.2]; }); }],   // Reed at his notebook
    // standing about, armed
    orderA: [12, 8, 0, function (f) { return pose(function (p) { order(p); breathe(p, f); shift(p, f, 0.016); look(p, f, 0.45); }); }],
    slungA: [12, 7, 0, function (f) { return pose(function (p) { slung(p); breathe(p, f); shift(p, f, 0.028); look(p, f, 0.5, 1); p.fR[2] = 0.05; p.toe = 0.28; }); }],
    slungB: [12, 9, 0, function (f) { return pose(function (p) { slung(p); breathe(p, f); shift(p, f, 0.02); look(p, f, 0.4, 3); p.hL = [0.02, 1.12, 0.21, 't']; p.eL = [1, -0.6, -0.1]; }); }],
    coldR: [16, 5, 0, function (f) { return pose(function (p) { slung(p); var a = Math.max(0, sin(f * TAU * 3)), b = Math.max(0, -sin(f * TAU * 3)); p.fL = [0.105, ANK + 0.09 * a, 0.02, 'r']; p.fR = [-0.105, ANK + 0.09 * b, 0.02, 'r']; p.pel[1] -= 0.02; look(p, f, 0.4); p.tor[0] = 0.06; p.hL = [0.06, 1.12, 0.20, 't']; p.eL = [1, -0.6, 0]; }); }],
    ready: [12, 6, 0, function (f) { return pose(function (p) { breathe(p, f); look(p, f, 0.55, 2); p.tor = [0.06, -0.3, 0]; p.hd[1] += 0.3; p.gun = { p: [-0.13, 1.03, 0.20], d: [0.52, 0.62, 0.58], u: [0, 0.5, -1], on: 't' }; p.hR = [-0.135, 1.02, 0.185, 't']; p.hL = [0.065, 1.245, 0.365, 't']; p.eR = [-0.9, -0.5, -0.6]; p.eL = [0.9, -0.8, 0]; p.fL = [0.12, ANK, 0.12, 'r']; p.fR = [-0.12, ANK, -0.10, 'r']; }); }],
    // walking: a citizen; a man with his rifle slung; in the ranks, at the slope; stooping under fire; hurt, held up
    walk: [16, 0, 0, function (f) { return pose(function (p) { stride(p, f, 0.60, 0.66, 0.075, 0.035); swing(p, f, 0.20); p.tor[0] = 0.05; }); }],
    walkW: [16, 0, 0, function (f) { return pose(function (p) { stride(p, f, 0.62, 0.42, 0.05, 0.018); swing(p, f, 0.15); p.tor[0] = 0.04; }); }],   // in a long skirt
    walkA: [16, 0, 0, function (f) { return pose(function (p) { stride(p, f, 0.60, 0.62, 0.09, 0.03); slung(p); p.hR = [-0.22, 1.10, 0.42, 't']; p.hL = [0.22, 1.10, 0.42, 't']; p.eL = [0.8, -0.9, -0.1]; }); }],   // with the rifles in his arms
    walkS: [16, 0, 0, function (f) { return pose(function (p) { slung(p); stride(p, f, 0.60, 0.66, 0.075, 0.035); swing(p, f, 0.20, 'L'); p.tor[0] = 0.07; p.hd[0] = -0.03; }); }],
    march: [16, 0, 0, function (f) { return pose(function (p) { stride(p, f, 0.58, 0.70, 0.10, 0.032); swing(p, f, 0.30, 'R'); p.gun = SLOPE; p.hL = [0.185, 1.030, 0.215, 't']; p.eL = [0.5, -0.4, -1]; p.tor[0] = 0.0; }); }],
    stoop: [16, 0, 0, function (f) { return pose(function (p) { stride(p, f, 0.42, 0.84, 0.22, 0.15); p.pel[3] = 0.16; p.tor[0] = 0.52; p.hd[0] = -0.42; swing(p, f, 0.22, 'L'); p.gun = TRAIL; p.hR = [-0.29, 0.875, 0.09, 't']; }); }],
    run: [16, 0, 0, function (f) { return pose(function (p) { stride(p, f, 0.36, 0.92, 0.30, 0.055); p.pel[3] = 0.08; p.tor[0] = 0.22; p.hd[0] = -0.15; p.pel[1] += 0.045 * Math.abs(sin((f + 0.1) * TAU)); var c = cos(f * TAU); p.hL = [0.225, 1.06, 0.18 - 0.25 * c, 't']; p.hR = [-0.225, 1.06, 0.18 + 0.25 * c, 't']; p.kit = false; }); }],
    walkC: [16, 0, 0, function (f) { return pose(function (p) { stride(p, f, 0.60, 0.64, 0.075, 0.035); swing(p, f, 0.18, 'L'); staff(p); }); }],
    standC2: [12, 8, 0, function (f) { return pose(function (p) { breathe(p, f); shift(p, f, 0.018); look(p, f, 0.35, 1); staff(p); }); }],
    horn: [12, 3, 0, function (f) { return pose(function (p) { breathe(p, f); p.tor[0] = -0.05; p.hd[0] = -0.08; p.hL = [0.035, 1.44, 0.34, 't']; p.hR = [-0.05, 1.46, 0.22, 't']; p.eL = [0.9, -1, 0]; p.eR = [-0.9, -1, 0]; p.kit = false; }); }],
    hornW: [16, 0, 0, function (f) { return pose(function (p) { stride(p, f, 0.60, 0.62, 0.075, 0.035); p.hL = [0.035, 1.44, 0.34, 't']; p.hR = [-0.05, 1.46, 0.22, 't']; p.eL = [0.9, -1, 0]; p.eR = [-0.9, -1, 0]; p.kit = false; }); }],
    limp: [16, 0, 0, function (f) { return pose(function (p) { stride(p, f, 0.66, 0.40, 0.04, 0.07); p.tor = [0.22, 0, 0.18]; p.hd = [0.35, 0.2, 0.2]; p.pel[1] -= 0.05 * Math.max(0, sin(f * TAU)); p.hL = [0.42, 1.36, 0.10, 't']; p.hR = [-0.42, 1.36, 0.10, 't']; p.eL = [0.3, -1, 0]; p.eR = [-0.3, -1, 0]; p.kit = false; }); }],
    cycle: [16, 0, 0, function (f) { return pose(function (p) { p.pel = [0, 0.045, -0.24, 0.10, 0, 0.03 * sin(f * TAU)]; p.tor = [0.36, 0, 0]; p.hd = [-0.34, 0, 0]; var a = f * TAU; p.fL = [0.10, 0.30 + 0.165 * cos(a), 0.0 + 0.165 * sin(a), 'r']; p.fR = [-0.10, 0.30 - 0.165 * cos(a), 0.0 - 0.165 * sin(a), 'r']; p.hL = [0.235, 1.015, 0.44, 'r']; p.hR = [-0.235, 1.015, 0.44, 'r']; p.eL = [0.6, -0.4, -1]; p.eR = [-0.6, -0.4, -1]; p.gun = { p: [0.10, 1.12, -0.17], d: [-0.42, 0.90, -0.05], u: [0, 0, -1], on: 't' }; p.sk = 0.5; p.kit = false; }); }],
    // fighting
    aim: [8, 4, 0, function (f) { return pose(function (p) { aimAt(p); breathe(p, f, 0.5); }); }],
    fire: [28, 1.9, 1, function (f) { return shoot(aimAt, f); }],
    kneel: [8, 4, 0, function (f) { return pose(function (p) { kneelAt(p); breathe(p, f, 0.5); }); }],
    fireK: [28, 1.9, 1, function (f) { return shoot(kneelAt, f); }],
    charge: [16, 0, 0, function (f) { return pose(function (p) { charging(p, f); }); }],
    guard: [8, 3, 0, function (f) { return pose(function (p) { p.tor = [0.18, -0.35, 0]; p.hd = [-0.05, 0.32, 0]; p.pel[1] = -0.07; p.fL = [0.11, ANK, 0.24, 'r']; p.fR = [-0.13, ANK, -0.22, 'r']; p.gun = { p: [-0.165, 1.04, 0.16], d: [0.14, 0.24, 0.96], u: [0, 0.96, -0.24], on: 'r' }; p.hR = [-0.170, 1.03, 0.145, 'r']; p.hL = [-0.10, 1.13, 0.52, 'r']; p.eR = [-0.8, -0.2, -1]; p.eL = [0.7, -1, 0]; breathe(p, f, 0.7); }); }],
    prone: [2, 9, 0, function () { return pose(facedown); }],
    fallA: [22, 0.95, 1, falls(lying, false)], fallB: [22, 0.9, 1, falls(facedown, true)], fallC: [22, 1.0, 1, falls(curled, false)],
    // round a fire: "squatting around fires"
    squat: [12, 6, 0, function (f) { return pose(function (p) { p.pel = [0, -0.60, -0.10, 0.10, 0, 0]; p.tor = [0.34, 0.06 * sin(f * TAU), 0]; p.hd = [-0.08, 0.35 * sin(f * TAU + 1), 0]; p.fL = [0.14, ANK, 0.10, 'r']; p.fR = [-0.14, ANK, 0.06, 'r']; p.kL = [0.25, 0.3, 1]; p.kR = [-0.25, 0.3, 1]; p.hL = [0.12, 0.62 + 0.02 * sin(f * TAU * 2), 0.52, 'r']; p.hR = [-0.12, 0.62 + 0.02 * sin(f * TAU * 2 + 1), 0.52, 'r']; p.eL = [0.7, -0.8, 0]; p.eR = [-0.7, -0.8, 0]; p.kit = false; p.sk = 0.35; }); }],
    // in a meeting
    seat: [12, 8, 0, function (f) { return pose(function (p) { sitting(p, f); look(p, f, 0.28); }); }],
    seatB: [12, 9, 0, function (f) { return pose(function (p) { sitting(p, f); look(p, f, 0.22, 2); p.tor[0] += 0.20; p.hL = [0.10, 0.99, 0.32, 't']; p.hR = [-0.10, 0.99, 0.32, 't']; p.hd[0] -= 0.14; }); }],   // leaning in
    seatC: [12, 7, 0, function (f) { return pose(function (p) { sitting(p, f); look(p, f, 0.30, 4); p.hL = [0.02, 1.13, 0.195, 't']; p.hR = [-0.02, 1.10, 0.205, 't']; p.eL = [1, -0.6, 0]; p.eR = [-1, -0.6, 0]; }); }],   // arms folded
    ride: [12, 2.2, 0, function (f) { return pose(function (p) { breathe(p, f); shift(p, f, 0.022); p.tor[0] = 0.05; look(p, f, 0.5); p.fL = [0.15, ANK, 0.05, 'r']; p.fR = [-0.15, ANK, -0.03, 'r']; p.pel[1] -= 0.03 + 0.008 * sin(f * TAU * 3); slung(p); p.hL = [0.30, 1.0, 0.18, 't']; p.kit = false; }); }],
    seatvote: [8, 5, 0, function (f) { return pose(function (p) { sitting(p, f); p.hR = [-0.27, 1.90 + 0.012 * sin(f * TAU), 0.06, 't']; p.eR = [-1, 0, 0.3]; p.card = true; p.hd = [-0.08, 0.1, 0]; }); }],
    vote: [8, 5, 0, function (f) { return pose(function (p) { breathe(p, f); p.hR = [-0.27, 1.90 + 0.012 * sin(f * TAU), 0.06, 't']; p.eR = [-1, 0, 0.3]; p.card = true; p.hd = [-0.06, 0.1, 0]; p.kit = false; }); }],
    cheer: [16, 1.5, 0, function (f) { return pose(function (p) { var a = sin(f * TAU), b = sin(f * TAU + 0.9); p.hL = [0.36 + 0.05 * a, 1.86 + 0.06 * a, 0.10 + 0.08 * a, 't']; p.hR = [-0.36 - 0.05 * b, 1.86 + 0.06 * b, 0.10 + 0.08 * b, 't']; p.eL = [1, 0, 0.2]; p.eR = [-1, 0, 0.2]; p.hd = [-0.18, 0.1 * a, 0]; p.tor[0] = -0.06; p.pel[1] = 0.02 * Math.max(0, a); p.fL[1] = p.fR[1] = ANK + 0.02 * Math.max(0, a); p.kit = false; }); }],
    jeer: [16, 1.1, 0, function (f) { return pose(function (p) { var a = sin(f * TAU); p.tor = [0.16 + 0.05 * a, 0.18, 0]; p.hR = [-0.25, 1.62 + 0.09 * a, 0.36 + 0.06 * a, 't']; p.eR = [-1, -0.4, 0.2]; p.hL = [0.30, 0.98, 0.16, 't']; p.hd = [-0.05, 0, 0]; p.fL = [0.12, ANK, 0.12, 'r']; p.kit = false; }); }],   // "shaking their fists"
    laugh: [12, 0.9, 0, function (f) { return pose(function (p) { laughs(p, f); }); }],
    seatlaugh: [12, 0.9, 0, function (f) { return pose(function (p) { sitting(p); laughs(p, f); p.pel[1] = -0.44; }); }],
    speak: [32, 7, 0, function (f) { return pose(function (p) {   // at the tribune: a point driven home, both hands spread, the stand gripped
      breathe(p, f); var g = keyed([[0, { r: [-0.20, 1.12, 0.42], l: [0.20, 1.12, 0.42], t: 0.12 }], [0.18, { r: [-0.30, 1.52, 0.52], l: [0.20, 1.12, 0.42], t: 0.05 }], [0.27, { r: [-0.26, 1.34, 0.58], l: [0.20, 1.12, 0.42], t: 0.14 }], [0.36, { r: [-0.30, 1.54, 0.50], l: [0.20, 1.12, 0.42], t: 0.05 }], [0.46, { r: [-0.26, 1.33, 0.58], l: [0.20, 1.12, 0.42], t: 0.14 }], [0.60, { r: [-0.55, 1.30, 0.32], l: [0.55, 1.30, 0.32], t: -0.04 }], [0.78, { r: [-0.52, 1.36, 0.34], l: [0.52, 1.36, 0.34], t: 0.0 }], [1, { r: [-0.20, 1.12, 0.42], l: [0.20, 1.12, 0.42], t: 0.12 }]], f);
      p.hR = g.r.concat('t'); p.hL = g.l.concat('t'); p.tor[0] += g.t; p.tor[1] = 0.16 * sin(f * TAU); p.hd = [-0.10, 0.45 * sin(f * TAU + 0.6), 0]; p.eL = [0.8, -1, -0.2]; p.eR = [-0.8, -1, -0.2]; p.kit = false; }); }],
    embrace: [8, 4, 0, function (f) { return pose(function (p) { breathe(p, f); p.tor[0] = 0.10; p.hd = [0.06, 0.45, 0.2]; p.hL = [0.02, 1.44, 0.46, 't']; p.hR = [-0.02, 1.20, 0.46, 't']; p.eL = [1, 0, 0.2]; p.eR = [-1, -0.3, 0.2]; p.kit = false; }); }],
    // serving a gun: a round passed up; the lanyard
    serve: [20, 3.4, 0, function (f) { return pose(function (p) { var k = sm(0.15, 0.4, f) * (1 - sm(0.65, 0.9, f)); p.tor[0] = 0.15 + 0.55 * k; p.pel[1] = -0.05 - 0.10 * k; p.hL = mix([0.16, 1.05, 0.28, 't'], [0.13, 0.98, 0.48, 't'], k); p.hR = mix([-0.16, 1.05, 0.28, 't'], [-0.13, 0.98, 0.48, 't'], k); p.fL = [0.13, ANK, 0.14, 'r']; p.fR = [-0.13, ANK, -0.12, 'r']; p.hd[0] = -0.1 - 0.2 * k; p.kit = false; }); }],
    // ---- in a meeting: what a hall does while someone speaks, sitting
    seatD: [16, 9, 0, function (f) { return pose(function (p) { sitting(p, f); p.tor[0] += 0.36; p.hd = [-0.20 + 0.05 * sin(f * TAU * 2), 0.12 * sin(f * TAU), 0.10]; p.hR = [-0.045, 1.445, 0.165, 't']; p.eR = [-0.35, -1, 0.35]; p.hL = [0.05, 0.99, 0.28, 't']; p.eL = [1, -0.4, -0.2]; }); }],   // chin on the hand, the elbow on the knee
    seatE: [24, 6.5, 0, function (f) { return pose(function (p) { sitting(p, f); var g = hold(f, 0.06, 0.18, 0.66, 0.82), n = 0.05 * sin(f * TAU * 6) * g; p.tor[1] += 0.34 * g; p.tor[2] -= 0.24 * g; p.hd = [0.06 * g + n, 0.60 * g + 0.10 * (1 - g), -0.12 * g]; p.hR = mix(p.hR, [0.045, 1.50, 0.185, 't'], g); p.eR = mix(p.eR, [-0.9, -0.9, 0.3], g); }); }],   // a word in the next one's ear, behind the hand
    seatF: [20, 7, 0, function (f) { return pose(function (p) { sitting(p, f); var g = hold(f, 0.12, 0.26, 0.60, 0.76); p.tor[1] += 0.55 * g; p.hd = [-0.04, 0.75 * g, 0.05 * g]; p.hL = mix(p.hL, [0.36, 1.10, -0.10, 't'], g); p.hR = mix(p.hR, [0.02, 1.02, 0.30, 't'], g); }); }],   // round, to see who called out behind
    seatG: [24, 7, 0, function (f) { return pose(function (p) { sitting(p, f); var up = hold(f, 0.66, 0.74, 0.90, 0.98); p.tor[0] += 0.20; p.hd = [0.40 - 0.46 * up, 0.10 * up, 0]; p.hL = [0.085, 1.035, 0.315, 't']; p.hR = [-0.02 + 0.03 * sin(f * TAU * 5) * (1 - up), 1.075, 0.325, 't']; p.eL = [0.9, -0.7, -0.2]; p.eR = [-0.9, -0.7, -0.2]; }); }],   // writing on the knee, or at a table
    seatH: [24, 7.5, 0, function (f) { return pose(function (p) { sitting(p, f); var g = hold(f, 0.10, 0.18, 0.28, 0.38) + hold(f, 0.58, 0.66, 0.74, 0.84); p.hR = mix([-0.155, 0.985, 0.335, 't'], [-0.035, 1.525, 0.165, 't'], g); p.eR = mix([-0.9, -0.5, -0.5], [-0.7, -1, 0.2], g); p.hd = [0.05 * g - 0.16 * hold(f, 0.36, 0.42, 0.50, 0.58), 0.20 * sin(f * TAU), 0]; }); }],   // smoking: "thick with cigarette smoke"
    seatI: [16, 5, 0, function (f) { return pose(function (p) { sitting(p, f); p.tor[0] += 0.12; p.hd = [0.09 * Math.max(0, sin(f * TAU * 3)) * sm(0.1, 0.2, f) * (1 - sm(0.7, 0.8, f)) - 0.05, 0.12, 0]; p.hL = [0.13, 1.0, 0.33, 't']; p.hR = [-0.05, 1.03, 0.31, 't']; }); }],   // nodding: so it is
    seatclap: [16, 0.95, 0, function (f) { return pose(function (p) { sitting(p); var s = Math.abs(sin(f * TAU * 1)), n = sin(f * TAU); p.tor[0] += 0.10 + 0.02 * n; p.hL = [0.022 + 0.115 * s, 1.25 + 0.02 * n, 0.325, 't']; p.hR = [-0.022 - 0.115 * s, 1.25 + 0.02 * n, 0.325, 't']; p.eL = [1, -0.6, 0]; p.eR = [-1, -0.6, 0]; p.hd = [-0.10, 0.08 * n, 0]; }); }],
    seatcry: [24, 3.4, 0, function (f) { return pose(function (p) { sitting(p); var g = hold(f, 0.04, 0.18, 0.62, 0.82), a = sin(f * TAU * 5) * g; p.pel[1] = -0.44 + 0.20 * g; p.pel[2] = -0.02 + 0.10 * g; p.tor[0] += 0.34 * g; p.hR = mix([-0.155, 0.985, 0.335, 't'], [-0.20, 1.44 + 0.05 * a, 0.52, 't'], g); p.eR = mix([-0.9, -0.5, -0.5], [-1, -0.5, 0], g); p.hL = mix([0.155, 0.985, 0.335, 't'], [0.24, 0.92, 0.36, 't'], g); p.hd = [-0.24 * g, 0.05, 0.04 * a]; }); }],   // half up from the bench, an arm out at the speaker: "Lie! Shame!"
    // standing to listen, in an aisle or a crowd
    standD: [12, 8, 0, function (f) { return pose(function (p) { breathe(p, f); shift(p, f, 0.034); look(p, f, 0.35, 1); p.hL = [0.02, 1.135, 0.200, 't']; p.hR = [-0.02, 1.105, 0.210, 't']; p.eL = [1, -0.6, 0]; p.eR = [-1, -0.6, 0]; p.hd[2] = 0.07; p.fL[2] = 0.09; p.toe = 0.35; p.kit = false; }); }],   // the arms folded
    standE: [16, 6, 0, function (f) { return pose(function (p) { breathe(p, f); var u = hold(f, 0.08, 0.16, 0.40, 0.48) + hold(f, 0.58, 0.66, 0.86, 0.94), s = f < 0.5 ? 1 : -1; p.pel[1] += 0.055 * u; p.fL[1] = p.fR[1] = ANK + 0.055 * u; p.pel[0] += 0.05 * s * u; p.tor[2] = -0.13 * s * u; p.hd = [-0.12, 0.22 * s * u, 0.08 * s * u]; p.hL = [0.235, 0.93, 0.10, 't']; }); }],   // up on the toes, to see over the heads in front
    standF: [24, 6, 0, function (f) { return pose(function (p) { breathe(p, f); var g = hold(f, 0.08, 0.20, 0.68, 0.84); p.tor[1] += 0.30 * g; p.tor[2] -= 0.16 * g; p.hd = [0.05 * sin(f * TAU * 6) * g, 0.62 * g, -0.10 * g]; p.hR = mix(p.hR, [0.045, 1.50, 0.185, 't'], g); p.eR = mix(p.eR, [-0.9, -0.9, 0.3], g); p.pel[0] += 0.03 * g; p.kit = false; }); }],
    standG: [12, 8, 0, function (f) { return pose(function (p) { breathe(p, f); shift(p, f, 0.022); look(p, f, 0.22, 3); p.hd[0] += 0.10; p.hR = [-0.035, 1.435, 0.170, 't']; p.eR = [-0.3, -1, 0.2]; p.hL = [-0.085, 1.150, 0.215, 't']; p.eL = [1, -0.6, 0]; p.kit = false; }); }],   // the chin in the hand
    clap: [16, 0.9, 0, function (f) { return pose(function (p) { var s = Math.abs(sin(f * TAU)), n = sin(f * TAU); p.tor[0] = 0.05; p.hL = [0.022 + 0.125 * s, 1.30 + 0.02 * n, 0.32, 't']; p.hR = [-0.022 - 0.125 * s, 1.30 + 0.02 * n, 0.32, 't']; p.eL = [1, -0.6, 0]; p.eR = [-1, -0.6, 0]; p.hd = [-0.10, 0.10 * n, 0]; p.kit = false; }); }],
    clapH: [16, 1.0, 0, function (f) { return pose(function (p) { var s = Math.abs(sin(f * TAU)), n = sin(f * TAU); p.hL = [0.022 + 0.14 * s, 1.72 + 0.03 * n, 0.24, 't']; p.hR = [-0.022 - 0.14 * s, 1.72 + 0.03 * n, 0.24, 't']; p.eL = [1, -0.2, 0.2]; p.eR = [-1, -0.2, 0.2]; p.hd = [-0.20, 0.08 * n, 0]; p.tor[0] = -0.05; p.pel[1] = 0.012 * n; p.kit = false; }); }],   // over the head
    cheerB: [16, 1.25, 0, function (f) { return pose(function (p) { var q = 0.5 + 0.5 * sin(f * TAU), j = Math.max(0, sin(f * TAU)); p.hR = mix([-0.30, 1.50, 0.16, 't'], [-0.27, 1.93, 0.10, 't'], q); p.eR = [-1, -0.3, 0.1]; p.hL = [0.26, 1.02, 0.06, 't']; p.eL = [1, 0, -0.6]; p.hd = [-0.22, -0.10, 0.05]; p.tor = [-0.05, 0.16 * q, 0.05 * q]; p.pel[1] = 0.03 * j; p.fL[1] = p.fR[1] = ANK + 0.03 * j; p.kit = false; }); }],   // a fist at the roof
    cheerC: [16, 1.7, 0, function (f) { return pose(function (p) { var a = sin(f * TAU); p.hR = [-0.26 + 0.20 * a, 1.92, 0.08, 't']; p.eR = [-1, 0, 0.2]; p.hL = [0.40, 1.52 + 0.05 * a, 0.20, 't']; p.eL = [1, -0.6, 0]; p.hd = [-0.24, 0.16 * a, 0.06 * a]; p.tor = [-0.08, 0, -0.07 * a]; p.pel[0] = 0.03 * a; p.kit = false; }); }],   // an arm waved from side to side
    shout: [20, 2.6, 0, function (f) { return pose(function (p) { var g = Math.max(0, sin(f * TAU * 2)); p.tor[0] = 0.06 + 0.12 * g; p.hd = [-0.16 - 0.06 * g, 0.10 * sin(f * TAU), 0]; p.hL = [0.080, 1.515, 0.205, 't']; p.hR = [-0.080, 1.515, 0.205, 't']; p.eL = [1, -0.7, 0.2]; p.eR = [-1, -0.7, 0.2]; p.fL = [0.12, ANK, 0.10, 'r']; p.kit = false; }); }],   // through the hands
    point: [20, 5, 0, function (f) { return pose(function (p) { breathe(p, f); var g = hold(f, 0.04, 0.14, 0.82, 0.96), t = hold(f, 0.42, 0.50, 0.66, 0.74); p.hR = mix([-0.255, 0.86, 0.05, 't'], [-0.24, 1.47 + 0.012 * sin(f * TAU * 6), 0.52, 't'], g); p.eR = [-1, -0.6, 0]; p.hL = [0.245, 0.99, 0.02, 't']; p.eL = [1, 0, -0.6]; p.hd = [-0.04, -0.12 + 0.85 * t, 0]; p.tor[1] = 0.10 * g; p.fL = [0.12, ANK, 0.08, 'r']; p.kit = false; }); }],   // look there: and a glance at the one beside
    jeerB: [20, 1.5, 0, function (f) { return pose(function (p) { var q = hold(f, 0.05, 0.30, 0.42, 0.95); p.hR = mix([-0.52, 1.20, 0.30, 't'], [-0.06, 1.55, 0.26, 't'], q); p.eR = [-1, -0.4, 0]; p.hL = [0.30, 1.00, 0.16, 't']; p.tor = [0.16 - 0.10 * q, 0.24 * q - 0.10, 0]; p.hd = [-0.06, 0, 0.06]; p.fL = [0.12, ANK, 0.14, 'r']; p.kit = false; }); }],   // away with him: the arm flung out
    // arguing
    talkC: [24, 6, 0, function (f) { return pose(function (p) { breathe(p, f); shift(p, f, 0.018); var g = hold(f, 0.10, 0.18, 0.36, 0.46) + hold(f, 0.62, 0.68, 0.76, 0.86); p.hL = mix([0.16, 1.02, 0.22, 't'], [0.42, 1.18, 0.24, 't'], g); p.hR = mix([-0.16, 1.02, 0.22, 't'], [-0.42, 1.18, 0.24, 't'], g); p.eL = [0.6, -1, -0.3]; p.eR = [-0.6, -1, -0.3]; p.hd = [0.02 - 0.08 * g, 0.12, 0.16 * g]; p.tor[0] -= 0.05 * g; p.kit = false; }); }],   // what can one do
    talkD: [24, 5, 0, function (f) { return pose(function (p) { breathe(p, f); shift(p, f, 0.018); var b = Math.pow(Math.abs(sin(f * TAU * 2.5)), 3); p.hL = [0.075, 1.175, 0.315, 't']; p.hR = [0.02 - 0.07 * b, 1.215 + 0.10 * b, 0.345, 't']; p.eL = [0.9, -0.8, -0.2]; p.eR = [-0.9, -0.7, 0]; p.tor[0] += 0.10; p.hd = [0.04 + 0.05 * b, 0.16 * sin(f * TAU), 0]; p.kit = false; }); }],   // one, two, three: told off on the fingers
    talkE: [24, 4.4, 0, function (f) { return pose(function (p) { breathe(p, f); var g = hold(f, 0.05, 0.16, 0.74, 0.92), a = sin(f * TAU * 6); p.tor[0] += 0.18 * g; p.hR = mix([-0.255, 0.86, 0.05, 't'], [-0.17 + 0.045 * a, 1.45, 0.42, 't'], g); p.eR = [-1, -0.7, 0]; p.hL = [0.25, 0.96, -0.02, 't']; p.eL = [1, 0, -0.7]; p.hd = [-0.08 * g, 0.06 * a * g, 0]; p.fL = [0.115, ANK, 0.10, 'r']; p.kit = false; }); }],   // a finger under the other's nose
    sing: [16, 4.6, 0, function (f) { return pose(function (p) { var b = sin(f * TAU * 2); p.tor[0] = -0.05 - 0.025 * b; p.pel[1] += 0.006 * b; p.pel[0] = 0.022 * sin(f * TAU); p.pel[5] = -0.020 * sin(f * TAU); p.hd = [-0.17 - 0.05 * b, 0.05 * sin(f * TAU), 0]; p.hL = [0.250, 0.845, 0.055, 't']; p.hR = [-0.250, 0.845, 0.055, 't']; p.kit = false; }); }],   // "the smooth lifting unison of the Internationale"
    weep: [24, 3.6, 0, function (f) { return pose(function (p) { var q = 0.5 + 0.5 * sin(f * TAU * 6) * hold(f, 0.1, 0.2, 0.6, 0.7); p.tor[0] = 0.24 + 0.04 * q; p.hd = [0.42, 0, 0]; p.hL = [0.045, 1.545, 0.170, 't']; p.hR = [-0.045, 1.545, 0.170, 't']; p.eL = [0.7, -1, 0.1]; p.eR = [-0.7, -1, 0.1]; p.pel[1] -= 0.012 * q; p.kit = false; }); }],   // "sobbing like a child"
    lookup: [12, 8, 0, function (f) { return pose(function (p) { breathe(p, f); shift(p, f, 0.02); p.tor[0] = -0.10; p.hd = [-0.52, 0.16 * sin(f * TAU), 0.04]; p.kit = false; }); }],   // "staring up at the roof of a tall building"
    lookupB: [12, 9, 0, function (f) { return pose(function (p) { breathe(p, f); shift(p, f, 0.018); p.tor[0] = -0.10; p.hd = [-0.48, 0.20 * sin(f * TAU + 2), 0]; p.hR = [-0.055, 1.640, 0.215, 't']; p.eR = [-1, -0.3, 0.3]; p.kit = false; }); }],   // the hand over the eyes
    pointup: [20, 5.5, 0, function (f) { return pose(function (p) { breathe(p, f); var g = hold(f, 0.04, 0.16, 0.84, 0.97), t = hold(f, 0.44, 0.52, 0.66, 0.74); p.hR = mix([-0.255, 0.86, 0.05, 't'], [-0.25, 1.80 + 0.012 * sin(f * TAU * 6), 0.40, 't'], g); p.eR = [-1, -0.4, 0]; p.tor[0] = -0.08; p.hd = [-0.44 + 0.38 * t, -0.08 + 0.80 * t, 0]; p.kit = false; }); }],   // "'See!' said a tall peasant, pointing to it"
    blow: [20, 5, 0, function (f) { return pose(function (p) { breathe(p, f); shift(p, f, 0.02); var r = sin(f * TAU * 8) * hold(f, 0.45, 0.5, 0.85, 0.95); p.hL = [0.035, 1.455 - 0.20 * sm(0.38, 0.48, f) * (1 - sm(0.90, 1, f)), 0.200 + 0.02 * r, 't']; p.hR = [-0.035, p.hL[1], 0.200 - 0.02 * r, 't']; p.eL = [0.9, -0.9, 0]; p.eR = [-0.9, -0.9, 0]; p.hd = [0.16 - 0.08 * sm(0.4, 0.5, f), 0.12 * sin(f * TAU), 0]; p.kit = false; }); }],   // breath on the fingers, and the hands rubbed
    // ---- at the tribune, as Reed has them (MANNER, src/app.html)
    speakGrip: [32, 11, 0, function (f) { return pose(function (p) { breathe(p, f, 0.6); var e = hold(f, 0.16, 0.21, 0.25, 0.33) + hold(f, 0.46, 0.51, 0.55, 0.63) + hold(f, 0.76, 0.81, 0.85, 0.93); p.tor[0] += 0.10 + 0.17 * e; p.hL = [0.235, 1.10, 0.40, 't']; p.hR = [-0.235, 1.10, 0.40, 't']; p.eL = [0.8, -0.9, -0.3]; p.eR = [-0.8, -0.9, -0.3]; p.hd = [-0.12 - 0.05 * e, 0.42 * sin(f * TAU), 0]; p.kit = false; }); }],   // "gripping the edge of the reading stand"; "For emphasis he bent forward slightly. No gestures."
    speakRead: [32, 9, 0, function (f) { return pose(function (p) { breathe(p, f); var up = hold(f, 0.26, 0.31, 0.38, 0.44) + hold(f, 0.72, 0.77, 0.86, 0.92); p.card = true; p.hR = [-0.095, 1.275, 0.345, 't']; p.hL = [0.115, 1.255, 0.345, 't']; p.eR = [-0.8, -1, -0.1]; p.eL = [0.8, -1, -0.1]; p.tor[0] += 0.05; p.hd = [0.30 - 0.36 * up, 0.35 * sin(f * TAU) * up, 0]; p.kit = false; }); }],   // from a paper
    speakRage: [36, 5, 0, function (f) { return pose(function (p) { var i = Math.round(f * 36) % 2 ? 1 : -1, w = keyed([[0, { r: [-0.22, 1.12, 0.42], t: 0.16 }], [0.10, { r: [-0.25, 1.88, 0.14], t: -0.02 }], [0.38, { r: [-0.27, 1.90, 0.16], t: 0.0 }], [0.46, { r: [-0.18, 1.42, 0.56], t: 0.24 }], [0.72, { r: [-0.20, 1.46, 0.56], t: 0.20 }], [0.82, { r: [-0.22, 1.10, 0.44], t: 0.28 }], [1, { r: [-0.22, 1.12, 0.42], t: 0.16 }]], f); p.hR = [w.r[0] + 0.010 * i, w.r[1] + 0.014 * i, w.r[2], 't']; p.eR = [-1, -0.4, 0]; p.hL = [0.22 + 0.006 * i, 1.10, 0.42, 't']; p.eL = [0.8, -0.9, -0.2]; p.tor = [w.t, 0.10 * sin(f * TAU), 0]; p.hd = [-0.08 + 0.012 * i, 0.30 * sin(f * TAU + 0.8), 0.014 * i]; p.kit = false; }); }],   // "trembling with rage"; "He raised his voice and hand"
    speakPlead: [32, 6.5, 0, function (f) { return pose(function (p) { breathe(p, f); var w = keyed([[0, { r: [-0.08, 1.24, 0.20], l: [0.08, 1.24, 0.20], t: 0.08 }], [0.16, { r: [-0.58, 1.50, 0.34], l: [0.58, 1.50, 0.34], t: -0.06 }], [0.34, { r: [-0.40, 1.12, 0.46], l: [0.40, 1.12, 0.46], t: 0.26 }], [0.50, { r: [-0.08, 1.30, 0.20], l: [0.08, 1.24, 0.20], t: 0.10 }], [0.62, { r: [-0.30, 1.86, 0.20], l: [0.30, 1.86, 0.20], t: -0.10 }], [0.78, { r: [-0.46, 1.16, 0.44], l: [0.46, 1.16, 0.44], t: 0.28 }], [1, { r: [-0.08, 1.24, 0.20], l: [0.08, 1.24, 0.20], t: 0.08 }]], f); p.hR = w.r.concat('t'); p.hL = w.l.concat('t'); p.eR = [-0.9, -0.8, 0]; p.eL = [0.9, -0.8, 0]; p.tor = [w.t, 0.18 * sin(f * TAU), 0]; p.hd = [-0.12, 0.35 * sin(f * TAU + 1), 0.08 * sin(f * TAU * 3)]; p.kit = false; }); }],   // "real anguish in his drawn face and despairing gestures"
    speakChop: [24, 3.8, 0, function (f) { return pose(function (p) { var a = Math.pow(0.5 + 0.5 * sin(f * TAU * 3), 2) * (1 - hold(f, 0.70, 0.76, 0.92, 1)); p.hR = mix([-0.20, 1.18, 0.50, 't'], [-0.24, 1.62, 0.36, 't'], a); p.eR = [-1, -0.6, 0]; p.hL = [0.22, 1.10, 0.42, 't']; p.eL = [0.8, -0.9, -0.2]; p.tor = [0.24 - 0.12 * a, 0.10 * sin(f * TAU), 0]; p.hd = [-0.12, 0.35 * sin(f * TAU), 0]; p.kit = false; }); }],   // "shouting harshly"
    speakCalm: [32, 10, 0, function (f) { return pose(function (p) { breathe(p, f); shift(p, f, 0.02); var g = hold(f, 0.10, 0.24, 0.40, 0.54) + 0.8 * hold(f, 0.64, 0.74, 0.82, 0.94); p.hL = [0.085, 1.285, 0.165, 't']; p.eL = [1, -0.7, -0.2]; p.hR = mix([-0.21, 1.10, 0.40, 't'], [-0.46, 1.28, 0.38, 't'], g); p.eR = [-0.8, -1, -0.2]; p.tor[1] = 0.16 * sin(f * TAU); p.hd = [-0.08, 0.40 * sin(f * TAU + 0.5), 0]; p.kit = false; }); }],   // a hand at the lapel
    speakCold: [32, 9, 0, function (f) { return pose(function (p) { breathe(p, f); var g = hold(f, 0.34, 0.42, 0.88, 1), j = hold(f, 0.44, 0.48, 0.50, 0.55) + hold(f, 0.57, 0.61, 0.63, 0.68), w = hold(f, 0.72, 0.77, 0.80, 0.88); p.hL = [0.02, 1.135, 0.200, 't']; p.eL = [1, -0.6, 0]; p.hR = mix([-0.02, 1.105, 0.210, 't'], [-0.20, 1.42, 0.44, 't'], g); p.hR = mix(p.hR, [-0.20, 1.34, 0.56, 't'], j); p.hR = mix(p.hR, [-0.62, 1.22, 0.24, 't'], w); p.eR = [-1, -0.6, 0]; p.tor = [0.02 + 0.10 * j, 0.14 * sin(f * TAU) - 0.22 * w, 0]; p.hd = [-0.14, 0.30 * sin(f * TAU + 2), -0.05]; p.kit = false; }); }],   // the arms folded; a finger; "let them go!"
    speakTired: [32, 9, 0, function (f) { return pose(function (p) { var s = sin(f * TAU), d = hold(f, 0.60, 0.70, 0.78, 0.90), g = hold(f, 0.14, 0.24, 0.40, 0.54); p.pel[0] = 0.050 * s; p.pel[5] = -0.065 * s; p.tor = [0.16 + 0.14 * d, 0, 0.05 * s]; p.hd = [0.06 + 0.32 * d - 0.16 * g, 0.18 * s, 0.08 * s]; p.hR = mix([-0.255, 0.86, 0.07, 't'], [-0.30, 1.26, 0.44, 't'], g); p.eR = [-0.8, -0.9, -0.2]; p.hL = [0.24, 0.95, 0.08, 't']; p.pel[1] -= 0.03 + 0.03 * d; p.fL = [0.14, ANK, 0.06, 'r']; p.fR = [-0.14, ANK, -0.04, 'r']; p.kit = false; }); }],   // "he kept himself up by sheer evident effort of will"
    bell: [16, 0.8, 0, function (f) { return pose(function (p) { var a = sin(f * TAU * 2); p.tor[0] = 0.05; p.hR = [-0.30 + 0.07 * a, 1.47, 0.32, 't']; p.eR = [-1, -0.8, 0]; p.hL = [0.21, 1.10, 0.40, 't']; p.eL = [0.8, -0.9, -0.2]; p.hd = [-0.10, 0.22 * sin(f * TAU), 0]; p.kit = false; }); }],   // "was ringing the bell"
    // ---- armed, and arguing or waiting
    talkS: [20, 5.5, 0, function (f) { return pose(function (p) { slung(p); breathe(p, f); shift(p, f, 0.02); var g = hold(f, 0.08, 0.20, 0.72, 0.90), a = sin(f * TAU * 4); p.hL = mix([0.255, 0.86, 0.05, 't'], [0.24, 1.22 + 0.06 * a, 0.40, 't'], g); p.eL = [0.8, -0.8, -0.3]; p.hd = [0.03 * a, 0.22 * sin(f * TAU), 0]; p.tor[0] += 0.06 * g; }); }],
    talkT: [24, 6.5, 0, function (f) { return pose(function (p) { slung(p); breathe(p, f); shift(p, f, 0.024); var g = hold(f, 0.16, 0.26, 0.42, 0.54), h = hold(f, 0.64, 0.70, 0.82, 0.90); p.hL = mix([0.255, 0.86, 0.05, 't'], [0.44, 1.12, 0.22, 't'], g); p.hL = mix(p.hL, [0.09, 1.60, 0.10, 't'], h); p.eL = [0.9, -0.7, -0.2]; p.hd = [0.08 * h, 0.15, 0.14 * g - 0.08 * h]; }); }],   // a shrug, a scratch at the head: "He scratched his head with an enormous hand"
    smokeS: [24, 7, 0, function (f) { return pose(function (p) { slung(p); breathe(p, f); shift(p, f, 0.022); var g = hold(f, 0.10, 0.18, 0.28, 0.38) + hold(f, 0.58, 0.66, 0.74, 0.84); p.hL = mix([0.24, 0.98, 0.16, 't'], [0.035, 1.525, 0.170, 't'], g); p.eL = [0.8, -1, 0.1]; p.hd = [0.05 * g - 0.12 * hold(f, 0.36, 0.42, 0.50, 0.58), 0.24 * sin(f * TAU), 0]; }); }],
    spot: [20, 4.2, 0, function (f) { return pose(function (p) { var g = hold(f, 0.05, 0.16, 0.80, 0.96), t = hold(f, 0.40, 0.48, 0.62, 0.70); p.gun = TRAIL; p.hR = [-0.29, 0.875, 0.09, 't']; p.hL = mix([0.255, 0.86, 0.05, 't'], [0.22, 1.47, 0.52, 't'], g); p.eL = [1, -0.6, 0]; p.tor = [0.10, -0.10 * g, 0]; p.hd = [-0.04, 0.10 - 0.85 * t, 0]; p.pel[1] = -0.05; p.fL = [0.12, ANK, 0.16, 'r']; p.fR = [-0.13, ANK, -0.12, 'r']; }); }],   // there, that window
    waveon: [24, 2.4, 0, function (f) { return pose(function (p) { p.gun = TRAIL; p.hR = [-0.29, 0.875, 0.09, 't']; var w = keyed([[0, { l: [0.32, 1.12, -0.10], t: 0.02 }], [0.30, { l: [0.34, 1.88, -0.04], t: -0.06 }], [0.52, { l: [0.24, 1.60, 0.48], t: 0.18 }], [0.72, { l: [0.30, 1.10, 0.30], t: 0.12 }], [1, { l: [0.32, 1.12, -0.10], t: 0.02 }]], f); p.hL = w.l.concat('t'); p.eL = [1, -0.3, 0]; p.tor = [w.t, 0.30 - 0.5 * sm(0.3, 0.55, f) + 0.2 * sm(0.7, 1, f), 0]; p.hd = [-0.08, 0.55 * hold(f, 0.7, 0.82, 0.9, 1), 0]; p.pel[1] = -0.06; p.fL = [0.12, ANK, 0.24, 'r']; p.fR = [-0.14, ANK, -0.18, 'r']; }); }],   // come on
    scan: [16, 5, 0, function (f) { return pose(function (p) { breathe(p, f, 0.8); atWaist(p); p.pel[1] = -0.12; p.tor = [0.18, -0.12, 0]; p.hd = [-0.10, 0.62 * sin(f * TAU), 0]; p.fL = [0.13, ANK, 0.22, 'r']; p.fR = [-0.14, ANK, -0.20, 'r']; }); }],   // the rifle down, watching the windows
    scanK: [16, 5, 0, function (f) { return pose(function (p) { kneelAt(p); breathe(p, f, 0.8); atWaist(p); p.tor = [0.14, -0.12, 0]; p.hd = [-0.10, 0.62 * sin(f * TAU + 1), 0]; }); }],
    // ---- disarmed at the palace door: "seized" and searched, the rifle handed over, "No"; and those who do it, their own slung
    searched: [16, 2.4, 0, function (f) { return pose(function (p) { slung(p); var i = 0.010 * sin(f * TAU * 6); p.hL = [0.60, 1.31 + i, 0.12, 't']; p.hR = [-0.60, 1.31 - i, 0.12, 't']; p.eL = [0.2, -1, -0.4]; p.eR = [-0.2, -1, -0.4]; p.tor[0] = -0.03; p.hd = [-0.06, 0.30 * sin(f * TAU), 0]; }); }],   // the arms held out
    giveR: [20, 0.8, 1, function (f) { return pose(function (p) { slung(p); var g = sm(0.02, 0.75, f); p.gun = { p: mix(SLUNG.p, HELD.p, g), d: mix(SLUNG.d, HELD.d, g), u: mix(SLUNG.u, HELD.u, g), on: 't' }; p.gun.p[0] -= 0.20 * sin(Math.PI * g); p.hR = mix(p.hR, [-0.24, 1.11, 0.43, 't'], g); p.hL = mix(p.hL, [0.20, 1.11, 0.43, 't'], g); p.eL = [0.8, -0.9, -0.1]; p.tor[0] += 0.10 * g; p.hd = [0.16 * g, 0, 0]; }); }],
    nay: [20, 1.2, 0, function (f) { return pose(function (p) { breathe(p, f); p.hd = [0.06, 0.44 * sin(f * TAU * 2), 0]; p.hL = [0.37, 1.04, 0.21, 't']; p.hR = [-0.37, 1.04, 0.21, 't']; p.eL = [0.6, -0.9, -0.4]; p.eR = [-0.6, -0.9, -0.4]; p.kit = false; }); }],
    frisk: [18, 1.4, 0, function (f) { return pose(function (p) { slung(p); var a = sin(f * TAU), b = cos(f * TAU); p.tor = [0.22 + 0.06 * b, 0.10 * a, 0]; p.hd = [0.02, 0.10 * a, 0]; p.hR = [-0.18, 1.30 + 0.15 * a, 0.50, 't']; p.hL = [0.18, 1.22 - 0.15 * a, 0.50, 't']; p.eR = [-0.9, -0.8, 0]; p.eL = [0.9, -0.8, 0]; p.fL = [0.12, ANK, 0.12, 'r']; }); }],   // "went through his pockets and looked under his coat"
    takeR: [12, 0.5, 1, function (f) { return pose(function (p) { slung(p); var g = sm(0, 0.8, f); p.hR = mix(p.hR, [-0.22, 1.10, 0.44, 't'], g); p.hL = mix(p.hL, [0.22, 1.10, 0.44, 't'], g); p.eL = [0.8, -0.9, -0.1]; p.tor[0] += 0.08 * g; }); }],
    armful: [12, 7, 0, function (f) { return pose(function (p) { slung(p); breathe(p, f); shift(p, f, 0.018); look(p, f, 0.5); p.hR = [-0.22, 1.10, 0.42, 't']; p.hL = [0.22, 1.10, 0.42, 't']; p.eL = [0.8, -0.9, -0.1]; }); }],   // "One Red Guard carried three rifles, two of which he had taken away from yunkers"
    layR: [22, 1.0, 1, function (f) { return pose(function (p) { slung(p); var w = hold(f, 0.08, 0.50, 0.62, 1), h = 1.10 - 0.86 * w; p.pel = [0, -0.34 * w, -0.12 * w, 0.18 * w, 0, 0]; p.tor[0] = 0.10 + 0.72 * w; p.hd = [0.05, 0, 0]; p.hR = [-0.22, h, 0.45 + 0.08 * w, 'r']; p.hL = [0.22, h, 0.45 + 0.08 * w, 'r']; p.eL = [0.8, -0.6, -0.1]; p.fL = [0.12, ANK, 0.10, 'r']; p.fR = [-0.13, ANK, -0.10, 'r']; }); }],   // and down on the ground with it
    cover: [14, 5, 0, function (f) { return pose(function (p) { slung(p); breathe(p, f); p.hR = [-0.15, 1.33, 0.50, 't']; p.eR = [-0.8, -1, 0]; p.tor[1] = -0.10; p.hd = [0, 0.10 + 0.22 * sin(f * TAU), 0]; p.fL = [0.12, ANK, 0.10, 'r']; p.fR = [-0.13, ANK, -0.08, 'r']; }); }],   // "stood with revolvers in their hands"
    accuse: [24, 2.2, 0, function (f) { return pose(function (p) { slung(p); var j = Math.pow(0.5 + 0.5 * sin(f * TAU * 3), 2); p.hL = mix([0.24, 1.18, 0.34, 't'], [0.18, 1.48, 0.55, 't'], j); p.eL = [1, -0.6, 0]; p.tor = [0.10 + 0.07 * j, -0.14, 0]; p.hd = [-0.06 - 0.05 * j, 0.12, 0]; p.fL = [0.12, ANK, 0.12, 'r']; }); }],   // "Provocators! Kornilovists! Counter-revolutionists!"
    fistS: [16, 1.2, 0, function (f) { return pose(function (p) { slung(p); var a = sin(f * TAU); p.tor = [0.12 + 0.05 * a, -0.16, 0]; p.hL = [0.26, 1.62 + 0.09 * a, 0.34 + 0.06 * a, 't']; p.eL = [1, -0.4, 0.2]; p.hd = [-0.08, 0.10, 0]; p.fL = [0.12, ANK, 0.12, 'r']; }); }],
    // ---- firing
    aimC: [8, 4, 0, function (f) { return pose(function (p) { crouchAt(p); breathe(p, f, 0.5); }); }],
    fireC: [28, 1.9, 1, function (f) { return shoot(crouchAt, f); }],
    aimU: [8, 4, 0, function (f) { return pose(function (p) { raised(aimAt, 0.30)(p); breathe(p, f, 0.5); }); }],
    fireU: [28, 1.9, 1, function (f) { return shoot(raised(aimAt, 0.30), f); }],
    kneelU: [8, 4, 0, function (f) { return pose(function (p) { raised(kneelAt, 0.30)(p); breathe(p, f, 0.5); }); }],
    fireKU: [28, 1.9, 1, function (f) { return shoot(raised(kneelAt, 0.30), f); }],
    lie: [8, 5, 0, function (f) { return pose(function (p) { lieAt(p); p.hd[1] += 0.05 * sin(f * TAU); }); }],
    fireL: [28, 1.9, 1, function (f) { return shoot(lieAt, f); }],
    load: [30, 3.0, 1, function (f) { return loads(aimAt, f); }],
    loadK: [30, 3.0, 1, function (f) { return loads(kneelAt, f); }],
    loadL: [30, 3.0, 1, function (f) { return loads(lieAt, f); }],
    duck: [18, 1.5, 1, function (f) { return ducks(aimAt, f); }],
    duckK: [18, 1.5, 1, function (f) { return ducks(kneelAt, f); }],
    duckL: [18, 1.5, 1, function (f) { return ducks(lieAt, f); }],
    thrust: [20, 1.15, 0, function (f) { return pose(function (p) { var w = hold(f, 0.10, 0.34, 0.42, 0.72); p.tor = [0.16 + 0.20 * w, -0.40 + 0.15 * w, 0]; p.hd = [-0.12, 0.34, 0]; p.pel = [0, -0.10 - 0.05 * w, 0.02 + 0.12 * w, 0, 0, 0]; p.fL = [0.12, ANK, 0.34, 'r']; p.fR = [-0.14, ANK, -0.28, 'r']; p.gun = { p: [-0.165, 1.08 + 0.10 * w, 0.06 + 0.34 * w], d: [0.06, 0.16, 0.98], u: [0, 0.98, -0.16], on: 'r' }; p.hR = [-0.170, 1.07 + 0.10 * w, 0.045 + 0.34 * w, 'r']; p.hL = [-0.10, 1.14 + 0.11 * w, 0.42 + 0.32 * w, 'r']; p.eR = [-0.9, 0, -1]; p.eL = [0.8, -0.9, 0]; }); }],   // "they thrust their bayonets into the loop-holes, again and again, yelling"
    // running: the rifle held up in one hand, "shouting waves"; at the trail; with the arms over the head, out of the way of it
    runS: [16, 0, 0, function (f) { return pose(function (p) { stride(p, f, 0.36, 0.92, 0.30, 0.055); p.pel[3] = 0.08; p.tor[0] = 0.12; p.hd = [-0.24, 0, 0]; p.pel[1] += 0.045 * Math.abs(sin((f + 0.1) * TAU)); var c = cos(f * TAU), b = 0.03 * sin(f * TAU * 2); p.gun = { p: [-0.30, 1.80 + b, 0.10], d: [0.10, 0.55, 0.83], u: [0, 0.83, -0.55], on: 't' }; p.hR = [-0.30, 1.785 + b, 0.085, 't']; p.eR = [-1, -0.2, 0]; p.hL = [0.235, 1.06, 0.14 - 0.25 * c, 't']; }); }],
    runT: [16, 0, 0, function (f) { return pose(function (p) { stride(p, f, 0.36, 0.92, 0.30, 0.055); p.pel[3] = 0.10; p.tor[0] = 0.34; p.hd = [-0.30, 0, 0]; p.pel[1] += 0.045 * Math.abs(sin((f + 0.1) * TAU)); var c = cos(f * TAU); p.gun = TRAIL; p.hR = [-0.29, 0.875, 0.09, 't']; p.hL = [0.225, 1.06, 0.16 - 0.27 * c, 't']; }); }],
    runF: [16, 0, 0, function (f) { return pose(function (p) { stride(p, f, 0.38, 0.88, 0.26, 0.09); p.pel[3] = 0.12; p.tor[0] = 0.42; p.hd = [0.02, 0.12 * sin(f * TAU), 0]; p.pel[1] += 0.04 * Math.abs(sin((f + 0.1) * TAU)); var c = 0.03 * cos(f * TAU); p.hL = [0.095, 1.66 + c, 0.07, 't']; p.hR = [-0.095, 1.66 - c, 0.07, 't']; p.eL = [1, 0, 0.5]; p.eR = [-1, 0, 0.5]; p.kit = false; }); }],
    hurt: [16, 0, 0, function (f) { return pose(function (p) { stride(p, f, 0.62, 0.46, 0.05, 0.08); p.tor = [0.30, 0.18, 0.12]; p.hd = [0.12, 0.10, 0.14]; p.pel[1] -= 0.05 * Math.max(0, sin(f * TAU)); p.hL = [-0.12, 1.26, 0.20, 't']; p.eL = [1, -0.6, 0.2]; p.hR = [-0.27, 1.02, 0.14, 't']; p.eR = [-1, -0.2, -0.3]; p.kit = false; }); }],   // back, a hand to the shoulder that was hit
    // ---- shot, and lying in other ways
    fallD: [22, 0.85, 1, falls(sprawled, true)], fallE: [22, 1.0, 1, falls(onSide, true)], fallF: [22, 1.15, 1, falls(spread, false)],
    // flat in the street, the arms over the head; or low in a heap, "piled in the gutters, heaped up behind telephone-poles"
    proneB: [2, 9, 0, function () { return pose(function (p) { flat(p); p.gun = null; }); }],
    proneC: [2, 9, 0, function () { return pose(function (p) { curled(p); p.gun = null; p.hL = [0.12, 1.60, 0.10, 't']; p.hR = [-0.10, 1.64, 0.10, 't']; p.eL = [0.5, -0.2, 1]; p.eR = [-0.5, -0.2, 1]; p.hd = [0.50, 0, 0]; }); }],
    cower: [16, 6, 0, function (f) { return pose(function (p) { breathe(p, f, 1.5); p.pel = [0, -0.62, -0.10, 0.22, 0, 0.04]; p.tor[0] += 0.80; p.hd = [0.30 - 0.42 * hold(f, 0.42, 0.50, 0.62, 0.72), 0.45 * hold(f, 0.44, 0.52, 0.60, 0.70), 0]; p.fL = [0.13, ANK, 0.12, 'r']; p.fR = [-0.13, 0.12, -0.16, 'r']; p.kL = [0.2, 0.3, 1]; p.kR = [-0.2, -0.2, 1]; p.hL = [0.105, 1.64, 0.06, 't']; p.hR = [-0.105, 1.64, 0.06, 't']; p.eL = [1, 0, 0.6]; p.eR = [-1, 0, 0.6]; p.kit = false; }); }],
    // ---- round a fire
    squatB: [16, 5, 0, function (f) { return pose(function (p) { var r = sin(f * TAU * 6) * hold(f, 0.05, 0.12, 0.55, 0.65); p.pel = [0, -0.60, -0.10, 0.10, 0, 0]; p.tor = [0.26, 0.10, 0]; p.hd = [0.02, 0.30 * sin(f * TAU), 0]; p.fL = [0.14, ANK, 0.10, 'r']; p.fR = [-0.14, ANK, 0.06, 'r']; p.kL = [0.25, 0.3, 1]; p.kR = [-0.25, 0.3, 1]; p.hL = [0.030, 0.70, 0.44 + 0.02 * r, 'r']; p.hR = [-0.030, 0.70, 0.44 - 0.02 * r, 'r']; p.kit = false; }); }],
    squatC: [20, 7, 0, function (f) { return pose(function (p) { var g = hold(f, 0.10, 0.18, 0.28, 0.38) + hold(f, 0.60, 0.68, 0.76, 0.86); p.pel = [0, -0.62, -0.08, 0.06, 0, 0]; p.tor = [0.30, -0.10, 0]; p.hd = [0.05 * g, -0.35 + 0.30 * sin(f * TAU), 0]; p.fL = [0.15, ANK, 0.08, 'r']; p.fR = [-0.14, ANK, 0.10, 'r']; p.kL = [0.3, 0.3, 1]; p.kR = [-0.3, 0.3, 1]; p.hR = mix([-0.16, 1.02, 0.34, 't'], [-0.035, 1.525, 0.170, 't'], g); p.eR = [-0.6, -1, 0.1]; p.hL = [0.16, 1.00, 0.34, 't']; p.eL = [0.6, -1, 0]; p.kit = false; }); }],
    // in the street: a hand out for the papers, "tearing at each other like animals"; up again and "to dust their clothes"; the rifle over the head
    grab: [16, 1.5, 0, function (f) { return pose(function (p) { var a = sin(f * TAU), b = sin(f * TAU + 2.2); p.tor = [0.28, 0.14 * a, 0.05 * b]; p.hd = [-0.22, 0.10 * b, 0]; p.hR = [-0.15, 1.56 + 0.10 * a, 0.50 + 0.07 * b, 't']; p.hL = [0.17, 1.44 + 0.10 * b, 0.46 + 0.09 * a, 't']; p.eR = [-1, -0.5, 0]; p.eL = [1, -0.5, 0]; p.fL = [0.12, ANK, 0.20, 'r']; p.fR = [-0.13, ANK + 0.02, -0.16, 'r']; p.pel[1] = -0.03; p.pel[0] = 0.02 * b; p.kit = false; }); }],
    dust: [24, 4.8, 0, function (f) { return pose(function (p) { var k = hold(f, 0.44, 0.54, 0.86, 0.98), a = sin(f * TAU * 7); p.tor = [0.14 + 0.62 * k, 0.10, 0]; p.hd = [0.34, 0.16 * (1 - k), 0]; p.pel = [0, -0.05 * k, -0.10 * k, 0.10 * k, 0, 0]; p.hL = mix([0.17, 1.16, 0.32, 't'], [0.15, 0.92, 0.30, 't'], k); p.eL = [0.9, -0.8, 0]; p.hR = mix([0.10, 1.26 + 0.07 * a, 0.34, 't'], [-0.12, 0.90 + 0.09 * a, 0.36, 't'], k); p.eR = [-0.9, -0.7, 0]; p.fL = [0.12, ANK, 0.06, 'r']; p.kit = false; }); }],
    dive: [24, 0.9, 1, falls(flat, true)], getup: [24, 1.9, 1, function (f) { return falls(flat, true)(1 - f); }],
    cheerR: [16, 1.3, 0, function (f) { return pose(function (p) { var q = 0.5 + 0.5 * sin(f * TAU), b = 0.10 * q; p.gun = { p: [-0.27, 1.76 + b, 0.08], d: [0.22, 0.86, 0.46], u: [0, 0.46, -0.86], on: 't' }; p.hR = [-0.27, 1.745 + b, 0.065, 't']; p.eR = [-1, -0.2, 0]; p.hL = [0.27, 1.02, 0.06, 't']; p.eL = [1, 0, -0.6]; p.hd = [-0.20, -0.08, 0.05]; p.tor = [-0.05, 0.12 * q, 0.04 * q]; p.pel[1] = 0.02 * q; }); }],
    seatbell: [16, 0.8, 0, function (f) { return pose(function (p) { sitting(p); var a = sin(f * TAU * 2); p.tor[0] += 0.10; p.hR = [-0.30 + 0.07 * a, 1.47, 0.32, 't']; p.eR = [-1, -0.8, 0]; p.hd = [-0.10, 0.22 * sin(f * TAU), 0]; }); }],   // "Kameniev jangled the bell"
    // ---- serving a gun: at the sight; a round carried up; the arm for "fire"; the ears as it goes. A machine gun: at the grips, and the belt
    gunlay: [16, 4, 0, function (f) { return pose(function (p) { p.pel = [0, -0.30, 0, 0.12, 0, 0]; p.tor = [0.42, 0.04 * sin(f * TAU), 0]; p.hd = [-0.30, 0.06, 0.08 * sin(f * TAU)]; p.fL = [0.14, ANK, 0.22, 'r']; p.fR = [-0.15, ANK, -0.18, 'r']; p.kL = [0.3, 0, 1]; p.kR = [-0.3, 0, 1]; p.hL = [0.18, 1.18 + 0.05 * sin(f * TAU), 0.46, 't']; p.hR = [-0.10, 1.10 + 0.05 * cos(f * TAU * 2), 0.46, 't']; p.eL = [1, -0.4, 0]; p.eR = [-1, -0.4, 0]; p.kit = false; }); }],
    guncmd: [16, 3, 0, function (f) { return pose(function (p) { breathe(p, f); p.hR = [-0.24, 1.92 + 0.008 * sin(f * TAU * 4), 0.04, 't']; p.eR = [-1, 0, 0.2]; p.hL = [0.245, 0.99, 0.02, 't']; p.eL = [1, 0, -0.6]; p.hd = [-0.06, -0.10, 0]; p.fL = [0.14, ANK, 0.08, 'r']; p.kit = false; }); }],
    gunears: [12, 2, 0, function (f) { return pose(function (p) { p.pel = [0, -0.14, -0.03, 0.05, 0.3, 0]; p.tor = [0.26, 0.25, 0]; p.hd = [0.24, 0.15 + 0.02 * sin(f * TAU), 0]; p.fL = [0.14, ANK, 0.12, 'r']; p.fR = [-0.14, ANK, -0.12, 'r']; p.hL = [0.115, 1.575, 0.03, 't']; p.hR = [-0.115, 1.575, 0.03, 't']; p.eL = [1, -0.1, 0.3]; p.eR = [-1, -0.1, 0.3]; p.kit = false; }); }],
    mgfire: [12, 0.36, 0, function (f) { return pose(function (p) { var i = sin(f * TAU * 3), k = 0.006 * i; p.pel = [0, -0.44, -0.10, 0.05, 0, 0]; p.fL = [0.17, ANK, 0.26, 'r']; p.fR = [-0.14, 0.125, -0.40, 'r']; p.kR = [-0.3, -1, 0.35]; p.kL = [0.3, 0.5, 1]; p.tor = [0.34 + k, 0, 0]; p.hd = [-0.26, 0, 0.02]; p.hL = [0.085, 0.72 + k, 0.36 + k, 'r']; p.hR = [-0.085, 0.72 + k, 0.36 + k, 'r']; p.eL = [1, -0.3, 0]; p.eR = [-1, -0.3, 0]; p.kit = false; }); }],
    mgscan: [16, 5, 0, function (f) { return pose(function (p) { breathe(p, f); p.pel = [0, -0.44, -0.10, 0.05, 0, 0]; p.fL = [0.17, ANK, 0.26, 'r']; p.fR = [-0.14, 0.125, -0.40, 'r']; p.kR = [-0.3, -1, 0.35]; p.kL = [0.3, 0.5, 1]; p.tor[0] += 0.18; p.hd = [-0.20, 0.55 * sin(f * TAU), 0]; p.hL = [0.085, 0.72, 0.36, 'r']; p.hR = [-0.085, 0.72, 0.36, 'r']; p.eL = [1, -0.3, 0]; p.eR = [-1, -0.3, 0]; p.kit = false; }); }],
    mgfeed: [16, 1.6, 0, function (f) { return pose(function (p) { kneelAt(p); p.gun = null; var a = sin(f * TAU); p.tor = [0.30, 0.30, 0]; p.hd = [-0.05, 0.10 + 0.10 * a, 0]; p.hL = [0.20, 0.66 + 0.03 * a, 0.48, 'r']; p.hR = [0.02, 0.56 - 0.03 * a, 0.44, 'r']; p.eL = [0.9, -0.5, 0]; p.eR = [-0.9, -0.5, 0]; p.kit = false; }); }]
  };

  // those seen both ways round, so that two neighbours at the same thing are not each other's copies: name + 'M'
  ['standD', 'standE', 'standF', 'standG', 'talkA', 'talkB', 'talkC', 'talkD', 'talkE', 'point', 'cheerB', 'jeer', 'jeerB', 'seatC', 'seatD', 'seatE', 'seatF', 'seatcry', 'cower', 'grab', 'dust'].forEach(function (k) {
    var c = CLIPS[k]; CLIPS[k + 'M'] = [c[0], c[1], c[2], function (f) { return flip(c[3](f)); }];
  });

  // ---------- solving them ----------
  function mat(p, r) { return new THREE.Matrix4().compose(new V3(p[0], p[1], p[2]), new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2], 'YXZ')), new V3(1, 1, 1)); }
  function about(piv, r, off) { return mat([piv[0] + (off ? off[0] : 0), piv[1] + (off ? off[1] : 0), piv[2] + (off ? off[2] : 0)], r).multiply(new THREE.Matrix4().makeTranslation(-piv[0], -piv[1], -piv[2])); }
  function along(at, d, fwd, rest) {   // a part that hung from `rest` straight down, now from `at` along d, its front toward fwd
    var y = d.clone().negate().normalize(), z = fwd.clone().addScaledVector(y, -fwd.dot(y)); if (z.lengthSq() < 1e-5) z.set(0, 0.01, 1).addScaledVector(y, -y.z); z.normalize();
    var x = new V3().crossVectors(y, z), M = new THREE.Matrix4().makeBasis(x, y, z); M.setPosition(at);
    return M.multiply(new THREE.Matrix4().makeTranslation(-rest[0], -rest[1], -rest[2]));
  }
  function reach(A, T, a, b, pole) {   // [the elbow or knee, the wrist or ankle]: bent toward the pole
    var D = T.clone().sub(A), L = Math.max(Math.abs(a - b) + 0.02, Math.min(a + b - 0.004, D.length() || 1e-3)), u = D.normalize(), c = (a * a + L * L - b * b) / (2 * a * L), q = pole.clone().addScaledVector(u, -pole.dot(u));
    if (q.lengthSq() < 1e-6) q.set(0, 0, 1); q.normalize();
    return [A.clone().addScaledVector(u, a * c).addScaledVector(q, a * Math.sqrt(Math.max(0, 1 - c * c))), A.clone().addScaledVector(u, L)];
  }
  var ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  function solve(p) {
    var B = [], K = BONE, pel = about([0, 0.93, 0], [p.pel[3], p.pel[4], p.pel[5]], p.pel), tor = pel.clone().multiply(about([0, WAIST, 0], p.tor)), head = tor.clone().multiply(about([0, NECK, 0], p.hd));
    B[K.pel] = pel; B[K.tor] = tor; B[K.head] = head;
    function pt(v, M) { var q = new V3(v[0], v[1], v[2]); return M ? q.applyMatrix4(M) : q; }
    function dir(v, M) { return new V3(v[0], v[1], v[2]).transformDirection(M); }
    [[1, p.hL, p.eL, K.uaL, K.faL, K.kitL], [-1, p.hR, p.eR, K.uaR, K.faR, K.kitR]].forEach(function (a) {
      var s = a[0], S = [SHO[0] * s, SHO[1], SHO[2]], A = pt(S, tor), T = pt(a[1], a[1][3] === 't' ? tor : null), pole = dir(a[2], a[1][3] === 't' ? tor : pel), r = reach(A, T, ELB, WRI, pole), f = dir([0, 0, 1], tor);
      var d1 = r[0].clone().sub(A), d2 = r[1].clone().sub(r[0]), up = dir([0, 1, 0], tor);
      function front(d) { return Math.abs(d.clone().normalize().dot(f)) > 0.8 ? up : f; }
      B[a[3]] = along(A, d1, front(d1), S); B[a[4]] = along(r[0], d2, front(d2), [S[0], S[1] - ELB, S[2]]);
      // the notebook lies flat in the hand, the cane hangs from it whatever the arm does
      B[a[5]] = !p.kit ? ZERO : new THREE.Matrix4().makeTranslation(r[1].x - S[0], r[1].y - (S[1] - ELB - WRI), r[1].z - S[2]);
    });
    B[K.card] = p.card ? B[K.faR].clone().multiply(about([-SHO[0], SHO[1] - ELB - WRI, 0], [0, 0, 0])) : ZERO;
    var fwd = [], thighs = [];
    [[1, p.fL, p.kL, K.thL, K.shL], [-1, p.fR, p.kR, K.thR, K.shR]].forEach(function (a) {
      var s = a[0], H = [HIP[0] * s, HIP[1], HIP[2]], A = pt(H, pel), T = pt(a[1], a[1][3] === 'p' ? pel : null), r = reach(A, T, THI, SHI, dir(a[2], a[1][3] === 'p' ? pel : new THREE.Matrix4())), d1 = r[0].clone().sub(A), d2 = r[1].clone().sub(r[0]);
      var toe = dir([sin(p.toe * s), 0, cos(p.toe)], a[1][3] === 'p' ? pel : new THREE.Matrix4().makeRotationY(p.pel[4]));
      B[a[3]] = along(A, d1, dir([0, 0, 1], pel).addScaledVector(dir([0, 1, 0], pel), Math.max(0, d1.clone().normalize().dot(dir([0, 0, 1], pel)))), H); B[a[4]] = along(r[0], d2, Math.abs(d2.clone().normalize().dot(toe)) > 0.85 ? new V3(0, -1, 0) : toe, [H[0], H[1] - THI, H[2]]);
      var l = d1.applyMatrix4(new THREE.Matrix4().extractRotation(pel).invert()); fwd.push(Math.atan2(l.z, -l.y));
    });
    // the skirts of the coat go as far as the thigh pushes them
    var af = Math.max(0, fwd[0], fwd[1]), ab = Math.min(0, fwd[0], fwd[1]), hang = p.pel[3];
    af = Math.min(1.45, af * (af > 0.9 ? 0.93 : 0.80)) * (p.sk > 0.4 ? 1 : 0.9); ab = Math.max(-0.9, ab * 0.85);
    B[K.skF] = pel.clone().multiply(about([0, 0.97, 0.03], [-af + (Math.abs(hang) < 0.6 ? -hang * 0.5 : 0), 0, 0])); B[K.skB] = pel.clone().multiply(about([0, 0.97, -0.03], [-ab + (Math.abs(hang) < 0.6 ? -hang * 0.5 : 0), 0, 0]));
    B[K.loF] = B[K.skF].clone().multiply(about([0, 0.52, 0.14], [af * 0.86, 0, 0])); B[K.loB] = B[K.skB].clone().multiply(about([0, 0.52, -0.14], [ab * 0.5 + (af > 0.9 ? 0.0 : 0), 0, 0]));
    if (p.gun) {
      var G = p.gun, on = G.on === 't' ? tor : new THREE.Matrix4(), y = dir(G.d, on).normalize(), z = dir(G.u, on), M = new THREE.Matrix4(); z.addScaledVector(y, -z.dot(y)).normalize();
      M.makeBasis(new V3().crossVectors(y, z), y, z); M.setPosition(pt(G.p, on)); B[K.gun] = M;
    } else B[K.gun] = ZERO;
    return B;
  }
  var FOLD = 1024;   // the table's rows, in columns of so many: no taller than any device takes
  var ROWS = {}, TABLE = null, NROW = 0;   // name: {at: its first row, n, sec, once}
  function poseTable() {
    if (TABLE) return TABLE;
    var data = [], row = 0, seen = [];
    Object.keys(CLIPS).forEach(function (k) {
      var c = CLIPS[k], n = c[0]; ROWS[k] = { at: row, n: n, sec: c[1], once: !!c[2], gait: !c[1] };
      for (var i = 0; i < n; i++) { seen.push(solve(c[3](c[2] ? i / (n - 1) : i / n))); row++; }
    });
    NROW = row; var wide = NB * 3 * Math.ceil(NROW / FOLD); data = new Float32Array(wide * FOLD * 4);
    seen.forEach(function (B, r) { B.forEach(function (M, b) { var e = M.elements, o = ((r % FOLD) * wide + Math.floor(r / FOLD) * NB * 3 + b * 3) * 4; for (var k = 0; k < 3; k++) { data[o + k * 4] = e[k]; data[o + k * 4 + 1] = e[4 + k]; data[o + k * 4 + 2] = e[8 + k]; data[o + k * 4 + 3] = e[12 + k]; } }); });
    TABLE = new THREE.DataTexture(data, wide, FOLD, THREE.RGBAFormat, THREE.FloatType); TABLE.needsUpdate = true;
    return TABLE;
  }
  // where a rifle's muzzle is in each firing pose (model metres, facing +z)
  var MUZZLE = (function () {
    var o = {}; [['aim', pose(aimAt)], ['kneel', pose(kneelAt)], ['aimC', pose(crouchAt)], ['aimU', pose(raised(aimAt, 0.30))], ['kneelU', pose(raised(kneelAt, 0.30))], ['lie', pose(lieAt)], ['charge', pose(function (p) { charging(p, 0); })]].forEach(function (q) { var v = new V3(0, 0.95, 0.036).applyMatrix4(solve(q[1])[BONE.gun]); o[q[0]] = [v.x, v.y, v.z]; }); return o;
  })();

  var FIG_OPTS = {
    soldier: ({ coat: C.shinel, len: 'long', hat: 'papakha', hatCol: C.furGrey, rifle: true, skatka: '#5c5747' }),
    soldier2: ({ coat: C.shinel, len: 'long', hat: 'furazhka', hatCol: C.khaki, rifle: true, skatka: '#5c5747' }),
    soldier3: ({ coat: C.shinel, len: 'long', hat: 'papakha', hatCol: '#8a8580', rifle: true }),
    yunker: ({ coat: C.yunker, len: 'long', hat: 'furazhka', hatCol: '#5a5a55', band: C.red, rifle: true, boards: C.red }),
    yunker0: ({ coat: C.yunker, len: 'long', hat: 'furazhka', hatCol: '#5a5a55', band: C.red, boards: C.red }),   // disarmed
    officer: ({ coat: C.officer, len: 'long', hat: 'furazhka', hatCol: '#62604f', band: C.red, boards: C.gold, sabre: true, beltCol: '#5a3d26' }),
    sailor: ({ coat: C.navy, len: 'short', hat: 'sailor', hatCol: '#141518', rifle: true, beltCol: C.black, collar: '#dcdde2' }),   // the striped vest at the neck
    sailor2: ({ coat: C.navy, len: 'mid', hat: 'sailor', hatCol: C.navy, rifle: true, belts: C.brass, beltCol: C.black }),
    redguard: ({ coat: '#2e2b27', len: 'mid', legs: '#24221f', hat: 'cap', hatCol: '#3b3732', rifle: true, armband: C.red, beltCol: C.leather }),
    redguard2: ({ coat: '#3a3833', len: 'short', legs: '#2a2825', hat: 'cap', hatCol: '#2d2b28', rifle: true, armband: C.red, skatka: '#4a4339' }),
    cossack: ({ coat: '#5f5b49', len: 'long', legs: '#252c42', hat: 'papakha', hatCol: C.fur, rifle: true, lampas: C.red, sabre: true }),
    cossack0: ({ coat: '#5f5b49', len: 'long', legs: '#252c42', hat: 'papakha', hatCol: C.fur, lampas: C.red }),   // a prisoner: no rifle, no sabre
    womansoldier: ({ coat: C.shinel, len: 'long', hat: 'papakha', hatCol: '#cfcac0', rifle: true, skatka: '#5c5747' }),
    worker: ({ coat: '#4a443b', len: 'short', legs: '#2c2a27', hat: 'cap', hatCol: '#37332e' }),
    worker2: ({ coat: '#353531', len: 'mid', legs: '#272522', hat: 'cap', hatCol: '#454038', beard: '#4e3f30' }),
    workerwoman: ({ coat: '#5a4a40', len: 'short', skirt: '#35302d', hat: 'scarf', hatCol: '#a03a2c', belt: false }),
    workerwoman2: ({ coat: '#3f3f45', len: 'short', skirt: '#2c2a2a', hat: 'scarf', hatCol: '#d2cbbb', belt: false }),
    bourgeois: ({ coat: '#1e1d1c', len: 'long', legs: '#2f2f31', hat: 'bowler', hatCol: '#141414', collar: '#4e3b2d', belt: false, cane: true }),
    bourgeois2: ({ coat: '#2b2a2f', len: 'long', legs: '#25252a', hat: 'fedora', hatCol: '#3a3632', collar: '#5c4838', belt: false }),
    bourgeoiswoman: ({ coat: '#3b2b38', len: 'long', skirt: '#2d2530', hat: 'ladyhat', hatCol: '#1d1b1f', band: '#d6cdb9', collar: '#5a4636', belt: false }),
    intelligent: ({ coat: '#2d3340', len: 'long', legs: '#262a33', hat: 'furazhka', hatCol: '#22293b', band: '#6f8fb8', belt: false }),
    peasant: ({ coat: '#7b6d5a', len: 'long', legs: '#c2b79c', boots: '#a88e5c', hat: 'fur', hatCol: '#56473a', beard: '#6b5944', sash: '#9b2a20', belt: false }),   // foot-cloths, bast shoes
    // a woman speaker: "slight, pale, with spectacles and hair drawn flatly down" (Spiridonova)
    intelligentka: ({ coat: '#2b2b33', len: 'long', skirt: '#24242a', hat: 'none', collar: '#e2dccf', belt: false }),
    child: ({ coat: '#4a443b', len: 'short', legs: '#2c2a27', hat: 'cap', hatCol: '#37332e', belt: false }),
    reed: ({ coat: '#25221f', len: 'long', legs: '#1f1d1b', hat: 'fedora', hatCol: '#2a2724', band: '#111', belt: false, notebook: true, scarfNeck: '#cfc7b4' })
  };
  // who drives, and the man on a cavalry horse: only ever part of a vehicle or a mount
  var CREW = {
    chauffeur: person({ coat: '#2f2b27', len: 'mid', legs: '#26231f', hat: 'furazhka', hatCol: '#33302a', beltCol: C.black }),
    coachman: person({ coat: '#26314a', len: 'long', hat: 'fur', hatCol: '#2a2522', beard: '#5a4632', sash: '#8a2f27', belt: false }),
    cossack: person(FIG_OPTS.cossack)
  };
  var FIG = {};
  Object.keys(FIG_OPTS).forEach(function (k) { FIG[k] = person(FIG_OPTS[k]); PLAIN = true; FIG[k + '~'] = person(FIG_OPTS[k]); PLAIN = false; });   // '~': as seen from far off
  var FIG_SCALE = { womansoldier: 0.94, workerwoman: 0.94, workerwoman2: 0.94, bourgeoiswoman: 0.95, intelligentka: 0.94, child: 0.62 };
  // a type's variants, so a body of men is not a row of clones
  var VARIANTS = { soldier: ['soldier', 'soldier2', 'soldier3'], sailor: ['sailor', 'sailor2'], redguard: ['redguard', 'redguard2'], worker: ['worker', 'worker2'],
    workerwoman: ['workerwoman', 'workerwoman2'], bourgeois: ['bourgeois', 'bourgeois2'] };

  // ---------- animals and vehicles ----------
  // The kit's moving parts, turned in the vertex shader about a hinge of their own: 1 and 2 the upper and lower half
  // of a horse's leg, 3 a wheel, 4 a horse's neck and head, 5 cloth. hinge() says where: y, z, then a wheel's
  // radius or a knee's height, then a leg's place in the stride (0..1); it holds for what is modelled after it.
  Model.prototype.fill = function () { var h = this.hv || [0, 0, 0, 0]; this.v = this.v || []; while (this.v.length < this.a.length * 4) this.v.push(h[0], h[1], h[2], h[3]); return this; };
  Model.prototype.hinge = function (y, z, r, ph) { this.fill(); this.hv = [y || 0, z || 0, r || 0, ph || 0]; return this; };
  // what fn models, turned by rx about the x axis and set down at x, y, z
  Model.prototype.turned = function (fn, rx, x, y, z) {
    var t = new Model(), c = Math.cos(rx), s = Math.sin(rx), i; fn(t);
    for (i = 0; i < t.p.length; i += 3) {
      this.p.push(t.p[i] + x, t.p[i + 1] * c - t.p[i + 2] * s + y, t.p[i + 1] * s + t.p[i + 2] * c + z);
      this.n.push(t.n[i], t.n[i + 1] * c - t.n[i + 2] * s, t.n[i + 1] * s + t.n[i + 2] * c);
    }
    for (i = 0; i < t.c.length; i++) this.c.push(t.c[i]);
    for (i = 0; i < t.a.length; i++) this.a.push(t.a[i]);
    return this;
  };
  // a rounded body lying along z: rings [z, half-width, half-height, centre y]
  Model.prototype.along = function (col, rows, seg, part) { return this.turned(function (t) { t.loft(col, rows.map(function (r) { return [r[0], r[1], r[2], -(r[3] || 0)]; }), seg, part); }, Math.PI / 2, 0, 0, 0); };
  // a side view [[z, y], ...] cut out w wide, its middle at x
  Model.prototype.slab = function (col, pts, w, x, part) {
    var g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(function (q) { return new THREE.Vector2(q[0], q[1]); })), { depth: w, bevelEnabled: false });
    return this.put(g.index ? g.toNonIndexed() : g, col, (x || 0) + w / 2, 0, 0, 1, 1, 1, 0, -Math.PI / 2, 0, part);
  };
  var HOOP = {};
  // a wheel at x, its axle r above the ground: a tyre, spokes and a hub, all turning
  function wheel(m, x, z, r, w, o) {
    o = o || {}; var t = o.tyre || 0.07, k = [r, t].join(','), g = HOOP[k] || (HOOP[k] = new THREE.TorusGeometry(r - t / 2, t / 2, o.thin ? 4 : 6, 18).toNonIndexed()), y = (o.y || 0) + r;
    m.hinge(y, z, r); m.put(g, o.col || '#1b1a19', x, y, z, 1, 1, w / t, 0, Math.PI / 2, 0, 3);
    if (o.felloe) { var k2 = k + 'f', g2 = HOOP[k2] || (HOOP[k2] = new THREE.TorusGeometry(r - t - 0.02, 0.03, 4, 18).toNonIndexed()); m.put(g2, o.felloe, x, y, z, 1, 1, w * 0.7 / 0.06, 0, Math.PI / 2, 0, 3); }
    var n = o.spokes || 6, L = 2 * (r - t * 0.8), sw = o.sw || 0.045;
    for (var i = 0; i < n; i++) m.put(BOX, o.spoke || '#4a3b2b', x, y, z, sw * 0.8, L, sw, i * Math.PI / n, 0, 0, 3);
    m.cyl(o.hub || '#37322c', x, y, z, o.hubd || r * 0.32, w * 1.25, 10, 0, 0, Math.PI / 2, 3);
    m.hinge();
  }
  // one of the people of the map in a set pose, made part of a vehicle: a driver, a coachman, a rider
  function seated(m, fig, p, x, y, z, sc) {
    var B = solve(p), q = new V3(), nq = new V3(); m.fill();
    for (var i = 0; i < fig.a.length; i++) {
      var M = B[Math.round(fig.a[i])], j = i * 3; q.set(fig.p[j], fig.p[j + 1], fig.p[j + 2]).applyMatrix4(M).multiplyScalar(sc || 1); nq.set(fig.n[j], fig.n[j + 1], fig.n[j + 2]).transformDirection(M);
      m.p.push(q.x + x, q.y + y, q.z + z); m.n.push(nq.x, nq.y, nq.z); m.c.push(fig.c[j], fig.c[j + 1], fig.c[j + 2]); m.a.push(0);
    }
    return m;
  }
  function atWheel(p) { sitting(p); p.hL = [0.13, 1.14, 0.40, 't']; p.hR = [-0.13, 1.14, 0.40, 't']; p.eL = [0.8, -1, 0]; p.eR = [-0.8, -1, 0]; }
  function reins(p) { sitting(p); p.fL = [0.15, 0.10, 0.36, 'r']; p.fR = [-0.15, 0.10, 0.36, 'r']; p.hL = [0.08, 1.12, 0.36, 't']; p.hR = [-0.08, 1.12, 0.36, 't']; p.eL = [0.9, -1, -0.2]; p.eR = [-0.9, -1, -0.2]; }
  function astride(p) { p.tor[0] = 0.04; slung(p); p.fL = [0.355, 0.23, 0.10, 'r']; p.fR = [-0.355, 0.23, 0.10, 'r']; p.kL = [0.7, 0.3, 1]; p.kR = [-0.7, 0.3, 1]; p.hL = [0.06, 1.08, 0.33, 't']; p.eL = [0.8, -1, -0.2]; }

  function horse(col, o) {
    var m = new Model(), dark = shade(col, 0.42), leg = shade(col, 0.72); o = o || {};
    m.along(col, [[-0.80, 0.09, 0.14, 1.28], [-0.73, 0.20, 0.25, 1.25], [-0.50, 0.275, 0.32, 1.22], [-0.10, 0.285, 0.31, 1.17], [0.25, 0.265, 0.33, 1.19], [0.48, 0.225, 0.33, 1.21], [0.64, 0.14, 0.25, 1.20], [0.70, 0.05, 0.12, 1.18]], 12);
    m.loft(dark, [[0.60, 0.025, 0.035, -0.92], [0.85, 0.062, 0.070, -0.93], [1.20, 0.050, 0.055, -0.88], [1.42, 0.030, 0.040, -0.80]], 6);   // the tail
    m.hinge(1.30, 0.42);
    m.loft(col, [[1.10, 0.12, 0.20, 0.47], [1.36, 0.115, 0.215, 0.58], [1.60, 0.086, 0.160, 0.77], [1.80, 0.070, 0.125, 0.93], [1.90, 0.045, 0.085, 0.97]], 9, 4);
    m.turned(function (t) {   // the head, from the muzzle to the poll
      t.loft(shade(col, 0.6), [[0, 0.042, 0.045], [0.035, 0.062, 0.066], [0.12, 0.062, 0.070]], 8, 4); t.loft(col, [[0.12, 0.062, 0.070], [0.24, 0.064, 0.080], [0.40, 0.088, 0.125, -0.01], [0.53, 0.084, 0.115], [0.61, 0.045, 0.06]], 8, 4);
      t.ball(C.black, 0.078, 0.43, 0.055, 0.034, 4); t.ball(C.black, -0.078, 0.43, 0.055, 0.034, 4);
      t.box(C.leather, 0, 0.16, 0, 0.137, 0.022, 0.155, 0, 0, 0, 4); [-1, 1].forEach(function (s) { t.box(C.leather, 0.082 * s, 0.34, 0.01, 0.012, 0.36, 0.022, 0, 0, s * 0.06, 4); });   // the bridle
    }, -0.83, 0, 1.50, 1.42);
    [-1, 1].forEach(function (s) { m.box(col, 0.052 * s, 1.965, 0.985, 0.045, 0.12, 0.03, -0.15, 0, -0.12 * s, 4); });
    m.box(dark, 0, 1.76, 0.66, 0.045, 0.66, 0.10, 0.80, 0, 0, 4); m.box(dark, 0, 1.90, 1.045, 0.05, 0.16, 0.03, -0.7, 0, 0, 4);   // mane and forelock
    // the legs, in the order a walking horse puts them down
    [[0.135, 0.46, 0, 0], [-0.135, 0.46, 0.5, 0], [0.145, -0.60, 0.75, 1], [-0.145, -0.60, 0.25, 1]].forEach(function (l) {
      var x = l[0], z = l[1], hk = l[3] ? 0.54 : 0.50; m.hinge(1.06, z, hk, l[2]);
      if (l[3]) m.loft(col, [[hk - 0.02, 0.052, 0.062, z - 0.05, x], [0.74, 0.075, 0.110, z - 0.02, x], [0.95, 0.110, 0.185, z + 0.04, x], [1.22, 0.115, 0.215, z + 0.08, x * 0.9]], 7, 1);
      else m.loft(col, [[hk - 0.02, 0.050, 0.056, z, x], [0.74, 0.066, 0.080, z, x], [1.02, 0.090, 0.130, z - 0.02, x], [1.16, 0.080, 0.120, z - 0.03, x * 0.9]], 7, 1);
      m.loft(leg, [[0.09, 0.040, 0.048, z + 0.01, x], [0.17, 0.034, 0.040, z, x], [0.40, 0.036, 0.042, z - (l[3] ? 0.03 : 0), x], [hk + 0.01, 0.052, 0.060, z - (l[3] ? 0.05 : 0), x]], 6, 2);
      m.loft(C.black, [[0, 0.062, 0.074, z + 0.025, x], [0.10, 0.044, 0.052, z + 0.01, x]], 7, 2);
    });
    m.hinge();
    if (o.rider || o.saddle) {
      m.loft(o.cloth || '#3a3d4a', [[1.10, 0.292, 0.30, -0.06], [1.32, 0.285, 0.28, -0.06], [1.50, 0.17, 0.25, -0.06], [1.515, 0.03, 0.22, -0.06]], 10);   // the saddle-cloth
      m.box(C.leather, 0, 1.545, -0.06, 0.26, 0.09, 0.46); m.box(C.leather, 0, 1.60, 0.16, 0.18, 0.12, 0.07, -0.25); m.box(C.leather, 0, 1.60, -0.28, 0.24, 0.10, 0.07, 0.3);
      m.along(C.leather, [[0.10, 0.293, 0.325, 1.17], [0.15, 0.293, 0.325, 1.17]], 12);   // the girth
    }
    if (o.rider) {
      seated(m, o.rider, pose(astride), 0, 0.70, -0.05);
      [-1, 1].forEach(function (s) { m.rod(C.leather, [0.05 * s, 1.72, 0.32], [0.07 * s, 1.60, 1.30], 0.012, 3); m.rod(C.leather, [0.27 * s, 1.50, 0.02], [0.35 * s, 0.93, 0.04], 0.016, 3); m.box(C.steel, 0.355 * s, 0.86, 0.09, 0.11, 0.02, 0.07); });   // reins, stirrups
    }
    if (o.harness) {
      m.turned(function (t) { t.put(new THREE.TorusGeometry(0.24, 0.045, 6, 14).toNonIndexed(), C.leather, 0, 0, 0, 0.95, 1.25, 1, 0, 0, 0); }, -0.45, 0, 1.30, 0.52);   // the collar
      m.along(C.leather, [[-0.08, 0.295, 0.325, 1.175], [-0.02, 0.295, 0.325, 1.175]], 12); [-1, 1].forEach(function (s) { m.rod(C.leather, [0.25 * s, 1.18, 0.46], [0.36 * s, 0.95, -1.0], 0.026, 4); });
    }
    return m;
  }

  function lamp(m, x, y, z, d) { m.cyl(C.brass, x, y, z - 0.05, d, 0.12, 10, Math.PI / 2, 0, 0); m.cyl('#e9dfb8', x, y, z + 0.015, d * 0.86, 0.02, 10, Math.PI / 2, 0, 0); }
  // mudguards over a wheel at z, on both sides: a crown and two falling leaves
  function guards(m, col, x, z, r, w, front, back) {
    [-1, 1].forEach(function (s) {
      m.box(col, x * s, r * 2 + 0.10, z, w, 0.03, 0.44); m.box(col, x * s, r * 2 + 0.01, z + 0.35, w, 0.03, 0.32, 0.52);
      if (front) m.box(col, x * s, r * 2 - 0.17, z + 0.53, w, 0.03, 0.22, 1.05);
      m.box(col, x * s, r * 2 - 0.01, z - 0.37, w, 0.03, 0.36, -0.58); if (back) m.box(col, x * s, r * 1.45, z - 0.60, w, 0.03, 0.34, -1.0);
    });
  }
  // an Austin, the commonest in Petrograd: a box of plates on a lorry's chassis, two turrets side by side
  function armoured(col) {
    var m = new Model(), dk = shade(col, 0.72), lt = shade(col, 1.12), blk = '#211f1c', W = { tyre: 0.13, col: '#24221f', felloe: dk, spoke: dk, hub: dk, spokes: 6, sw: 0.075 };
    m.box(blk, 0, 0.60, 0, 0.86, 0.14, 4.5);
    m.slab(col, [[-2.12, 0.74], [-2.30, 1.18], [-2.10, 2.02], [0.42, 2.10], [0.96, 1.60], [0.96, 0.74]], 1.62);
    m.slab(dk, [[0.96, 0.80], [0.96, 1.56], [1.92, 1.40], [2.32, 1.12], [2.32, 0.76]], 1.00);
    m.slab(lt, [[0.90, 1.56], [0.96, 1.60], [1.94, 1.42], [1.92, 1.385]], 1.06);
    for (var i = 0; i < 5; i++) m.box(i % 2 ? dk : lt, 0, 0.82 + i * 0.062, 2.335, 0.80, 0.030, 0.05, 0.5);   // the radiator's louvres
    [-1, 1].forEach(function (s) {
      for (var i = 0; i < 4; i++) m.box(blk, 0.505 * s, 1.08, 1.18 + i * 0.2, 0.012, 0.26, 0.05, 0.2);   // the bonnet's
      m.box(dk, 0.815 * s, 1.36, 0.42, 0.03, 0.98, 0.66); m.box(blk, 0.835 * s, 1.62, 0.42, 0.012, 0.06, 0.24); m.box(blk, 0.835 * s, 1.30, 0.66, 0.02, 0.05, 0.10);   // a door, its slit and handle
      m.box(blk, 0.815 * s, 1.66, -0.9, 0.012, 0.05, 0.26); m.box(lt, 0.812 * s, 1.40, -1.32, 0.012, 1.10, 0.05); m.box(lt, 0.812 * s, 2.0, -0.85, 0.014, 0.05, 2.45); m.box(lt, 0.812 * s, 0.80, -0.6, 0.014, 0.05, 3.0);   // strapped seams
      m.box(dk, 0.36 * s, 1.87, 0.715, 0.46, 0.27, 0.05, -0.83); m.box(blk, 0.36 * s, 1.88, 0.745, 0.26, 0.05, 0.03, -0.83);   // the driver's flaps
      m.box(dk, 0.92 * s, 0.60, 0.02, 0.28, 0.05, 1.62); m.cyl(col, 0.92 * s, 0.75, -0.25, 0.22, 0.62, 10, Math.PI / 2, 0, 0);   // running-boards, a box and a tank
      var x = 0.50 * s, z = -0.98;
      m.frustum(col, x, 2.05, z, 0.98, 0.98, 0.52, 16); m.frustum(lt, x, 2.57, z, 1.00, 0.86, 0.05, 16); m.box(dk, x, 2.635, z - 0.1, 0.42, 0.03, 0.40);
      m.box(dk, x - 0.15, 2.36, z + 0.52, 0.03, 0.34, 0.24); m.box(dk, x + 0.15, 2.36, z + 0.52, 0.03, 0.34, 0.24); m.box(blk, x, 2.36, z + 0.47, 0.27, 0.30, 0.06);   // the gun's cheeks
      m.cyl('#2d2c28', x, 2.38, z + 0.72, 0.115, 0.52, 10, Math.PI / 2, 0, 0); m.cyl(blk, x, 2.38, z + 0.99, 0.05, 0.08, 8, Math.PI / 2, 0, 0);
      m.box(blk, x + 0.47 * s, 2.40, z, 0.05, 0.05, 0.20);
      wheel(m, 0.86 * s, 1.50, 0.47, 0.15, W); wheel(m, 0.83 * s, -1.45, 0.47, 0.15, W); wheel(m, 0.99 * s, -1.45, 0.47, 0.12, W);
      lamp(m, 0.62 * s, 1.24, 2.16, 0.22);
    });
    guards(m, dk, 0.90, 1.50, 0.47, 0.32, true, true); guards(m, dk, 0.95, -1.45, 0.47, 0.36, false, true);
    m.box(blk, 0, 1.45, -2.24, 0.70, 0.10, 0.05, -0.18); m.box(dk, 0, 1.40, -2.235, 0.78, 0.86, 0.03, -0.17);
    m.cyl('#3a332c', 0.55, 0.52, -1.5, 0.08, 1.5, 6, Math.PI / 2, 0, 0);
    return m;
  }
  // a motor-truck of the war: an open cab under a canopy, its driver, a planked bed
  function truck(col) {
    var m = new Model(), dk = shade(col, 0.78), lt = shade(col, 1.15), blk = '#1c1b1a', W = { tyre: 0.10, col: '#22211f', felloe: '#4d4636', spoke: '#56503e', spokes: 5, sw: 0.07 };
    [-0.36, 0.36].forEach(function (x) { m.box(blk, x, 0.68, -0.1, 0.09, 0.15, 5.1); });
    m.slab(col, [[1.46, 0.80], [1.46, 1.52], [2.40, 1.42], [2.40, 0.80]], 0.92); m.slab(lt, [[1.44, 1.52], [1.46, 1.57], [2.42, 1.46], [2.42, 1.42]], 0.80);
    m.box('#8f7a4a', 0, 1.09, 2.43, 0.92, 0.72, 0.07); m.box('#26241f', 0, 1.06, 2.47, 0.76, 0.56, 0.02); m.cyl('#8f7a4a', 0, 1.49, 2.40, 0.12, 0.08, 8);
    for (var i = 0; i < 6; i++) m.box('#4a463a', -0.30 + i * 0.12, 1.06, 2.485, 0.015, 0.54, 0.01);
    [-1, 1].forEach(function (s) { for (var i = 0; i < 4; i++) m.box(blk, 0.465 * s, 1.14, 1.68 + i * 0.16, 0.012, 0.30, 0.04, 0.2); });
    m.slab(dk, [[0.52, 0.80], [0.52, 1.62], [0.60, 1.62], [0.66, 1.18], [1.10, 1.14], [1.10, 0.92], [1.50, 0.88], [1.50, 0.80]], 1.56);   // the seat and floor
    m.box('#3a2c20', 0, 1.20, 0.86, 1.40, 0.10, 0.46); m.box('#3a2c20', 0, 1.44, 0.63, 1.40, 0.42, 0.09, 0.08);
    m.box(dk, 0, 1.36, 1.47, 1.46, 0.42, 0.05); m.box(dk, 0, 2.33, 0.98, 1.62, 0.05, 1.32, 0.03); [-0.76, 0.76].forEach(function (x) { m.rod(blk, [x, 1.0, 1.46], [x, 2.34, 1.58], 0.045, 5); m.rod(blk, [x, 1.5, 0.55], [x, 2.32, 0.42], 0.045, 5); });
    m.turned(function (t) { t.put(new THREE.TorusGeometry(0.20, 0.016, 5, 14).toNonIndexed(), blk, 0, 0, 0, 1, 1, 1, 0, 0, 0); }, -0.75, -0.34, 1.56, 1.24); m.rod(blk, [-0.34, 1.56, 1.24], [-0.34, 1.15, 1.52], 0.03, 5);
    seated(m, CREW.chauffeur, pose(atWheel), -0.34, 0.76, 0.84);
    m.box('#6d5f45', 0, 0.96, -1.08, 1.98, 0.07, 3.36); [-0.6, 0.6].forEach(function (x) { m.box('#54472f', x, 0.86, -1.08, 0.12, 0.13, 3.3); });
    [-1, 1].forEach(function (s) {
      for (var i = 0; i < 2; i++) m.box(i ? col : dk, 0.985 * s, 1.12 + i * 0.22, -1.08, 0.045, 0.20, 3.36);
      [-2.6, -1.6, -0.55, 0.5].forEach(function (z) { m.box(blk, 1.015 * s, 1.18, z, 0.035, 0.50, 0.07); });
      wheel(m, 0.80 * s, 1.80, 0.46, 0.14, W); wheel(m, 0.76 * s, -1.60, 0.48, 0.14, W); wheel(m, 0.92 * s, -1.60, 0.48, 0.14, W); lamp(m, 0.62 * s, 1.18, 2.30, 0.20);
      m.box(dk, 0.80 * s, 1.03, 1.80, 0.26, 0.03, 0.62); m.box(dk, 0.80 * s, 0.86, 1.36, 0.26, 0.03, 0.44, -0.75);
    });
    [0, 1].forEach(function (i) { m.box(i ? col : dk, 0, 1.12 + i * 0.22, -2.75, 2.0, 0.20, 0.045); m.box(dk, 0, 1.12 + i * 0.22, 0.60, 2.0, 0.20, 0.045); });
    return m;
  }
  // an open touring car, its hood folded at the back, its driver on the right
  function car(col) {
    var m = new Model(), dk = shade(col, 0.6), lt = shade(col, 1.5), seat = '#4a3324', W = { tyre: 0.09, col: '#262422', felloe: '#4b3a26', spoke: '#6b5334', spokes: 6, sw: 0.035 };
    m.box(dk, 0, 0.55, 0.05, 0.80, 0.12, 3.7);
    m.slab(col, [[-1.55, 0.62], [-1.72, 0.80], [-1.66, 1.24], [-1.50, 1.26], [-1.38, 1.02], [-0.42, 0.98], [-0.30, 1.16], [-0.14, 1.16], [-0.05, 0.96], [0.72, 0.98], [0.80, 1.18], [1.00, 1.14], [1.00, 0.62]], 1.36);
    [-1, 1].forEach(function (s) { m.slab(col, [[-1.55, 0.62], [-1.70, 0.82], [-1.62, 1.26], [-0.25, 1.17], [0.80, 1.17], [1.00, 1.14], [1.00, 0.62]], 0.05, 0.69 * s); m.box(lt, 0.718 * s, 1.17, -0.4, 0.02, 0.025, 2.4, 0.03); m.box(dk, 0.718 * s, 0.93, -0.62, 0.012, 0.42, 0.02); m.box(dk, 0.718 * s, 0.93, 0.0, 0.012, 0.42, 0.02); });
    m.along(col, [[1.00, 0.52, 0.27, 0.90], [1.60, 0.40, 0.25, 0.89], [1.98, 0.34, 0.24, 0.88]], 12); m.box('#a58d52', 0, 0.90, 2.00, 0.66, 0.52, 0.07); m.box('#201f1c', 0, 0.89, 2.04, 0.54, 0.42, 0.02); m.cyl('#a58d52', 0, 1.19, 2.00, 0.09, 0.07, 8);
    m.box(seat, 0, 1.00, -0.98, 1.24, 0.12, 0.60); m.box(seat, 0, 1.22, -1.34, 1.24, 0.42, 0.14, -0.15); m.box(seat, 0, 1.00, 0.22, 1.24, 0.12, 0.50); m.box(seat, 0, 1.20, -0.10, 1.24, 0.38, 0.11, -0.12);
    m.along('#29251f', [[-2.02, 0.50, 0.05, 1.28], [-1.92, 0.66, 0.11, 1.30], [-1.62, 0.68, 0.12, 1.34], [-1.46, 0.60, 0.05, 1.34]], 8);   // the hood
    m.box('#8f7a4a', 0, 1.62, 0.93, 1.24, 0.03, 0.03, 0); [-0.62, 0.62].forEach(function (x) { m.box('#8f7a4a', x, 1.40, 0.95, 0.03, 0.46, 0.03, -0.06); }); m.box('#8fa1a8', 0, 1.40, 0.95, 1.20, 0.42, 0.012, -0.06);   // the wind-screen
    m.turned(function (t) { t.put(new THREE.TorusGeometry(0.17, 0.014, 5, 14).toNonIndexed(), '#2a1f16', 0, 0, 0, 1, 1, 1, 0, 0, 0); }, -0.8, -0.34, 1.30, 0.62); m.rod('#201f1c', [-0.34, 1.30, 0.62], [-0.34, 1.05, 0.86], 0.025, 5);
    seated(m, CREW.chauffeur, pose(atWheel), -0.34, 0.58, 0.20, 0.88);
    [-1, 1].forEach(function (s) { wheel(m, 0.72 * s, 1.42, 0.42, 0.11, W); wheel(m, 0.72 * s, -1.25, 0.42, 0.11, W); m.box(dk, 0.80 * s, 0.52, 0.06, 0.26, 0.04, 1.56); lamp(m, 0.40 * s, 1.02, 2.12, 0.21); });
    guards(m, dk, 0.78, 1.42, 0.42, 0.26, true, true); guards(m, dk, 0.78, -1.25, 0.42, 0.26, false, true);
    return m;
  }
  // the three-inch field-gun: a long barrel over its cradle, a shield, a single trail
  function fieldGun(col) {
    var m = new Model(), dk = shade(col, 0.75), W = { tyre: 0.05, thin: true, col: '#2e2d2a', felloe: '#5a5138', spoke: '#5f563b', spokes: 6, sw: 0.055, hubd: 0.24 };
    wheel(m, -0.74, 0, 0.665, 0.085, W); wheel(m, 0.74, 0, 0.665, 0.085, W); m.cyl(dk, 0, 0.665, 0, 0.11, 1.44, 8, 0, 0, Math.PI / 2);
    m.turned(function (t) {   // laid up a little; its breech at the back
      t.loft(dk, [[-0.42, 0.105, 0.105], [-0.10, 0.105, 0.105], [-0.09, 0.088, 0.088], [0.75, 0.072, 0.072], [1.72, 0.056, 0.056], [1.74, 0.068, 0.068], [1.84, 0.068, 0.068]], 12); t.box(C.steel, 0, -0.45, 0, 0.17, 0.10, 0.19); t.box(C.steel, -0.13, -0.42, 0, 0.12, 0.03, 0.04);
      t.box(col, 0, 0.35, 0.115, 0.15, 1.45, 0.12); t.cyl('#161514', 0, 1.835, 0, 0.075, 0.02, 10);
    }, Math.PI / 2 - 0.05, 0, 1.02, 0.06);
    m.box(col, 0, 0.80, 0.02, 0.36, 0.30, 0.42);
    [-1, 1].forEach(function (s) { m.box(col, 0.41 * s, 1.03, 0.30, 0.60, 0.80, 0.022, -0.08); m.box(dk, 0.40 * s, 1.50, 0.255, 0.56, 0.20, 0.022, -0.35); m.box(dk, 0.42 * s, 0.50, 0.32, 0.58, 0.26, 0.022, 0.10); m.box(dk, 0.36 * s, 0.95, -0.36, 0.24, 0.04, 0.20); m.rod(dk, [0.30 * s, 0.68, 0.0], [0.38 * s, 0.94, -0.34], 0.03, 5); });
    m.box(col, 0, 1.28, 0.28, 0.24, 0.32, 0.022, -0.08); m.box(col, 0, 0.72, 0.31, 0.24, 0.20, 0.022, -0.08);
    m.box(col, 0, 0.41, -1.16, 0.20, 0.17, 2.36, -0.24); m.box(dk, 0, 0.10, -2.32, 0.34, 0.22, 0.05, 0.3); m.rod('#5f563b', [0, 0.22, -2.10], [0, 0.72, -2.38], 0.05, 5);
    return m;
  }
  function maxim(col) {      // a Maxim on its Sokolov carriage
    var m = new Model(), dk = shade(col, 0.7), W = { tyre: 0.035, thin: true, col: '#2b2a27', spoke: '#4a4836', spokes: 5, sw: 0.03, hubd: 0.09 };
    wheel(m, -0.29, 0.10, 0.225, 0.05, W); wheel(m, 0.29, 0.10, 0.225, 0.05, W); m.cyl(dk, 0, 0.225, 0.10, 0.04, 0.56, 6, 0, 0, Math.PI / 2);
    m.box(dk, 0, 0.34, 0.02, 0.24, 0.05, 0.56, -0.05); [-0.13, 0.13].forEach(function (x) { m.rod(dk, [x, 0.33, -0.18], [x * 0.7, 0.10, -0.98], 0.035, 5); }); m.rod(dk, [-0.12, 0.10, -0.98], [0.12, 0.10, -0.98], 0.035, 5);
    m.cyl(dk, 0, 0.42, 0.04, 0.12, 0.18, 8); m.box(col, 0, 0.58, -0.14, 0.12, 0.19, 0.46); m.cyl(col, 0, 0.60, 0.38, 0.115, 0.62, 12, Math.PI / 2, 0, 0); m.cyl('#1d1c1a', 0, 0.60, 0.72, 0.05, 0.10, 8, Math.PI / 2, 0, 0);
    [-1, 1].forEach(function (s) { m.rod('#4b3526', [0.045 * s, 0.52, -0.42], [0.045 * s, 0.66, -0.42], 0.028, 5); m.box(col, 0.165 * s, 0.70, 0.20, 0.20, 0.44, 0.014, -0.08); }); m.box(col, 0, 0.82, 0.19, 0.16, 0.20, 0.014, -0.08); m.box(col, 0, 0.50, 0.21, 0.16, 0.10, 0.014, -0.08);
    m.box('#8a7a55', -0.16, 0.55, -0.06, 0.22, 0.012, 0.075, 0, 0, 0.35); m.box('#8a7a55', -0.29, 0.40, -0.06, 0.012, 0.26, 0.075); m.box('#4d5138', -0.34, 0.13, -0.06, 0.24, 0.24, 0.14);   // the belt, up from its box
    return m;
  }
  // an izvozchik: a droshky, its horse between shafts under the wooden bow, its driver in a padded coat
  function cab() {
    var m = horse('#5b4330', { harness: true }), blk = '#1b1918', dk = '#2a2622', W = { tyre: 0.035, thin: true, col: '#1e1c1b', spoke: '#5a2c20', spokes: 6, sw: 0.028, hubd: 0.10 }, bow = [];
    for (var i = 0; i <= 8; i++) { var a = Math.PI * i / 8; bow.push([Math.cos(a) * 0.40, 1.12 + Math.pow(Math.sin(a), 0.8) * 1.12, 0.60]); }
    for (i = 0; i < 8; i++) m.rod('#6b3a22', bow[i], bow[i + 1], 0.055, 6);
    [-1, 1].forEach(function (s) { m.rod('#4b3526', [0.40 * s, 1.10, 0.66], [0.34 * s, 0.68, -1.25], 0.05, 6); wheel(m, 0.55 * s, -1.30, 0.33, 0.045, W); wheel(m, 0.60 * s, -2.42, 0.44, 0.045, W); });
    m.slab(blk, [[-2.62, 0.72], [-2.74, 1.30], [-2.58, 1.34], [-2.42, 1.00], [-1.98, 0.98], [-1.92, 0.70], [-1.62, 0.66], [-1.56, 0.96], [-1.14, 1.00], [-1.10, 0.92], [-1.40, 0.56], [-2.40, 0.58]], 0.86);
    m.box('#4a2620', 0, 1.02, -2.22, 0.80, 0.09, 0.46); m.box('#4a2620', 0, 1.22, -2.50, 0.80, 0.34, 0.08, -0.25); m.box(dk, 0, 1.03, -1.36, 0.60, 0.07, 0.36);
    m.along(dk, [[-2.98, 0.34, 0.04, 1.30], [-2.90, 0.45, 0.10, 1.33], [-2.68, 0.46, 0.10, 1.40], [-2.56, 0.40, 0.04, 1.42]], 8);
    [-1, 1].forEach(function (s) { m.box(blk, 0.60 * s, 0.98, -2.40, 0.16, 0.025, 0.60); m.box(blk, 0.60 * s, 0.82, -2.02, 0.16, 0.025, 0.36, -0.95); });
    seated(m, CREW.coachman, pose(reins), 0, 0.60, -1.38); [-1, 1].forEach(function (s) { m.rod(C.leather, [0.08 * s, 1.72, -1.02], [0.09 * s, 1.60, 1.28], 0.012, 3); });
    return m;
  }
  function tram() {          // red below, cream above, a raised roof and a trolley pole
    var m = new Model(), red = '#8a2f27', cream = '#d3c9a8', glass = '#39434c', dk = '#33312e';
    m.box(red, 0, 1.12, 0, 2.24, 0.90, 9.0); m.box('#6f241e', 0, 0.72, 0, 2.28, 0.10, 9.06); m.box(cream, 0, 1.62, 0, 2.28, 0.10, 9.06); m.box(cream, 0, 2.52, 0, 2.26, 0.26, 9.0); m.box(glass, 0, 2.04, 0, 2.12, 0.78, 8.9);
    for (var i = 0; i <= 8; i++) [-1, 1].forEach(function (s) { m.box(cream, 1.10 * s, 2.04, -4.44 + i * 1.11, 0.07, 0.80, i % 8 ? 0.11 : 0.16); });
    [-1, 1].forEach(function (s) { [-1.08, -0.36, 0.36, 1.08].forEach(function (x) { m.box(cream, x, 2.04, 4.47 * s, 0.09, 0.80, 0.07); }); m.box(red, 0, 1.12, 4.52 * s, 1.5, 0.86, 0.10); m.box(dk, 1.125 * s, 1.55, 3.86, 0.02, 1.74, 0.70); m.box(dk, 1.125 * s, 1.55, -3.86, 0.02, 1.74, 0.70); m.box('#2a2927', 0, 0.42, 4.55 * s, 1.7, 0.18, 0.30, -0.35 * s); });
    m.slab('#4b4843', [[-4.7, 2.66], [-4.4, 2.78], [4.4, 2.78], [4.7, 2.66]], 2.36); m.slab(cream, [[-3.8, 2.76], [-3.6, 2.98], [3.6, 2.98], [3.8, 2.76]], 1.2); m.slab('#4b4843', [[-3.9, 2.98], [-3.6, 3.06], [3.6, 3.06], [3.9, 2.98]], 1.36);
    m.box('#1f2a22', 0, 2.94, 4.42, 1.1, 0.24, 0.06); lamp(m, 0, 1.36, 4.62, 0.26); m.rod('#2c2b29', [0, 3.06, 0.8], [0, 4.55, -3.2], 0.05, 5); m.cyl('#2c2b29', 0, 3.12, 0.8, 0.34, 0.12, 8);
    m.box('#24221f', 0, 0.52, 0, 1.7, 0.26, 3.4); [[-0.78, 1.25], [0.78, 1.25], [-0.78, -1.25], [0.78, -1.25]].forEach(function (w) { wheel(m, w[0], w[1], 0.38, 0.12, { tyre: 0.10, col: '#3a3733', spoke: '#2b2927', spokes: 4, sw: 0.09 }); });
    return m;
  }
  // a train of the Nicolai Railroad: a locomotive with its tender, and the brown boxcars (teplushki) troops rode in
  function loco() {
    var m = new Model(), blk = '#232220', red = '#7a2a22', W = { tyre: 0.09, col: '#4a4743', spoke: red, spokes: 6, sw: 0.06, hub: red };
    m.box(red, 0, 0.98, 1.55, 2.1, 0.22, 6.7); m.box(blk, 0, 1.38, 1.9, 2.75, 0.07, 5.8);
    m.along(blk, [[-0.9, 0.80, 0.80, 2.18], [3.6, 0.78, 0.78, 2.18], [3.62, 0.84, 0.84, 2.18], [4.55, 0.84, 0.84, 2.18], [4.66, 0.60, 0.60, 2.18]], 16); [0.2, 1.7, 3.1].forEach(function (z) { m.along('#5d5443', [[z, 0.812, 0.812, 2.18], [z + 0.07, 0.812, 0.812, 2.18]], 16); });
    m.frustum(blk, 0, 2.90, 4.08, 0.46, 0.52, 0.95, 14); m.frustum('#3a3733', 0, 3.82, 4.08, 0.66, 0.60, 0.12, 14); m.frustum(blk, 0, 2.86, 2.4, 0.74, 0.66, 0.55, 12); m.ball(blk, 0, 3.42, 2.4, 0.66, 0, 0.6); m.frustum(blk, 0, 2.90, 0.9, 0.50, 0.46, 0.46, 10);
    m.box(blk, 0, 2.05, -1.35, 2.60, 1.30, 1.7); m.box(blk, 0, 3.32, -1.35, 2.60, 0.24, 1.7); [-1, 1].forEach(function (s) { m.box(blk, 1.26 * s, 2.95, -0.62, 0.08, 0.60, 0.24); m.box(blk, 1.26 * s, 2.95, -2.08, 0.08, 0.60, 0.24); }); m.box('#51483a', 0, 2.95, -0.60, 2.4, 0.50, 0.05);
    m.slab('#2c2b29', [[-2.5, 3.44], [-2.4, 3.52], [-0.3, 3.52], [-0.2, 3.44]], 2.9);
    m.box(red, 0, 0.98, 5.00, 2.75, 0.42, 0.16); [-0.88, 0.88].forEach(function (x) { m.cyl(blk, x, 1.02, 5.22, 0.16, 0.30, 8, Math.PI / 2, 0, 0); m.cyl(blk, x, 1.02, 5.38, 0.38, 0.05, 12, Math.PI / 2, 0, 0); lamp(m, x, 1.62, 4.96, 0.28); });
    [-1, 1].forEach(function (s) {
      [3.15, 1.75, 0.35, -1.05].forEach(function (z) { wheel(m, 0.90 * s, z, 0.62, 0.14, W); }); m.box('#8d8a83', 1.01 * s, 0.62, 1.05, 0.05, 0.10, 4.3); m.cyl(blk, 1.12 * s, 0.92, 4.15, 0.50, 0.95, 12, Math.PI / 2, 0, 0); m.rod('#8d8a83', [1.08 * s, 0.90, 3.7], [1.08 * s, 0.64, 1.75], 0.07, 5);
      m.rod('#8d8a83', [0.90 * s, 2.52, 4.3], [0.90 * s, 2.52, -0.5], 0.03, 4);
      [-3.0, -4.3].forEach(function (z) { wheel(m, 0.90 * s, z, 0.48, 0.12, W); });
    });
    m.box(red, 0, 0.92, -3.65, 2.2, 0.22, 2.4); m.box(blk, 0, 1.78, -3.65, 2.60, 1.50, 2.35); m.slab('#19150f', [[-4.6, 2.52], [-4.0, 2.95], [-3.0, 2.90], [-2.7, 2.52]], 2.2);   // the tender, wood or coal heaped on it
    return m;
  }
  function wagon() {
    var m = new Model(), br = '#6e3b26', dk = '#4d2819', W = { tyre: 0.08, col: '#3f3c38', spoke: '#2a2826', spokes: 4, sw: 0.08 };
    m.box('#23211f', 0, 0.98, 0, 2.3, 0.22, 9.2); m.box(br, 0, 2.24, 0, 2.62, 2.30, 9.0); m.slab('#4a4642', [[-4.65, 3.38], [-4.6, 3.46], [4.6, 3.46], [4.65, 3.38]], 2.9); m.along('#45413d', [[-4.62, 1.38, 0.24, 3.44], [4.62, 1.38, 0.24, 3.44]], 12);
    [-1, 1].forEach(function (s) {
      for (var i = 0; i <= 8; i++) if (i !== 4) m.box(dk, 1.325 * s, 2.24, -4.4 + i * 1.1, 0.05, 2.28, 0.09);
      m.box(dk, 1.33 * s, 1.72, 0, 0.03, 0.05, 9.0); m.box(shade(br, 0.8), 1.35 * s, 2.14, 0, 0.05, 2.06, 1.9); m.box(dk, 1.38 * s, 2.14, 0, 0.03, 0.07, 1.9); m.box('#2a2725', 1.36 * s, 3.24, 0, 0.06, 0.07, 4.0);   // the sliding doors and their rail
      m.box('#2b211a', 1.325 * s, 2.86, 3.3, 0.04, 0.34, 0.6); m.box('#2b211a', 1.325 * s, 2.86, -3.3, 0.04, 0.34, 0.6);
      [2.4, -2.4].forEach(function (z) { wheel(m, 0.90 * s, z, 0.50, 0.12, W); }); [-0.88, 0.88].forEach(function (x) { m.cyl('#23211f', x, 1.02, 4.72 * s, 0.34, 0.24, 10, Math.PI / 2, 0, 0); });
    });
    return m;
  }
  function bicycle() {
    var m = new Model(), fr = '#2d3a2e', W = { tyre: 0.04, thin: true, col: '#1c1b1a', spoke: '#77736a', spokes: 5, sw: 0.010, hubd: 0.06 };
    wheel(m, 0, 0.55, 0.34, 0.035, W); wheel(m, 0, -0.55, 0.34, 0.035, W);
    [[[0, 0.30, -0.06], [0, 0.82, -0.24]], [[0, 0.30, -0.06], [0, 0.78, 0.40]], [[0, 0.78, -0.23], [0, 0.82, 0.39]], [[0, 0.30, -0.06], [0, 0.34, -0.55]], [[0, 0.76, -0.22], [0, 0.34, -0.55]], [[0, 0.98, 0.37], [0, 0.34, 0.55]]].forEach(function (q) { m.rod(fr, q[0], q[1], 0.032, 5); });
    m.box('#1a1a1a', 0, 0.90, -0.26, 0.14, 0.05, 0.24); m.rod('#1a1a1a', [-0.24, 0.98, 0.42], [0.24, 0.98, 0.42], 0.026, 5); m.rod('#1a1a1a', [-0.09, 0.30, -0.06], [0.09, 0.30, -0.06], 0.05, 5); m.cyl('#55514a', 0.03, 0.30, -0.06, 0.17, 0.012, 10, 0, 0, Math.PI / 2);
    return m;
  }
  function rnd(seed) { return function (i) { var x = Math.sin(seed * 91.7 + i * 12.9) * 43758.5; return x - Math.floor(x); }; }
  // "the barricade of firewood": the city's winter fuel, sawn birch, stacked across the way with its ends out
  function woodpile(seed) {
    var m = new Model(), r = rnd(seed), n = 0;
    for (var row = 0; row < 5; row++) for (var i = 0; i < 21 - row; i++) {
      n++; var x = -2.78 + row * 0.13 + i * 0.268 + (r(n) - 0.5) * 0.05, y = 0.13 + row * 0.225, d = 0.235 + r(n + 50) * 0.05, L = 0.92 + r(n + 90) * 0.24, z = (r(n + 130) - 0.5) * 0.14, top = row === 4 || (row === 3 && (i === 0 || i === 17));
      if (top && r(n + 170) < 0.35) continue;
      m.cyl(['#9f9889', '#8d8474', '#776855', '#aaa395'][Math.floor(r(n + 200) * 4)], x, y, z, d, L, 6, Math.PI / 2, 0, top ? (r(n + 11) - 0.5) * 0.7 : 0); m.cyl(['#9a7748', '#8b683d', '#a68353'][n % 3], x, y, z, d * 0.84, L + 0.02, 6, Math.PI / 2, 0, top ? (r(n + 11) - 0.5) * 0.7 : 0);
    }
    for (i = 0; i < 5; i++) m.cyl('#a59c8a', -2.2 + i * 1.1 + r(i + 300) * 0.5, 0.12, 0.72 * (r(i + 310) < 0.5 ? -1 : 1) + 0.1 * r(i), 0.24, 0.9, 6, Math.PI / 2, r(i + 320) * 1.4, 0);   // some rolled off
    return m;
  }
  // "barricades of barrels, boxes and tin sheets"
  function barricade(seed) {
    var m = new Model(), r = rnd(seed), n = 0;
    function barrel(x, y, z, lie, a) { m.turned(function (t) { [['#6b4c31', 0]].forEach(function () { t.loft(r(n) < 0.5 ? '#6b4c31' : '#59422c', [[-0.44, 0.24, 0.24], [-0.22, 0.29, 0.29], [0, 0.305, 0.305], [0.22, 0.29, 0.29], [0.44, 0.24, 0.24]], 10); [-0.30, 0.30].forEach(function (h) { t.loft('#35322e', [[h - 0.025, 0.283, 0.283], [h + 0.025, 0.283, 0.283]], 10); }); }); }, lie ? Math.PI / 2 : a, x, y, z); }
    function crate(x, y, z, w, h, a, col) { var c = Math.cos(a), s = Math.sin(a); m.box(col, x, y, z, w, h, 0.56, 0, a, 0); [-1, 1].forEach(function (q) { m.box(shade(col, 0.72), x + s * 0.285 * q, y, z + c * 0.285 * q, w, 0.05, 0.02, 0, a, 0); [-0.42, 0.42].forEach(function (k) { m.box(shade(col, 0.8), x + s * 0.29 * q + c * w * k, y, z + c * 0.29 * q - s * w * k, 0.07, h, 0.02, 0, a, 0); }); }); }
    var cols = ['#8a7350', '#7a6242', '#96815e', '#6f5b40'];
    for (var i = 0; i < 8; i++) {
      n++; var x = -2.5 + i * 0.71, z = (r(n + 3) - 0.5) * 0.25, k = r(n + 40);
      if (k < 0.42) barrel(x, 0.44, z, false, 0); else crate(x, 0.32, z, 0.66, 0.64, (r(n + 9) - 0.5) * 0.4, cols[Math.floor(r(n + 60) * 4)]);
      if (r(n + 70) < 0.72) { if (r(n + 80) < 0.35) barrel(x + 0.1, k < 0.42 ? 1.16 : 0.94, z, true, 0); else crate(x + (r(n + 5) - 0.5) * 0.3, (k < 0.42 ? 0.88 : 0.64) + 0.24, z, 0.60, 0.46, (r(n + 19) - 0.5) * 0.9, cols[Math.floor(r(n + 65) * 4)]); }
    }
    [[-1.7, 0.42, -0.30], [0.4, 0.46, -0.24], [1.9, 0.42, -0.34]].forEach(function (q, j) {   // the tin, leaning on the outside
      for (var i = 0; i < 9; i++) m.box(i % 2 ? '#8c9091' : '#73787a', q[0] + (i - 4) * 0.10, 0.60 + r(j + 6) * 0.10, q[1] + (i % 2 ? 0.012 : 0), 0.105, 1.15, 0.015, q[2], 0, 0.06 * (j - 1));
    });
    m.box('#5e4a33', -0.6, 1.24, 0.05, 2.7, 0.05, 0.20, 0.1, 0.12, 0.10); m.box('#5e4a33', 1.2, 0.80, 0.50, 2.2, 0.20, 0.05, 0.3, 0.05, -0.18);
    return m;
  }
  function rifleHeap() {     // rifles thrown down in a heap ("a heap of rifles thrown down by the yunkers")
    var m = new Model(), r = function (i) { var x = Math.sin(i * 78.233 + 12.9) * 43758.5; return x - Math.floor(x); };
    for (var i = 0; i < 16; i++) {
      var a = r(i) * Math.PI * 2, x = (r(i + 20) - 0.5) * 1.3, z = (r(i + 40) - 0.5) * 1.3, y = 0.04 + (i % 5) * 0.055, tilt = (r(i + 60) - 0.5) * 0.3;
      m.box(C.wood, x, y, z, 0.07, 0.06, 1.25, tilt, a, 0);
      m.box('#2a2b2c', x + Math.sin(a) * 0.58, y + 0.012, z + Math.cos(a) * 0.58, 0.028, 0.028, 0.45, tilt, a, 0);
    }
    return m;
  }
  function rifleLaid() {     // one rifle lying on its side of the hand: its grip at the origin, the muzzle toward +x
    var t = new Model(), m = new Model(), i; rifle(t, 0);
    for (i = 0; i < t.p.length; i += 3) { m.p.push(t.p[i + 1], t.p[i + 2], t.p[i]); m.n.push(t.n[i + 1], t.n[i + 2], t.n[i]); }
    m.c = t.c.slice(); m.a = t.a.slice(); return m;
  }
  function revolver() {      // in the hand, pointing ahead
    var m = new Model(), k = '#26282a'; m.box(k, 0, 0.035, 0.12, 0.022, 0.026, 0.15); m.cyl('#33363a', 0, 0.028, 0.035, 0.044, 0.05, 7, Math.PI / 2, 0, 0); m.box(C.wood, 0, -0.03, -0.01, 0.026, 0.10, 0.04, 0.3, 0, 0); return m;
  }
  function desk() {          // the clerk's table, with his paper and ink ("sat at a table behind them, with pen and paper")
    var m = new Model(); m.box('#5b4632', 0, 0.72, 0, 1.30, 0.04, 0.66);
    [[-0.58, -0.27], [0.58, -0.27], [-0.58, 0.27], [0.58, 0.27]].forEach(function (q) { m.box('#4a3826', q[0], 0.35, q[1], 0.06, 0.70, 0.06); });
    m.box(C.white, -0.02, 0.745, -0.08, 0.24, 0.008, 0.32); m.box(C.white, -0.34, 0.745, 0.04, 0.22, 0.008, 0.30, 0, 0.4, 0); m.cyl('#1c2230', 0.26, 0.765, -0.10, 0.05, 0.05, 7); return m;
  }
  function stool() { var m = new Model(); m.box('#5b4632', 0, 0.38, 0, 0.36, 0.04, 0.34); [[-0.14, -0.13], [0.14, -0.13], [-0.14, 0.13], [0.14, 0.13]].forEach(function (q) { m.box('#4a3826', q[0], 0.18, q[1], 0.04, 0.36, 0.04); }); return m; }
  function fireLogs() {
    var m = new Model();
    for (var i = 0; i < 5; i++) m.cyl('#3a2a1c', 0, 0.12, 0, 0.12, 1.1, 6, Math.PI / 2, i * 1.26, 0.18);
    m.cyl('#2a2523', 0, 0.03, 0, 1.3, 0.06, 12);
    return m;
  }
  function flag(col, w, h, pole) {   // cloth is part 5, so it waves
    var m = new Model();
    m.box(C.wood, 0, pole / 2, 0, 0.04, pole, 0.04);
    var nx = 6, ny = 3;
    for (var i = 0; i < nx; i++) for (var j = 0; j < ny; j++)
      m.box(col, 0.02 + (i + 0.5) * w / nx, pole - 0.06 - (j + 0.5) * h / ny, 0, w / nx * 1.02, h / ny * 1.02, 0.015, 0, 0, 0, 5);
    return m;
  }
  function crossFlag(w, h, pole) {   // white, with a red cross: "flying the Red Cross flag"
    var m = new Model(), nx = 9, ny = 5;
    m.box(C.wood, 0, pole / 2, 0, 0.04, pole, 0.04);
    for (var i = 0; i < nx; i++) for (var j = 0; j < ny; j++)
      m.box(i === 4 || j === 2 ? '#b3261e' : '#efece3', 0.02 + (i + 0.5) * w / nx, pole - 0.06 - (j + 0.5) * h / ny, 0, w / nx * 1.02, h / ny * 1.02, 0.015, 0, 0, 0, 5);
    return m;
  }
  function banner(col) {             // a banner on two poles, carried
    var m = new Model();
    m.box(C.wood, -1.0, 1.4, 0, 0.04, 2.8, 0.04); m.box(C.wood, 1.0, 1.4, 0, 0.04, 2.8, 0.04);
    for (var i = 0; i < 8; i++) m.box(col, -0.95 + (i + 0.5) * 1.9 / 8, 2.35, 0, 1.9 / 8 * 1.02, 0.7, 0.015, 0, 0, 0, 5);
    return m;
  }
  function horn() {                  // a brass instrument held up to play: the military band
    var m = new Model(), brass = '#c8a346';
    m.cyl(brass, 0, 1.42, 0.16, 0.05, 0.42, 8, Math.PI / 2, 0, 0);
    m.cyl(brass, 0, 1.42, 0.42, 0.2, 0.16, 10, Math.PI / 2, 0, 0, undefined, 0.1);
    m.cyl(brass, 0, 1.5, 0.02, 0.09, 0.3, 8);
    return m;
  }
  function trench() {                // a trench dug across the way, its earth thrown up in front
    var m = new Model();
    m.box('#3b3127', 0, 0.01, 0, 7.0, 0.02, 1.3);
    m.box('#5d4a36', 0, 0.22, 1.05, 7.4, 0.45, 0.9);
    m.box('#6b5640', 0, 0.12, 1.6, 7.0, 0.24, 0.5);
    return m;
  }
  // ---------- a meeting-hall ----------
  // a bench for three, seen facing +z: its seat under the hips of a seated figure, its back behind
  function handbell() {   // as it hangs from the hand, its grip at the origin
    var m = new Model(), brass = '#c8a346'; m.cyl(C.wood, 0, 0, 0, 0.035, 0.13, 7); m.frustum(brass, 0, -0.21, 0, 0.17, 0.10, 0.13, 10); m.ball(brass, 0, -0.08, 0, 0.10); m.ball('#6d5a26', 0, -0.215, 0, 0.045); return m;
  }
  function bench() {
    var m = new Model(), w = C.wood, dk = '#3a2a1e';
    m.box(w, 0, 0.36, 0.06, 1.8, 0.06, 0.44); m.box(w, 0, 0.74, -0.2, 1.8, 0.46, 0.05);
    [-0.85, 0, 0.85].forEach(function (x) { m.box(dk, x, 0.17, 0.06, 0.06, 0.34, 0.36); m.box(dk, x, 0.55, -0.2, 0.06, 0.4, 0.06); });
    return m;
  }
  // the presidium table, with the chairman's bell ("ringing the bell"; "jangled the bell")
  function table() {
    var m = new Model();
    m.box('#2f3a2e', 0, 0.74, 0, 3.4, 0.05, 0.95); m.box('#2f3a2e', 0, 0.45, 0.47, 3.4, 0.6, 0.02);   // a dark cloth down the front
    [[-1.6, -0.4], [1.6, -0.4]].forEach(function (q) { m.box(C.wood, q[0], 0.37, q[1], 0.08, 0.74, 0.08); });
    m.cyl(C.brass, 0.5, 0.82, 0.1, 0.1, 0.1, 8); m.box(C.black, 0.5, 0.9, 0.1, 0.025, 0.08, 0.025);
    m.box(C.white, -0.6, 0.775, 0.05, 0.3, 0.01, 0.22); m.box(C.white, 0.0, 0.775, -0.1, 0.22, 0.01, 0.3);   // papers
    return m;
  }
  // the reading stand at the front of the platform ("gripping the edge of the reading stand")
  function tribune() {
    var m = new Model();
    m.box(C.wood, 0, 0.55, 0, 0.72, 1.1, 0.5); m.box('#5a4130', 0, 1.13, -0.04, 0.78, 0.05, 0.58, -0.3);
    return m;
  }
  // "under the white chandeliers": a white ring of lamps on a stem, hung from above (the origin at the top)
  function chandelier() {
    var m = new Model(), wh = '#eeeae0';
    m.cyl(wh, 0, -0.5, 0, 0.05, 1.0, 6); m.cyl(wh, 0, -1.05, 0, 1.3, 0.08, 16); m.cyl(wh, 0, -1.25, 0, 0.5, 0.35, 10, 0, 0, 0, 0, 0.2);
    for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4; m.ball('#fff6d8', Math.cos(a) * 0.62, -0.95, Math.sin(a) * 0.62, 0.16); }
    return m;
  }
  // the empty frame on the white wall "from which the Tsar's picture had been torn": gilt, nothing in it; the
  // origin at its foot, facing +z
  function emptyFrame() {
    var m = new Model(), g = '#b8963e', w = 1.2, h = 1.5, b = 0.11;
    m.box(g, 0, b / 2, 0, w, b, 0.07); m.box(g, 0, h - b / 2, 0, w, b, 0.07); m.box(g, -w / 2 + b / 2, h / 2, 0, b, h, 0.07); m.box(g, w / 2 - b / 2, h / 2, 0, b, h, 0.07);
    return m;
  }
  // one of the Duma's "great, gold-framed, red-shrouded Imperial portraits": a broad gilt frame, the picture under
  // a red cloth gathered at the top and hanging loose below; the origin at its foot, facing +z
  function portrait() {
    var m = new Model(), g = '#c09a40', r = '#9e2a22', w = 1.5, h = 2.0, b = 0.16;
    m.box(g, 0, b / 2, 0, w, b, 0.09); m.box(g, 0, h - b / 2, 0, w, b, 0.09); m.box(g, -w / 2 + b / 2, h / 2, 0, b, h, 0.09); m.box(g, w / 2 - b / 2, h / 2, 0, b, h, 0.09);
    m.box('#3a2e24', 0, h / 2, -0.02, w - 2 * b, h - 2 * b, 0.02);   // the picture, under the cloth
    m.box(r, 0, h / 2 + 0.05, 0.07, w - 0.12, h - 0.3, 0.03, 0.05);   // the shroud, hanging out a little at the foot
    m.cyl(r, 0, h - 0.12, 0.08, 0.16, w - 0.04, 8, 0, 0, Math.PI / 2);   // gathered over the top
    m.box(r, -w / 2 + 0.2, h / 2 - 0.25, 0.1, 0.18, h - 0.75, 0.04, 0.04, 0, 0.06); m.box(r, w / 2 - 0.2, h / 2 - 0.25, 0.1, 0.18, h - 0.75, 0.04, 0.04, 0, -0.06);   // its folds at the sides
    return m;
  }
  // a banner hung flat on a wall, still, a gold edge round the red; tilted one way or the other, so that two
  // cross ("the two banners were intertwined against the white wall")
  function hungBanner(tilt) {
    var m = new Model(), r = '#a8241c', g = '#c4a24a';
    m.box(r, 0, 0, 0, 2.2, 0.9, 0.02, 0, 0, tilt); m.box(g, 0, 0, -0.014, 2.3, 1.0, 0.005, 0, 0, tilt);
    m.box(C.wood, 0, Math.cos(tilt) * 0.5, 0.02, 2.5, 0.04, 0.04, 0, 0, tilt);
    return m;
  }
  function torch() { var m = new Model(); m.box(C.wood, 0, 1.25, 0, 0.04, 1.0, 0.04); m.cyl('#3a2a1c', 0, 1.78, 0, 0.09, 0.12, 6); return m; }

  // the cruiser Aurora, at her real size (126.8 m by 16.8 m): three funnels, two masts
  function avrora() {
    var m = new Model(), hull = '#7b8084', hull2 = '#6c7175', deck = '#8f8068', fun = '#80858a';   // grey overall, as in the photographs of 1909-14
    var L = 126.8, B = 16.8, segs = 16;
    for (var i = 0; i < segs; i++) {
      var z0 = -L / 2 + i * L / segs, z1 = z0 + L / segs, zm = (z0 + z1) / 2, u = (zm + L / 2) / L;
      var w = B * (u > 0.78 ? Math.max(0.12, (1 - u) / 0.22) : u < 0.1 ? 0.72 + u * 2.8 : 1);
      m.taper(hull, 0, 3.0, zm, w, L / segs * 1.02, w * 0.86, L / segs * 1.02, 6.0);
      m.box('#5a2620', 0, 0.2, zm, w * 0.86, 0.6, L / segs * 1.02);
      m.box(deck, 0, 6.05, zm, w * 0.96, 0.12, L / segs * 1.02);
    }
    m.box(hull2, 0, 8.0, 34, 9, 4, 12); m.box(hull2, 0, 10.5, 36, 6, 2, 6); m.box('#3f4447', 0, 12.0, 36, 4, 1, 4);
    m.box(hull2, 0, 7.5, -36, 7, 3, 10);
    [14, 0, -14].forEach(function (z) { m.cyl(fun, 0, 15, z, 3.4, 18, 14, 0, 0, 0, 0, 2.6); m.cyl('#1e1f20', 0, 24.2, z, 3.5, 1.2, 14, 0, 0, 0, 0, 2.7); });
    m.cyl('#3a3a38', 0, 22, 44, 0.7, 34, 6); m.box('#3a3a38', 0, 30, 44, 10, 0.3, 0.3);
    m.cyl('#3a3a38', 0, 20, -44, 0.6, 30, 6); m.box('#3a3a38', 0, 27, -44, 8, 0.3, 0.3);
    for (var g = -3; g <= 3; g++) { [-1, 1].forEach(function (s) { m.box('#3a3d40', s * 7.6, 7.0, g * 12, 1.4, 1.4, 1.8); m.cyl('#2e3133', s * 9.0, 7.0, g * 12, 0.3, 3.5, 6, 0, 0, Math.PI / 2); }); }
    m.box('#3a3d40', 0, 7.2, 50, 2.4, 1.6, 3); m.cyl('#2e3133', 0, 7.3, 54, 0.35, 4.5, 6, Math.PI / 2, 0, 0);
    m.box('#3a3d40', 0, 7.2, -54, 2.4, 1.6, 3); m.cyl('#2e3133', 0, 7.3, -58, 0.35, 4.5, 6, Math.PI / 2, 0, 0);
    [-22, -8, 8, 22].forEach(function (z) { m.box('#d9d4c6', 6.2, 8.6, z, 1.6, 1.0, 6); m.box('#d9d4c6', -6.2, 8.6, z, 1.6, 1.0, 6); });
    return m;
  }

  function build() {
    var out = { fig: {}, kit: {}, figScale: FIG_SCALE, variants: VARIANTS, muzzle: MUZZLE, armed: {} };
    Object.keys(FIG_OPTS).forEach(function (k) { if (FIG_OPTS[k].rifle) out.armed[k] = true; });
    Object.keys(FIG).forEach(function (k) { out.fig[k] = FIG[k].geometry(1); });
    out.kit = {
      armoured: armoured('#77746a').geometry(), truck: truck('#5d5b47').geometry(), car: car('#1d1d1f').geometry(),
      gun: fieldGun('#4d5242').geometry(), mg: maxim('#3c3f36').geometry(), cab: cab().geometry(), tram: tram().geometry(), loco: loco().geometry(), wagon: wagon().geometry(),
      bicycle: bicycle().geometry(), barricade: barricade(1).geometry(), barricade2: barricade(2).geometry(),
      logs: fireLogs().geometry(), rifles: rifleHeap().geometry(), rifle1: rifleLaid().geometry(), revolver: revolver().geometry(), desk: desk().geometry(), stool: stool().geometry(), whiteflag: flag('#efece3', 1.0, 0.65, 2.6).geometry(), redcross: crossFlag(1.0, 0.65, 2.6).geometry(), horn: horn().geometry(), trench: trench().geometry(), flag: flag('#b3261e', 1.0, 0.65, 2.6).geometry(), banner: banner('#a8241c').geometry(),
      torch: torch().geometry(), horse: horse('#5a3f2a', { harness: true }).geometry(),
      bell: handbell().geometry(), bench: bench().geometry(), table: table().geometry(), tribune: tribune().geometry(), chandelier: chandelier().geometry(),
      frame: emptyFrame().geometry(), portrait: portrait().geometry(), hungbannerL: hungBanner(0.22).geometry(), hungbannerR: hungBanner(-0.22).geometry(), horse2: horse('#3a2c22', { harness: true }).geometry(),
      cavalry: horse('#4e3826', { rider: CREW.cossack }).geometry(), cavalry2: horse('#33261d', { rider: CREW.cossack }).geometry(),
      woodpile: woodpile(1).geometry(), woodpile2: woodpile(4).geometry(),
      avrora: avrora().geometry()
    };
    return out;
  }

  // The kit's material: Lambert with vertex colours, and its moving parts turned about their hinges. Per instance, aAnim
  // is (its own phase, 1 when a horse is walking, metres rolled or walked so far): a wheel turns and a horse steps by
  // the ground it covers, flags wave whatever happens.
  var MOVES = [
    'attribute float aPart; attribute vec4 aPiv; attribute vec3 aAnim; uniform float uTime;',
    'vec2 turnBy(vec2 p, vec2 c, float a) { float s = sin(a), k = cos(a); p -= c; return c + vec2(p.x * k - p.y * s, p.x * s + p.y * k); }',
    'vec3 kitMove(vec3 p, float at) {',   // at: 1 for a place, 0 for a direction
    '  float th = aAnim.z * 3.6 + aAnim.x + aPiv.w * 6.2832;',
    '  if (aPart > 2.5 && aPart < 3.5) p.yz = turnBy(p.yz, aPiv.xy * at, aAnim.z / max(aPiv.z, 0.05));',
    '  else if (aPart > 0.5 && aPart < 2.5) {',
    '    if (aPart > 1.5) p.yz = turnBy(p.yz, vec2(aPiv.z, aPiv.y) * at, 0.95 * max(0.0, cos(th)) * aAnim.y);',
    '    p.yz = turnBy(p.yz, aPiv.xy * at, -0.40 * sin(th) * aAnim.y);',
    '  } else if (aPart > 3.5 && aPart < 4.5) p.yz = turnBy(p.yz, aPiv.xy * at, 0.05 * sin(th * 2.0) * aAnim.y + (1.0 - aAnim.y) * (0.10 + 0.07 * sin(uTime * 0.6 + aAnim.x * 5.0)));',
    '  else if (aPart > 4.5) p.z += at * sin(uTime * 4.0 + p.x * 3.5 + aAnim.x) * 0.09 * (0.2 + abs(p.x));',
    '  p.y += at * abs(sin(aAnim.z * 3.6 + aAnim.x)) * 0.035 * aAnim.y;',
    '  return p;',
    '}'
  ].join('\n');
  function moved(sh, uniforms) { sh.uniforms.uTime = uniforms.uTime; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + MOVES).replace('#include <begin_vertex>', 'vec3 transformed = kitMove(position, 1.0);'); }
  function material(uniforms) {
    var mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    mat.onBeforeCompile = function (sh) { moved(sh, uniforms); sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = kitMove(normal, 0.0);'); };
    return mat;
  }
  function kitShadow(uniforms) { var mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); mat.onBeforeCompile = function (sh) { moved(sh, uniforms); }; return mat; }

  // The figures': each vertex goes where its part is in the pose. Per instance, aA is (a row of the pose table, the
  // next row, how far between them, the coat's tone) and aB the same of the pose before, with how far it has given way.
  var SKIN = [
    'attribute float aPart; attribute vec4 aA; attribute vec4 aB; uniform highp sampler2D uPose; uniform vec2 uPoseSize;',
    'vec4 sk0, sk1, sk2;',
    'vec4 poseAt(float k, float r) { float c = floor((r + 0.5) / ' + FOLD + '.0); return texture2D(uPose, vec2((c * ' + NB * 3 + '.0 + aPart * 3.0 + k + 0.5) / uPoseSize.x, (r - c * ' + FOLD + '.0 + 0.5) / uPoseSize.y)); }',
    'void figPose() {',
    '  sk0 = mix(poseAt(0.0, aA.x), poseAt(0.0, aA.y), aA.z); sk1 = mix(poseAt(1.0, aA.x), poseAt(1.0, aA.y), aA.z); sk2 = mix(poseAt(2.0, aA.x), poseAt(2.0, aA.y), aA.z);',
    '  if (aB.w < 0.999) {',
    '    sk0 = mix(mix(poseAt(0.0, aB.x), poseAt(0.0, aB.y), aB.z), sk0, aB.w); sk1 = mix(mix(poseAt(1.0, aB.x), poseAt(1.0, aB.y), aB.z), sk1, aB.w); sk2 = mix(mix(poseAt(2.0, aB.x), poseAt(2.0, aB.y), aB.z), sk2, aB.w);',
    '  }',
    '}'
  ].join('\n');
  var SKIN_AT = 'vec3 transformed = vec3(dot(sk0, vec4(position, 1.0)), dot(sk1, vec4(position, 1.0)), dot(sk2, vec4(position, 1.0)));';
  function skinned(sh) { sh.uniforms.uPose = { value: poseTable() }; sh.uniforms.uPoseSize = { value: new THREE.Vector2(TABLE.image.width, FOLD) }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + SKIN); }
  function figureMaterial(uniforms) {   // uRim: a cold edge of light after dark, so that a dark coat stands off a dark street
    var mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    mat.onBeforeCompile = function (sh) {
      skinned(sh); sh.uniforms.uRim = uniforms.uRim;
      sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvColor.xyz *= aA.w;')
        .replace('#include <beginnormal_vertex>', 'figPose(); vec3 objectNormal = vec3(dot(sk0.xyz, normal), dot(sk1.xyz, normal), dot(sk2.xyz, normal));')
        .replace('#include <begin_vertex>', SKIN_AT);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRim;')
        .replace('#include <output_fragment>', 'outgoingLight += uRim * pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.5) * (0.35 + 0.65 * clamp(normal.y, 0.0, 1.0));\n#include <output_fragment>');
    };
    return mat;
  }
  function figureShadow() {
    var mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    mat.onBeforeCompile = function (sh) { skinned(sh); sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'figPose(); ' + SKIN_AT); };
    return mat;
  }

  poseTable();
  return { build: build, material: material, kitShadow: kitShadow, figureMaterial: figureMaterial, figureShadow: figureShadow, clips: ROWS, table: function () { return TABLE; }, Model: Model };
})(THREE);
